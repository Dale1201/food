import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { openDb, type Db } from '@/lib/db';
import { FAST_FOOD_SORTS, type FastFoodFilters } from '@/lib/fast-food';
import { findFastFood, getFood, listChains, type FastFoodRow } from '@/lib/queries';

const bytes = readFileSync('public/food.db');
const db = await openDb(new Uint8Array(bytes));
const total = listChains(db).reduce((n, c) => n + c.count, 0);
const pick = (rows: FastFoodRow[], id: string) => rows.find((r) => r.food.id === id)?.portion.label;

/** A copy of the real database after `sql`, for gaps the published menus do not have today. */
function changed(sql: string): Promise<Db> {
  const copy = new Database(bytes);
  copy.exec(sql);
  return openDb(new Uint8Array(copy.serialize()));
}

test('no filters: every fast food item once, at its usual serve', () => {
  const rows = findFastFood(db, {});
  expect(rows).toHaveLength(total);
  expect(new Set(rows.map((r) => r.food.id)).size).toBe(total);
  expect(rows.every((r) => r.portion.isDefault)).toBe(true);
});

test('under 600 kcal, at least 30 g protein, lowest sodium first', () => {
  const rows = findFastFood(db, { kcal: 600, protein: 30, sort: 'sodium' });
  expect(rows.length).toBeGreaterThan(3);
  for (const { food, amounts } of rows) {
    expect(Math.round(amounts.kcal!.value), food.id).toBeLessThanOrEqual(600);
    expect(amounts.protein!.value, food.id).toBeGreaterThan(29.9);
  }
  const sodium = rows.map((r) => r.amounts.sodium!.value);
  expect(sodium).toEqual([...sodium].sort((a, b) => a - b));
});

test.each(FAST_FOOD_SORTS)('sort by %s puts the best first', (sort) => {
  const rank = ({ food, amounts: { kcal, protein, sodium } }: FastFoodRow) =>
    ({ sodium: sodium!.value, protein: -protein!.value, kcal: kcal!.value, density: food.energyKjPer100! < 40 ? Infinity : -protein!.value / kcal!.value })[sort];
  const ranks = findFastFood(db, { sort, kcal: 700, protein: 1, sodium: 5000 }).map(rank);
  expect(ranks.length).toBeGreaterThan(10);
  ranks.slice(1).forEach((r, i) => expect(r).toBeGreaterThanOrEqual(ranks[i] - 1e-9));
});

/** The sizes of one item that fit an energy limit, smallest first. */
function sizes(id: string) {
  const food = getFood(db, id)!;
  const usual = food.portions.find((p) => p.isDefault)!;
  const kcalOf = (grams: number) => Math.round((food.energyKjPer100! * grams) / 418.4);
  const fitting = (kcal: number) => food.portions.filter((p) => kcalOf(p.grams) <= kcal).sort((a, b) => a.grams - b.grams);
  return { usual, usualKcal: kcalOf(usual.grams), fitting };
}

test('another size is used only when the usual one does not fit', () => {
  const id = 'mcdonalds-au-chicken-mcnuggets';
  const { usual, usualKcal, fitting } = sizes(id);
  expect(fitting(usualKcal - 1).length).toBeGreaterThan(0);
  expect(pick(findFastFood(db, { kcal: usualKcal }), id)).toBe(usual.label);
  expect(pick(findFastFood(db, { kcal: usualKcal - 1 }), id)).toBe(fitting(usualKcal - 1).at(-1)!.label);
});

test('most protein under a limit uses the largest size that fits', () => {
  const id = 'kfc-au-wicked-wings';
  const { usual, fitting } = sizes(id);
  expect(fitting(600).at(-1)!.grams).toBeGreaterThan(usual.grams);
  expect(pick(findFastFood(db, { sort: 'protein', kcal: 600 }), id)).toBe(fitting(600).at(-1)!.label);
  expect(pick(findFastFood(db, { sort: 'protein' }), id)).toBe(usual.label);
});

test('a limit equal to the published amount includes the item', () => {
  const wing = (f: FastFoodFilters) => pick(findFastFood(db, f), 'kfc-au-wicked-wings');
  expect(wing({ protein: 7 })).toBe('1 wing');
  expect(wing({ sodium: 205 })).toBe('1 wing');
  expect(wing({ sodium: 204 })).toBeUndefined();
});

test.each(['protein', 'sodium'] as const)('a missing or estimated %s never satisfies a limit, and ranks last', async (key) => {
  const [first, second] = findFastFood(db, { sort: key }).map((r) => r.food.id);
  const gaps = await changed(
    `DELETE FROM food_nutrients WHERE food_id = '${first}' AND key = '${key}';
     UPDATE food_nutrients SET quality = 'estimated' WHERE food_id = '${second}' AND key = '${key}';`,
  );
  const anyKnown: FastFoodFilters = key === 'protein' ? { protein: 0 } : { sodium: 99999 };
  const limited = findFastFood(gaps, anyKnown);
  expect(limited).toHaveLength(findFastFood(db, anyKnown).length - 2);
  const all = findFastFood(gaps, { sort: key });
  expect(all.slice(limited.length).map((r) => r.food.id)).toEqual(expect.arrayContaining([first, second]));
  expect(all.find((r) => r.food.id === first)!.amounts[key]).toBeNull();
  expect(all.find((r) => r.food.id === second)!.amounts[key]!.quality).toBe('estimated');
});

test('the chain filter keeps one menu', () => {
  for (const { slug, count } of listChains(db)) {
    const rows = findFastFood(db, { chain: slug });
    expect(rows).toHaveLength(count);
    expect(rows.every((r) => r.food.chain === slug)).toBe(true);
  }
});

test('limits compare the amounts as they are shown', async () => {
  const { food, portion } = findFastFood(db, {}).find((r) => getFood(db, r.food.id)!.portions.filter((p) => p.grams !== 100).length === 1)!;
  const fits = async (key: 'protein' | 'sodium', perServe: number, f: FastFoodFilters) => {
    const edited = await changed(
      `DELETE FROM portions WHERE food_id = '${food.id}' AND is_default = 0;
       UPDATE food_nutrients SET per_100g = ${(perServe / portion.grams) * 100}, quality = 'reported' WHERE food_id = '${food.id}' AND key = '${key}'`,
    );
    return findFastFood(edited, f).some((r) => r.food.id === food.id);
  };
  expect(await fits('protein', 29.6, { protein: 30 })).toBe(true);
  expect(await fits('protein', 29.4, { protein: 29.4 })).toBe(false);
  expect(await fits('protein', 5.44, { protein: 5.4 })).toBe(true);
  expect(await fits('sodium', 5.4, { sodium: 5 })).toBe(false);
});

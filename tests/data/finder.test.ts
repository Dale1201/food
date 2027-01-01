import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Condition } from '@/lib/conditions';
import { openDb } from '@/lib/db';
import { findFoods, loosenings, parseFinder, patchParams, showMore } from '@/lib/finder';
import { NUTRIENTS, type NutrientKey } from '@/lib/nutrients';
import { findBestOverall, findHigh, getFood, type Basis } from '@/lib/queries';
import { kj } from '@/lib/serving';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));

// Works the amount out from the food page's data, independently of the finder's SQL.
function amountIn(id: string, key: NutrientKey, basis: Basis): number {
  const f = getFood(db, id)!;
  const per100 = f.nutrients.find((n) => n.key === key)!.per100;
  if (basis === 'serve') return (per100 * f.defaultPortion!.grams) / 100;
  return basis === '100g' ? per100 : (per100 / f.energyKjPer100!) * kj(100);
}

const conditions: Condition[] = [
  { key: 'protein', op: 'min', amount: 5 },
  { key: 'sodium', op: 'max', amount: 120 },
];

test.each(['100g', '100kcal', 'serve'] as const)('every food meets every condition %s, and reports its values', (basis) => {
  const rows = findHigh(db, { key: 'iron', basis, region: 'au', conditions });
  expect(rows.length).toBe(50);
  for (const { food, met } of rows) {
    expect(met.map((m) => m.value)).toEqual([expect.closeTo(amountIn(food.id, 'protein', basis), 6), expect.closeTo(amountIn(food.id, 'sodium', basis), 6)]);
    expect(met[0].value).toBeGreaterThanOrEqual(5);
    expect(met[1].value).toBeLessThanOrEqual(120);
  }
});

test('conditions leave out exactly the foods that fail them', () => {
  const o = { key: 'iron', basis: '100g', region: 'au', limit: 20_000 } as const;
  const all = findHigh(db, o);
  const wanted = all.filter(({ food }) => {
    const { nutrients } = getFood(db, food.id)!;
    const value = (key: NutrientKey) => nutrients.find((n) => n.key === key)?.per100;
    const folate = value('folate');
    const added = value('added_sugars');
    return folate !== undefined && folate >= 100 && added !== undefined && added <= 0;
  });
  const got = findHigh(db, { ...o, conditions: [{ key: 'folate', op: 'min', amount: 100 }, { key: 'added_sugars', op: 'max', amount: 0 }] });
  expect(wanted.length).toBeGreaterThan(50);
  expect(wanted.length).toBeLessThan(all.length);
  expect(got.map((r) => r.food.id)).toEqual(wanted.map((r) => r.food.id));
});

test('a food with no value never meets a maximum', () => {
  const rows = findHigh(db, { key: 'iron', basis: '100g', region: 'us', conditions: [{ key: 'added_sugars', op: 'max', amount: 100 }] });
  expect(rows).toEqual([]);
});

test('an energy condition is per 100 g in a list per 100 kcal', () => {
  const rows = findHigh(db, { key: 'iron', basis: '100kcal', region: 'au', conditions: [{ key: 'energy_kj', op: 'max', amount: kj(50) }] });
  expect(rows.length).toBe(50);
  for (const r of rows) {
    expect(r.met[0].value).toBe(r.food.energyKjPer100);
    expect(r.met[0].value).toBeLessThanOrEqual(kj(50));
  }
});

test('fast food can meet a condition with an estimated value, which is reported as one', () => {
  const rows = findHigh(db, { key: 'protein', basis: 'serve', kind: 'fast_food', region: 'au', conditions: [{ key: 'iron', op: 'min', amount: 1 }] });
  expect(rows.length).toBeGreaterThan(5);
  expect(rows.every((r) => r.quality !== 'estimated' && r.met[0].quality === 'estimated')).toBe(true);
});

test('a round label amount meets a condition of exactly that amount', () => {
  const o = { key: 'protein', basis: 'serve', kind: 'fast_food', region: 'au' } as const;
  for (const { food, met } of findHigh(db, { ...o, conditions: [{ key: 'sodium', op: 'min', amount: 1 }] })) {
    const amount = Math.round(met[0].value * 1000) / 1000;
    for (const op of ['min', 'max'] as const) {
      const ids = findHigh(db, { ...o, conditions: [{ key: 'sodium', op, amount }] }).map((r) => r.food.id);
      expect(ids, `${food.name} ${op} ${amount} mg`).toContain(food.id);
    }
  }
});

test('the overall list takes conditions and keeps its order', () => {
  const rows = findBestOverall(db, { region: 'au', basis: '100g', conditions });
  expect(rows.length).toBe(50);
  expect(rows.every((r) => r.met[0].value >= 5 && r.met[1].value <= 120)).toBe(true);
  const scores = rows.map((r) => r.value);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});

test('every nutrient can be a condition', () => {
  for (const { key } of NUTRIENTS) expect(findHigh(db, { key: 'protein', basis: '100g', conditions: [{ key, op: 'max', amount: 100_000 }] }).length, key).toBe(50);
});

test('an empty list offers changes that each fill it with the count they promise', () => {
  const params = new URLSearchParams('n=iron&b=100g&k=ingredient&c=protein-min-5 water-min-101');
  expect(findFoods(db, parseFinder(params))).toEqual([]);
  const options = loosenings(db, params);
  expect(options.map((o) => o.label)).toEqual(['Remove "at least 101 g water"']);
  for (const o of options) expect(findFoods(db, parseFinder(patchParams(params, o.patch))).length).toBe(o.count);
});

test('when no single change is enough, clearing every condition is offered', () => {
  const params = new URLSearchParams('n=iron&b=100g&c=protein-min-101 water-min-101');
  expect(loosenings(db, params)).toEqual([{ label: 'Remove all conditions', patch: { c: '' }, count: 50 }]);
});

test('data that only US foods have is offered as a region change', () => {
  const params = new URLSearchParams('n=iron&b=100g&k=dish&c=vit_k-min-20');
  expect(findFoods(db, parseFinder(params))).toEqual([]);
  expect(loosenings(db, params).map((o) => o.label)).toContain('Include US data');
});

test.each(['n=iron&b=100g', 'n=iron&b=100g&s=score', 'n=overall&s=all', 'n=vit_c&r=all'])('showing more only adds to the end of the list: %s', (query) => {
  const short = parseFinder(new URLSearchParams(query));
  const long = parseFinder(patchParams(new URLSearchParams(query), showMore(db, short)!));
  const before = findFoods(db, short).map((r) => r.food.id);
  const after = findFoods(db, long).map((r) => r.food.id);
  expect(before.length).toBe(50);
  expect(new Set(after).size).toBe(100);
  expect(after.slice(0, 50)).toEqual(before);
});

test('there is no more to show once every match is listed', () => {
  const filters = parseFinder(new URLSearchParams('n=iron&b=100g&c=protein-min-5'));
  const total = findFoods(db, { ...filters, limit: 99_999 }).length;
  expect(total).toBeGreaterThan(50);
  expect(showMore(db, { ...filters, limit: total - 1 })).not.toBeNull();
  expect(showMore(db, { ...filters, limit: total })).toBeNull();
});

test('the mixed health list never grows, and the full one only goes down', () => {
  const mixed = parseFinder(new URLSearchParams('n=overall&l=200'));
  expect(findFoods(db, mixed)).toHaveLength(50);
  expect(showMore(db, mixed)).toBeNull();
  const scores = findFoods(db, { ...parseFinder(new URLSearchParams('n=overall&s=all')), limit: 99_999 }).map((r) => r.value);
  expect(scores.length).toBeGreaterThan(1000);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});

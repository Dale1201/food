import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });

interface Item {
  id: string;
  chain: string;
  name: string;
  quality: string;
  grams: number;
  energy: number;
  protein: number;
  fat: number;
  satFat: number;
  carbs: number;
  sugars: number;
  addedSugars: number | null;
}

const value = (key: string) => `max(CASE WHEN n.key = '${key}' THEN n.per_100g END)`;
const items = db
  .prepare(
    `SELECT f.id, f.chain, f.name, max(CASE WHEN n.key = 'energy_kj' THEN n.quality END) AS quality, p.grams,
        ${value('energy_kj')} AS energy, ${value('protein')} AS protein, ${value('fat')} AS fat, ${value('sat_fat')} AS satFat,
        ${value('carbs')} AS carbs, ${value('sugars')} AS sugars, ${value('added_sugars')} AS addedSugars
      FROM foods f JOIN food_nutrients n ON n.food_id = f.id JOIN portions p ON p.food_id = f.id AND p.is_default = 1
      WHERE f.source = 'chain' GROUP BY f.id`,
  )
  .all() as Item[];
const official = items.filter((i) => i.quality === 'official');
const ids = (list: Item[]) => list.map((i) => i.id);

test('official menus cover the chains whose guides could be used', () => {
  expect([...new Set(official.map((i) => i.chain))].sort()).toEqual(['bettys-burgers-au', 'burger-urge-au', 'hungry-jacks-au', 'soul-origin-au']);
});

test('stated energy is within 10% of the macros for every official item', () => {
  const off = official.filter((i) => Math.abs(17 * i.protein + 37 * i.fat + 17 * i.carbs - i.energy) > i.energy * 0.1);
  expect(ids(off)).toEqual([]);
});

test('no part is more than its whole: saturated fat, sugars, added sugars', () => {
  expect(ids(items.filter((i) => i.satFat > i.fat))).toEqual([]);
  expect(ids(items.filter((i) => i.sugars > i.carbs))).toEqual([]);
  expect(ids(items.filter((i) => (i.addedSugars ?? 0) > i.sugars))).toEqual([]);
});

test('no chain lists the same item twice', () => {
  const repeated = (key: (i: Item) => unknown) => [...Map.groupBy(items, (i) => JSON.stringify([i.chain, key(i)])).values()].filter((g) => g.length > 1).map(ids);
  expect(repeated((i) => i.name.toLowerCase())).toEqual([]);
  expect(repeated((i) => [i.grams, i.energy, i.protein, i.fat, i.carbs])).toEqual([]);
});

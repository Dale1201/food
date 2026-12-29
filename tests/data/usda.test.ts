import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });
const val = (id: string, key: string) =>
  (db.prepare('SELECT per_100g v FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number } | undefined)?.v;

test('fast food is Australian only, in foods and in search', () => {
  expect(db.prepare("SELECT DISTINCT region FROM foods WHERE kind = 'fast_food'").pluck().all()).toEqual(['au']);
  expect(db.prepare('SELECT count(*) FROM foods_fts WHERE food_id NOT IN (SELECT id FROM foods)').pluck().get()).toBe(0);
});

test('an estimate borrowed from removed US fast food still names and links its source', () => {
  expect(db.prepare("SELECT estimate_ref, estimate_name, estimate_url FROM foods WHERE id = 'mcdonalds-au-cheeseburger'").get()).toEqual({
    estimate_ref: null,
    estimate_name: "McDONALD'S, Cheeseburger",
    estimate_url: 'https://fdc.nal.usda.gov/food-details/170320/nutrients',
  });
});

test('raw egg keeps its measured values and default portion', () => {
  expect(val('usda-171287', 'sodium')).toBe(142);
  expect(val('usda-171287', 'energy_kj')).toBe(599);
  expect(val('usda-171287', 'iron')).toBe(1.75);
  expect(db.prepare("SELECT label, grams FROM portions WHERE food_id = 'usda-171287' AND is_default = 1").get()).toEqual({ label: '1 large', grams: 50 });
});

test('7,793 SR Legacy foods minus 312 fast foods', () => {
  expect((db.prepare("SELECT count(*) c FROM foods WHERE source = 'usda'").get() as { c: number }).c).toBe(7793 - 312);
});

test('red wine, egg and soybean oil keep their alcohol, water and omega-6', () => {
  expect(['alcohol', 'water'].map((k) => val('usda-173190', k))).toEqual([10.6, 86.49]);
  expect(val('usda-171287', 'water')).toBe(76.15);
  expect(val('usda-171411', 'omega6')).toBe(50.418);
});

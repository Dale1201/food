import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });
const val = (id: string, key: string) =>
  (db.prepare('SELECT per_100g v FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number } | undefined)?.v;

test("McDonald's cheeseburger imported as US fast food with measured values", () => {
  expect(db.prepare("SELECT name, kind, chain, region FROM foods WHERE id = 'usda-170320'").get())
    .toEqual({ name: "McDONALD'S, Cheeseburger", kind: 'fast_food', chain: 'mcdonalds-us', region: 'us' });
  expect(val('usda-170320', 'sodium')).toBe(626);
  expect(val('usda-170320', 'energy_kj')).toBe(1100);
  expect(val('usda-170320', 'iron')).toBe(2.35);
});

test('KFC wing has portions', () => {
  const p = db.prepare("SELECT label, grams FROM portions WHERE food_id = 'usda-170347' AND is_default = 1").get();
  expect(p).toEqual({ label: '1 wing, with skin', grams: 60 });
});

test('7,793 SR Legacy foods', () => {
  expect((db.prepare("SELECT count(*) c FROM foods WHERE source = 'usda'").get() as { c: number }).c).toBe(7793);
});

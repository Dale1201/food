import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });
const row = (id: string, key: string) =>
  db.prepare('SELECT per_100g v, quality q FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number; q: string } | undefined;

test('Wicked Wings: reported macros converted to per 100 g', () => {
  expect(row('kfc-au-wicked-wings', 'sodium')!.v).toBeCloseTo((205 / 38) * 100);
  expect(row('kfc-au-wicked-wings', 'sodium')!.q).toBe('reported');
});

test('Wicked Wings: micros estimated from the USDA KFC wing, scaled by energy density', () => {
  const ratio = ((548 / 38) * 100) / 1241;
  expect(row('kfc-au-wicked-wings', 'iron')!.v).toBeCloseTo(0.93 * ratio);
  expect(row('kfc-au-wicked-wings', 'iron')!.q).toBe('estimated');
  expect(row('kfc-au-wicked-wings', 'trans_fat')).toBeUndefined();
});

test('vegetarian sub does not borrow from a chicken sub', () => {
  expect(db.prepare("SELECT estimate_ref FROM foods WHERE id = 'subway-au-veggie-delite-avo'").pluck().get()).toBe('fsanz-F007901');
});

test('a 16 year old is not warned about vitamin A from beta-carotene-rich spinach', () => {
  expect(row('fsanz-F008761', 'retinol')).toEqual({ v: 0, q: 'measured' });
});

test('every AU chain has at least 5 items and every item has energy', () => {
  const chains = db
    .prepare("SELECT c.slug, count(f.id) n FROM chains c LEFT JOIN foods f ON f.chain = c.slug GROUP BY c.slug")
    .all() as { slug: string; n: number }[];
  expect(chains).toHaveLength(9);
  for (const c of chains) expect(c.n, c.slug).toBeGreaterThanOrEqual(5);
  const noEnergy = db
    .prepare("SELECT f.id FROM foods f WHERE f.source = 'chain' AND NOT EXISTS (SELECT 1 FROM food_nutrients n WHERE n.food_id = f.id AND n.key = 'energy_kj')")
    .all();
  expect(noEnergy).toEqual([]);
});

test('chain energy densities are plausible (catches unit or gram typos)', () => {
  const bad = db
    .prepare("SELECT f.id, n.per_100g v FROM foods f JOIN food_nutrients n ON n.food_id = f.id AND n.key = 'energy_kj' WHERE f.source = 'chain' AND (n.per_100g < 150 OR n.per_100g > 2800)")
    .all();
  expect(bad).toEqual([]);
});

test('every third-party value is from CalorieKing, as the app says', () => {
  const others = db
    .prepare("SELECT DISTINCT f.id FROM foods f JOIN food_nutrients n ON n.food_id = f.id WHERE n.quality = 'reported' AND coalesce(f.source_url, '') NOT LIKE 'https://www.calorieking.com/%'")
    .all();
  expect(others).toEqual([]);
});

test('a portion can be marked default: McNuggets default to 6', () => {
  expect(db.prepare("SELECT label FROM portions WHERE food_id = 'mcdonalds-au-chicken-mcnuggets' AND is_default = 1").pluck().all()).toEqual(['6 nuggets']);
});

test('baby spinach default serve is not a single leaf', () => {
  expect(db.prepare("SELECT label FROM portions WHERE food_id = 'fsanz-F008749' AND is_default = 1").pluck().get()).not.toMatch(/leaf/);
});

test('borrowed alcohol, water and omega-6 are marked estimated', () => {
  const qualities = db
    .prepare("SELECT DISTINCT n.key, n.quality FROM food_nutrients n JOIN foods f ON f.id = n.food_id WHERE f.source = 'chain' AND n.key IN ('alcohol', 'water', 'omega6') ORDER BY n.key")
    .raw()
    .all();
  expect(qualities).toEqual([['alcohol', 'estimated'], ['omega6', 'estimated'], ['water', 'estimated']]);
});

test('estimated water leaves room for the menu macros', () => {
  const bad = db
    .prepare("SELECT f.id, sum(n.per_100g) g FROM foods f JOIN food_nutrients n ON n.food_id = f.id WHERE f.source = 'chain' AND n.key IN ('water', 'protein', 'fat', 'carbs', 'fibre') GROUP BY f.id HAVING g NOT BETWEEN 85 AND 110")
    .all();
  expect(bad).toEqual([]);
});

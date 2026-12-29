import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });
const val = (id: string, key: string) =>
  (db.prepare('SELECT per_100g v FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number } | undefined)?.v;

test('AFCD spinach and milk values match the source sheet', () => {
  expect(val('fsanz-F008761', 'iron')).toBe(3.2);
  expect(val('fsanz-F008761', 'energy_kj')).toBe(82);
  expect(val('fsanz-F005634', 'calcium')).toBe(106);
  expect(val('fsanz-F005634', 'vit_b12')).toBe(0.4);
});

test('commercial cheese pizza is a dish with sodium', () => {
  const f = db.prepare("SELECT name, kind FROM foods WHERE id = 'fsanz-F006725'").get();
  expect(f).toEqual({ name: 'Pizza, cheese & tomato, commercial', kind: 'dish' });
  expect(val('fsanz-F006725', 'sodium')).toBe(440);
});

test('milk gets a cup default portion from AUSNUT measures', () => {
  const p = db.prepare("SELECT label, grams FROM portions WHERE food_id = 'fsanz-F005634' AND is_default = 1").get();
  expect(p).toEqual({ label: '1 cup', grams: 257.5 });
});

test('raw extras exclude %T and mg/gN columns', () => {
  const bad = db.prepare("SELECT count(*) c FROM food_nutrients WHERE key LIKE 'raw:%(\\%T)' ESCAPE '\\' OR key LIKE 'raw:%(mg/gN)'").get() as { c: number };
  expect(bad.c).toBe(0);
});

test('AUSNUT-only foods get a category', () => {
  const missing = db.prepare("SELECT count(*) c FROM foods WHERE source = 'ausnut' AND category IS NULL").get() as { c: number };
  expect(missing.c).toBe(0);
});

test('alcohol, water and omega-6 match the AFCD and AUSNUT sheets, and leave the raw extras', () => {
  const values = (id: string) => ['alcohol', 'water', 'omega6'].map((k) => val(id, k));
  expect(values('fsanz-F009571')).toEqual([11.2, 85.9, 0]);
  expect(values('fsanz-F010809')).toEqual([0.2, 91, 0]);
  expect(values('fsanz-F006189')).toEqual([0, 0, 56.38]);
  const raw = db.prepare("SELECT count(*) FROM food_nutrients WHERE key IN ('raw:Alcohol (g)', 'raw:Moisture (water) (g)', 'raw:C18:2w6 (g)')").pluck().get();
  expect(raw).toBe(0);
});

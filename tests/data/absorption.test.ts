import Database from 'better-sqlite3';
import { expect, test } from 'vitest';
import { tipsFor } from '@/lib/absorption';
import type { Db } from '@/lib/db';
import { DEFAULT_PROFILE } from '@/lib/profile';
import { getFood } from '@/lib/queries';
import { amountsFor } from '@/lib/serving';

const sqlite = new Database('public/food.db', { readonly: true, fileMustExist: true });
const db: Db = { all: <T>(sql: string, params: unknown = []) => sqlite.prepare(sql).all(params) as T[] };

function tips(id: string, grams?: number) {
  const food = getFood(db, id);
  if (!food) throw new Error(`No food ${id}`);
  return tipsFor(food, amountsFor(food.nutrients, grams ?? food.defaultPortion?.grams ?? 100), DEFAULT_PROFILE);
}
const ids = (id: string, grams?: number) => tips(id, grams).map((t) => t.id);

test.each([
  ['spinach, boiled', 'usda-168463', ['oxalate', 'add-vitamin-c', 'add-fat']],
  ['lentils', 'usda-172421', ['add-vitamin-c', 'iron-without-tea']],
  ['steak', 'fsanz-F000738', []],
  ['black tea', 'fsanz-F009125', ['tea']],
  ['long black', 'fsanz-F003065', ['coffee']],
  ['orange', 'fsanz-F006276', ['vitamin-c-helps-iron']],
  ['carrot', 'fsanz-F002276', ['add-fat']],
  ['milk', 'fsanz-F005634', []],
  ['egg', 'fsanz-F003725', []],
  ['olive oil', 'fsanz-F006177', []],
  ['Wicked Wings', 'kfc-au-wicked-wings', []],
])('%s', (_, id, expected) => {
  expect(ids(id)).toEqual(expected);
});

test('a small serving loses the tip', () => {
  expect(ids('usda-172421', 20)).toEqual([]);
});

test('most foods show no tip, and unsuitable kinds of food never do', () => {
  const foods = sqlite.prepare('SELECT id, category FROM foods').all() as { id: string; category: string | null }[];
  const withTips = foods.filter((f) => ids(f.id).length > 0);
  expect(withTips.length).toBeGreaterThan(foods.length * 0.05);
  expect(withTips.length).toBeLessThan(foods.length * 0.2);
  const unsuitable = withTips.filter((f) =>
    /infant|toddler|baby|supplement|meal replacement|protein, dry|herbs|spices|confectionery|energy drinks|beef|lamb|pork products|poultry|fish/i.test(f.category ?? ''),
  );
  expect(unsuitable).toEqual([]);
});

import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });

test('densities come from AUSNUT, and contradictory ones are left out', () => {
  const density = (id: string) => db.prepare('SELECT density FROM foods WHERE id = ?').pluck().get(id);
  expect(density('fsanz-F006577')).toBe(1.2);
  expect(density('fsanz-F007834')).toBeNull();
});

test('US densities are plausible for food', () => {
  const [low, high] = db.prepare("SELECT min(density), max(density) FROM foods WHERE region = 'us'").raw().get() as [number, number];
  expect(low).toBeGreaterThan(0.01);
  expect(high).toBeLessThan(2.5);
});

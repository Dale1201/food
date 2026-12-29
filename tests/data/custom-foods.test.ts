import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { labelWarnings, LABEL_KEYS, toFoodDetail, type CustomFood, type PacketLabel } from '@/lib/custom-foods';
import { openDb } from '@/lib/db';
import { findBestOverall, findHigh, getFood, getFoods, searchFoods } from '@/lib/queries';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));
const custom = (id: string, name: string): CustomFood => ({
  id,
  name,
  basis: '100',
  serving: { amount: 30, unit: 'g' },
  energy: { amount: 1700, unit: 'kJ' },
  nutrients: { protein: 90, iron: 9000 },
});
const own = [custom('custom-1', 'Weetie flakes'), ...Array.from({ length: 10 }, (_, i) => custom(`custom-c${i}`, `Chocolate thing ${i}`))];
const merged = { ...db, custom: own.map(toFoodDetail) };

test('lookups and search include custom foods', () => {
  expect(getFood(merged, 'custom-1')).toMatchObject({ name: 'Weetie flakes', source: 'custom' });
  expect(getFoods(merged, ['fsanz-F008761', 'custom-1', 'custom-gone']).map((f) => f.id)).toEqual(['fsanz-F008761', 'custom-1']);
  expect(searchFoods(merged, 'weetie')[0].id).toBe('custom-1');
});

test('many custom matches still leave database results in a short list', () => {
  const sources = searchFoods(merged, 'chocolate', 8).map((f) => f.source);
  expect(sources.filter((s) => s === 'custom')).toHaveLength(4);
  expect(sources).toHaveLength(8);
});

test('the finder leaves custom foods out', () => {
  const rows = [...findHigh(merged, { key: 'iron', basis: '100g' }), ...findBestOverall(merged, {})];
  expect(rows.filter((r) => r.food.source === 'custom')).toEqual([]);
});

test('a label copied from a real food rarely gets a warning', () => {
  const ids = db.all<{ id: string }>("SELECT id FROM foods WHERE region = 'au'").map((r) => r.id);
  const warned = getFoods(db, ids).filter((f) => {
    const amounts = Object.fromEntries(f.nutrients.map((n) => [n.key, n.per100]));
    if (amounts.energy_kj === undefined) return false;
    const nutrients = Object.fromEntries(LABEL_KEYS.filter((k) => amounts[k] !== undefined).map((k) => [k, amounts[k]]));
    const label: PacketLabel = { name: f.name, basis: '100', serving: { amount: 100, unit: 'g' }, energy: { amount: amounts.energy_kj, unit: 'kJ' }, nutrients };
    return labelWarnings(label).length > 0;
  });
  expect(warned.length / ids.length).toBeLessThan(0.01);
});

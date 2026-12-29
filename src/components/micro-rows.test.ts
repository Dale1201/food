import { expect, test } from 'vitest';
import { buildMicroRows, groupMicroRows, microRowsFromAmounts } from './micro-rows';
import { DEFAULT_PROFILE } from '@/lib/profile';
import type { FoodDetail } from '@/lib/types';

const food = {
  nutrients: [
    { key: 'iron', per100: 3.2, quality: 'measured' },
    { key: 'vit_a', per100: 5000, quality: 'estimated' },
    { key: 'retinol', per100: 4000, quality: 'estimated' },
  ],
} as unknown as FoodDetail;

test('rows follow profile order, missing values are null not zero', () => {
  const rows = buildMicroRows(food, 100, { ...DEFAULT_PROFILE, sex: 'female' });
  expect(rows[0].key).toBe('iron');
  expect(rows[0].fraction).toBeCloseTo(3.2 / 18);
  const calcium = rows.find((r) => r.key === 'calcium')!;
  expect(calcium.amount).toBeNull();
  expect(calcium.fraction).toBeNull();
});

test('flags over-UL and keeps quality', () => {
  const a = buildMicroRows(food, 100, DEFAULT_PROFILE).find((r) => r.key === 'vit_a')!;
  expect(a.overUl).toBe(true);
  expect(a.quality).toBe('estimated');
});

test('rows with data come before rows without, keeping profile order within each', () => {
  const rows = buildMicroRows(food, 100, DEFAULT_PROFILE);
  expect(rows.slice(0, 2).map((r) => r.key).sort()).toEqual(['iron', 'vit_a']);
});

test('beta-carotene-rich food is not flagged over the vitamin A limit', () => {
  const carrot = { nutrients: [{ key: 'vit_a', per100: 5000, quality: 'measured' }] } as unknown as FoodDetail;
  expect(buildMicroRows(carrot, 100, DEFAULT_PROFILE).find((r) => r.key === 'vit_a')!.overUl).toBe(false);
});

test('microRowsFromAmounts carries missing counts', () => {
  const rows = microRowsFromAmounts({ iron: 9 }, { iron: 'measured' }, { ...DEFAULT_PROFILE, sex: 'female' }, { iron: 2 });
  expect(rows[0]).toMatchObject({ key: 'iron', amount: 9, fraction: 0.5, missingCount: 2 });
  expect(rows.find((r) => r.key === 'zinc')!.missingCount).toBe(0);
});

test('groups split vitamins, minerals and omega-3 without losing rows or order', () => {
  const rows = buildMicroRows(food, 100, { ...DEFAULT_PROFILE, sex: 'female' });
  const groups = groupMicroRows(rows);
  expect(groups.map((g) => [g.title, g.rows.length])).toEqual([['Vitamins', 13], ['Minerals', 12], ['Omega-3 fats', 2]]);
  expect(groups[0].rows[0].key).toBe('vit_a');
  expect(groups[1].rows.slice(0, 2).map((r) => r.key)).toEqual(['iron', 'calcium']);
});

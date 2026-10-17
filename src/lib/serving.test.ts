import { expect, test } from 'vitest';
import { amountsFor, kcal, parseGrams, per100kcal, scale } from './serving';

test.each([
  ['150', 150], [' 12.5 ', 12.5], ['', null], ['0', null], ['-3', null], ['abc', null], ['1e9', null], ['5000', 5000], ['5001', null],
])('parseGrams(%j)', (s, want) => {
  expect(parseGrams(s)).toBe(want);
});

test('scale and kcal', () => {
  expect(scale(10, 38)).toBeCloseTo(3.8);
  expect(kcal(418.4)).toBeCloseTo(100);
});

test('per100kcal guards near-zero energy', () => {
  expect(per100kcal(3, 418.4)).toBeCloseTo(3);
  expect(per100kcal(3, 39)).toBeNull();
  expect(per100kcal(3, undefined)).toBeNull();
});

test('amountsFor ignores raw keys and scales', () => {
  const out = amountsFor([
    { key: 'iron', per100: 2, quality: 'measured' },
    { key: 'raw:Lutein (ug)', per100: 5, quality: 'measured' },
  ], 50);
  expect(out).toEqual({ iron: 1 });
});

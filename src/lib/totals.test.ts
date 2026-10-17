import { expect, test } from 'vitest';
import { entriesFor, formatTotal, totalsFor } from './totals';
import type { NutrientValue } from './types';

const nv = (key: string, per100: number, quality: NutrientValue['quality'] = 'measured') => ({ key, per100, quality }) as NutrientValue;

test('sums scaled amounts across entries', () => {
  const t = totalsFor([
    { grams: 100, nutrients: [nv('iron', 2)] },
    { grams: 50, nutrients: [nv('iron', 4)] },
  ]);
  expect(t.amounts.iron).toBe(4);
  expect(t.missing.iron).toBeUndefined();
});

test('counts entries missing a nutrient that others have', () => {
  const t = totalsFor([
    { grams: 100, nutrients: [nv('iron', 2), nv('protein', 10)] },
    { grams: 100, nutrients: [nv('protein', 5)] },
    { grams: 100, nutrients: [nv('protein', 1)] },
  ]);
  expect(t.amounts.iron).toBe(2);
  expect(t.missing.iron).toBe(2);
  expect(t.missing.protein).toBeUndefined();
  expect(t.amounts.zinc).toBeUndefined();
  expect(t.missing.zinc).toBeUndefined();
});

test('quality is the least certain across entries; raw keys ignored', () => {
  const t = totalsFor([
    { grams: 100, nutrients: [nv('iron', 1, 'measured'), nv('raw:Lutein (ug)', 5)] },
    { grams: 100, nutrients: [nv('iron', 1, 'estimated')] },
    { grams: 100, nutrients: [nv('sodium', 1, 'reported')] },
  ]);
  expect(t.qualities.iron).toBe('estimated');
  expect(t.qualities.sodium).toBe('reported');
  expect(Object.keys(t.amounts)).toEqual(['iron', 'sodium']);
});

test('no entries gives empty totals', () => {
  expect(totalsFor([])).toEqual({ amounts: {}, missing: {}, qualities: {} });
});

test('unresolved entries (no nutrients yet) count as missing for every present key', () => {
  const t = totalsFor([{ grams: 100, nutrients: [nv('iron', 2)] }, { grams: 100, nutrients: [] }]);
  expect(t.missing.iron).toBe(1);
});

test('formatTotal shows "-", "≥" or the plain amount', () => {
  const t = totalsFor([{ grams: 100, nutrients: [nv('iron', 2), nv('fat', 3)] }, { grams: 100, nutrients: [nv('fat', 1)] }]);
  expect(formatTotal(t, 'iron')).toBe('≥ 2');
  expect(formatTotal(t, 'fat')).toBe('4');
  expect(formatTotal(t, 'carbs')).toBe('-');
});

test('entriesFor: loading items count as empty entries, gone items are left out', () => {
  const items = [
    { uid: 'a', foodId: 'known', name: 'A', qty: 2, portion: { label: 'x', grams: 50 } },
    { uid: 'b', foodId: 'loading', name: 'B', qty: 1, portion: { label: 'x', grams: 10 } },
    { uid: 'c', foodId: 'gone', name: 'C', qty: 1, portion: { label: 'x', grams: 10 } },
  ];
  const known = { nutrients: [nv('iron', 1)] } as never;
  const get = (id: string) => (id === 'known' ? known : id === 'gone' ? null : undefined);
  expect(entriesFor(items, get)).toEqual([{ grams: 100, nutrients: [nv('iron', 1)] }, { grams: 10, nutrients: [] }]);
});

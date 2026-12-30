import { expect, test } from 'vitest';
import { estimateFromRef, validateChainFile } from './chains';

const item = {
  slug: 'x', name: 'X', category: 'C', serve: { label: '1', grams: 100 }, extra_portions: [],
  per_serve: { energy_kj: 100 }, values_source: 'official', source_url: 'https://a', estimate_from: null, serve_grams_estimated: false,
};
const file = { slug: 'c-au', name: 'C', aliases: ['c'], items: [item] };

test('accepts a valid file', () => {
  expect(validateChainFile(file, 'f.json').items[0].slug).toBe('x');
});

test.each([
  ['unknown nutrient key', { per_serve: { vitamin_q: 1 } }],
  ['non-positive grams', { serve: { label: '1', grams: 0 } }],
  ['missing source_url', { source_url: '' }],
  ['bad values_source', { values_source: 'guess' }],
  ['CalorieKing marked official', { source_url: 'https://www.calorieking.com/x' }],
  ['missing serve_grams_estimated', { serve_grams_estimated: undefined }],
  ['missing energy', { per_serve: { protein: 3 } }],
])('rejects %s', (_, patch) => {
  expect(() => validateChainFile({ ...file, items: [{ ...item, ...patch }] }, 'f.json')).toThrow(/f\.json/);
});

test('rejects duplicate item slugs', () => {
  expect(() => validateChainFile({ ...file, items: [item, item] }, 'f.json')).toThrow(/duplicate/);
});

test('estimates scale reference values by energy density and skip present keys, energy and trans fat', () => {
  const ref = [
    { key: 'energy_kj', per_100g: 1000 },
    { key: 'iron', per_100g: 2 },
    { key: 'fibre', per_100g: 4 },
    { key: 'trans_fat', per_100g: 1 },
  ];
  expect(estimateFromRef(ref, { energy_kj: 500, fibre: 1 })).toEqual([{ key: 'iron', per100: 1 }]);
});

test('an estimate for a lighter item has more water, not less', () => {
  const ref = [
    { key: 'energy_kj', per_100g: 1000 },
    { key: 'water', per_100g: 60 },
    { key: 'omega6', per_100g: 4 },
  ];
  expect(estimateFromRef(ref, { energy_kj: 500 })).toEqual([{ key: 'water', per100: 80 }, { key: 'omega6', per100: 2 }]);
  expect(estimateFromRef([ref[0], { key: 'water', per_100g: 4 }], { energy_kj: 1100 })).toEqual([{ key: 'water', per100: 0 }]);
});

test('estimated added sugars are never more than the sugars the menu states', () => {
  const ref = [{ key: 'energy_kj', per_100g: 1000 }, { key: 'added_sugars', per_100g: 16 }];
  expect(estimateFromRef(ref, { energy_kj: 1000, sugars: 7 })).toEqual([{ key: 'added_sugars', per100: 7 }]);
  expect(estimateFromRef(ref, { energy_kj: 1000, sugars: 20 })).toEqual([{ key: 'added_sugars', per100: 16 }]);
});

test('estimates refuse a reference with a wildly different energy density', () => {
  const ref = [{ key: 'energy_kj', per_100g: 1000 }, { key: 'iron', per_100g: 2 }];
  expect(() => estimateFromRef(ref, { energy_kj: 300 })).toThrow(/energy density/);
  expect(() => estimateFromRef([{ key: 'iron', per_100g: 2 }], { energy_kj: 300 })).toThrow(/energy/);
});

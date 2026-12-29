import { expect, test } from 'vitest';
import { defaultMeasureIndex, isLiquidCategory, agreedDensity, usDensity } from './measures';

const m = (d1: string, grams: number) => ({ label: `1 ${d1}`, grams, d1 });

test('liquids prefer a cup', () => {
  expect(defaultMeasureIndex([m('bottle', 309), m('carton', 154), m('cup', 257.5)], true)).toBe(2);
});

test('solids never default to a cup; they prefer a named serve or the measure closest to 100 g', () => {
  expect(defaultMeasureIndex([m('cup', 380), m('slice', 21), m('block', 250)], false)).toBe(1);
  expect(defaultMeasureIndex([m('cup', 340), m('tablespoon', 21)], false)).toBe(1);
  expect(defaultMeasureIndex([m('leaf', 3), m('bunch', 340), m('handful', 40)], false)).toBe(2);
});

test('ignores tiny and huge measures; none usable gives null (falls back to 100 g)', () => {
  expect(defaultMeasureIndex([m('leaf', 3), m('teaspoon', 5)], false)).toBeNull();
  expect(defaultMeasureIndex([m('tub', 2000)], false)).toBeNull();
  expect(defaultMeasureIndex([], true)).toBeNull();
});

test('a tiny preferred measure is skipped too', () => {
  expect(defaultMeasureIndex([m('slice', 4), m('packet', 90)], false)).toBe(1);
});

test.each([
  ['Milk, cow, fluid, regular whole, full fat', true],
  ['Fruit juices', true],
  ['Soup, homemade, vegetable only', true],
  ['Coffee beverage, prepared with milk or milk substitute', true],
  ['Cheese, hard cheese ripened styles', false],
  ['Honey and sugar syrups', false],
  ['Milk, powder, cow, dry', false],
])('isLiquidCategory(%j) = %s', (c, want) => {
  expect(isLiquidCategory(c)).toBe(want);
});

test('densities that disagree are dropped, close ones averaged', () => {
  expect(agreedDensity([0.58, 1.1])).toBeNull();
  expect(agreedDensity([1, 1.1])).toBeCloseTo(1.05);
  expect(agreedDensity([])).toBeNull();
});

test('US density prefers the biggest measure and ignores weights', () => {
  expect(usDensity([{ amount: 1, desc: 'tbsp', grams: 16 }, { amount: 0.5, desc: 'cup', grams: 129 }])).toBeCloseTo(1.09, 2);
  expect(usDensity([{ amount: 3, desc: 'oz', grams: 85 }])).toBeNull();
  expect(usDensity([{ amount: 1, desc: 'cup, with hulls', grams: 46 }, { amount: 1, desc: 'cup', grams: 140 }])).toBeNull();
});

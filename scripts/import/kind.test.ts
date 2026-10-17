import { expect, test } from 'vitest';
import { fsanzKind } from './kind';

test.each([
  ['Pizza, prepared outside the home', 'Analysed', 'dish'],
  ['Burgers, prepared at home', 'Recipe', 'dish'],
  ['Pasta/noodle dishes, prepared outside the home', 'Analysed', 'dish'],
  ['Sandwiches and filled rolls, prepared outside the home', 'Recipe', 'dish'],
  ['Soup, homemade, vegetable only', 'Recipe', 'dish'],
  ['Savoury pastry products, pies, rolls and envelopes', 'Analysed', 'dish'],
  ['Leaf vegetables', 'Analysed', 'ingredient'],
  ['Stock, prepared', 'Recipe', 'ingredient'],
  ['Milk, cow, fluid, regular whole, full fat', 'Analysed', 'ingredient'],
  [null, 'Recipe', 'dish'],
  [null, 'Analysed', 'ingredient'],
])('%s / %s -> %s', (category, derivation, kind) => {
  expect(fsanzKind(category, derivation)).toBe(kind);
});

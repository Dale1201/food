import { expect, test } from 'vitest';
import { per100gFinished } from './recipes';

test('a food that loses weight takes more than 100 g of ingredients', () => {
  const recipe = { weightChangePct: -20, ingredients: [{ key: 'meat', grams: 150 }, { key: 'oil', grams: 50 }] };
  expect(per100gFinished(recipe)).toEqual([{ key: 'meat', per100: 93.75 }, { key: 'oil', per100: 31.25 }]);
});

test('a food that gains weight takes less than 100 g of ingredients', () => {
  expect(per100gFinished({ weightChangePct: 150, ingredients: [{ key: 'pasta', grams: 100 }] })).toEqual([{ key: 'pasta', per100: 40 }]);
});

test('without a weight change the ingredients add up to 100 g', () => {
  const recipe = { weightChangePct: 0, ingredients: [{ key: 'water', grams: 150 }, { key: 'powder', grams: 50 }] };
  expect(per100gFinished(recipe)).toEqual([{ key: 'water', per100: 75 }, { key: 'powder', per100: 25 }]);
});

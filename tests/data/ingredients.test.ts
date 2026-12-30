import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { getFood } from '@/lib/queries';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));

test('coated chicken thigh lists what goes into 100 g of it, largest first', () => {
  // AUSNUT sheet: 78 g thigh, 9.5 g batter, 9.5 g breadcrumbs and 3 g oil lose 25%, so 100 g of them gives 75 g.
  const food = getFood(db, 'fsanz-F002800')!;
  expect(food.description).toBe('Flesh from the thigh portion of a chicken. Coated in breadcrumbs or batter and cooked with added fat.');
  expect(food.ingredients.map((i) => i.id)).toEqual(['fsanz-F002809', 'fsanz-F000407', 'fsanz-F010047', 'fsanz-F003806']);
  expect(food.ingredients.map((i) => i.name).slice(0, 3)).toEqual([
    'Chicken, thigh, lean flesh, skin & fat, raw',
    'Batter for coating food, uncooked',
    'Breadcrumbs for coating food, uncooked',
  ]);
  [104, 12.667, 12.667, 4].forEach((grams, i) => expect(food.ingredients[i].per100).toBeCloseTo(grams, 3));
});

test('a food with AFCD values has the AFCD description, not the AUSNUT one', () => {
  expect(getFood(db, 'fsanz-F002807')).toMatchObject({
    source: 'afcd',
    description: 'Flesh, skin and fat from the thigh portion of a chicken. Baked with no added fat.',
  });
});

test('a food without a recipe has no ingredients', () => {
  expect(getFood(db, 'fsanz-F008761')!.ingredients).toEqual([]);
  expect(getFood(db, 'kfc-au-wicked-wings')).toMatchObject({ description: null, ingredients: [] });
});

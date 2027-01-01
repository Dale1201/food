import { expect, test } from 'vitest';
import { usualServe } from './serve';

test.each([
  ['vegetable', 'Carrot, raw', null, 140, 150],
  ['vegetable', 'Spinach, baby, raw', null, 80, 75],
  ['nut', 'Nut, almond, raw', null, 2500, 30],
  ['dairy', 'Cheese, cheddar', null, 1650, 40],
  ['dairy', 'Cheese, ricotta', null, 500, 120],
  ['red_meat', 'Beef, steak, raw', null, 600, 95],
  [null, 'Sauce, soy, commercial', 'Savoury sauces', 200, 20],
  [null, 'Capers, pickled, canned', 'Pickles', 100, 15],
  [null, 'Spread, yeast, vegemite', 'Yeast extracts', 700, 5],
  [null, 'Soft drink, cola', 'Soft drinks', 170, 353],
  ['nut', 'Seed, sesame, unsalted', null, 2500, 15],
  [null, 'Bread or bread roll, topped/mixed with olives', null, 1200, 50],
  [null, 'Big Mac', null, 1070, 56],
] as const)('%s: %s', (group, name, category, kj, grams) => {
  expect(Math.round(usualServe(group, name, category, kj).grams)).toBe(grams);
});

test('a sprinkle is a small share of a standard serve, and a serve of cheese is a whole one', () => {
  expect(usualServe('nut', 'Seed, chia, dried', null, 2000).share).toBe(0.5);
  expect(usualServe('dairy', 'Cheese, cheddar', null, 1650).share).toBe(1);
});

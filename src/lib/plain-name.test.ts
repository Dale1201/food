import { expect, test } from 'vitest';
import { plainNames } from './plain-name';

const plain = (...names: string[]) => [...plainNames(names.map((name) => ({ id: name, name })), {}).values()];

test.each([
  ['Egg, chicken, whole, poached', 'Poached egg'],
  ['Bean, haricot, dried, boiled, drained', 'Boiled haricot beans'],
  ['Beef, rump steak, lean, grilled, no added fat', 'Grilled beef rump steak, lean'],
  ['Chicken, thigh, lean flesh, skin & fat, raw', 'Raw chicken thigh with skin & fat'],
  ['Milk, cow, fluid, reduced fat (~1%)', 'Reduced fat milk, 1% fat'],
  ['Onion, mature, brown skinned, peeled, raw', 'Raw brown onion'],
  ['Zucchini, green skin, baked, roasted, fried, stir-fried, grilled or BBQ\'d, added fat', 'Roasted, fried or grilled green skin zucchini with added fat'],
  ['Potato, wedges, regular, purchased frozen, baked or roasted, no added fat', 'Baked frozen potato wedges'],
  ['Breakfast cereal, wheat bran, pellets, unfortified', 'Bran sticks (All-Bran style)'],
  ["Breakfast cereal, wheat bran, pellets, added vitamins & minerals (Kellogg's All Bran)", "Kellogg's All Bran"],
  ['Bread, white, commercial, added fibre & vitamins B1, B3, B6 & E, Fe & Zn, toasted', 'Toasted white bread with added vitamins, minerals & fibre'],
  ['Rice, wild, uncooked', 'Uncooked wild rice'],
  ['Chicken, processed luncheon meat', 'Chicken, processed luncheon meat'],
  ['Lamb, fillet, lean, raw', 'Raw lamb fillet, lean'],
  ['Salmon, Atlantic, fillet, raw', 'Raw Atlantic salmon'],
  ['Dim sim, purchased frozen, microwaved or steamed', 'Steamed frozen dim sim'],
  ['Essence, all types (except vanilla)', 'Essence (except vanilla)'],
])('%s -> %s', (official, want) => {
  expect(plain(official)).toEqual([want]);
});

test('a dropped detail comes back when it tells two foods apart', () => {
  expect(plain('Oats, rolled, commercial', 'Oats, rolled')).toEqual(['Rolled oats, commercial', 'Rolled oats']);
  expect(plain('Coconut beverage, unfortified', 'Coconut beverage')).toEqual(['Coconut milk drink, unfortified', 'Coconut milk drink']);
});

test('a handwritten name wins, and a clash with it changes the other food', () => {
  const foods = ['Spread, yeast, vegemite', 'Vegemite'].map((name) => ({ id: name, name }));
  expect([...plainNames(foods, { 'Spread, yeast, vegemite': 'Vegemite' }).values()][0]).toBe('Vegemite');
});

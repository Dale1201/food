import { expect, test } from 'vitest';
import type { Family } from './group';
import { photoFor, photoForFamily } from './photo';
import type { FoodSummary } from './types';

const cases: [category: string, name: string, photo: string | null][] = [
  // Fruit, not what is made from it.
  ['Apples', 'Apple, pink lady, unpeeled, raw', 'apple-red'],
  ['Apples', 'Apple, green skin, unpeeled, raw', 'apple-green'],
  ['Apples', 'Apple, golden delicious, unpeeled, raw', null],
  ['Fruit juices', 'Juice, apple, commercial, added vitamin C', 'juice-apple'],
  ['Fruit juices', 'Juice, apple & mango, commercial', null],
  ['Fruits and Fruit Juices', 'Orange juice, raw', 'juice-orange'],
  ['Fruits and Fruit Juices', 'Orange peel, raw', null],
  ['Berry fruit', 'Strawberry, raw', 'strawberries'],
  ['Egg dishes, sweet', 'Mousse, strawberry, homemade', null],
  ['Dried vine fruit', 'Raisin', 'raisins'],
  ['Other fruit', 'Grape, black muscatel (muscat), raw', 'grapes-black'],
  ['Other fruit', 'Grape, red globe, raw', null],
  // Raw and cooked are different photos, and other cooking gets none.
  ['Chicken', 'Chicken, breast, lean flesh, raw', 'chicken-breast-raw'],
  ['Chicken', 'Chicken, breast, lean flesh, grilled, no added fat', 'chicken-breast'],
  ['Chicken', 'Chicken, breast, lean flesh, casseroled, no added fat', null],
  ['Beef and veal', 'Beef, rump steak, lean, raw', 'beef-steak-raw'],
  ['Beef and veal', 'Beef, rump steak, lean, grilled, no added fat', 'beef-steak'],
  ['Beef and veal', 'Beef, mince, regular fat, raw', 'mince-raw'],
  ['Leaf vegetables', 'Spinach, Mature English, fresh, boiled, drained', 'spinach'],
  ['Potatoes', 'Potato, sebago, peeled, raw', 'potato-raw'],
  ['Potatoes', 'Potato, sebago, peeled, boiled, drained', 'potato-boiled'],
  ['Cereal Grains and Pasta', 'Rice, brown, parboiled, dry', null],
  ['Cereal Grains and Pasta', 'Rice, brown, long-grain, cooked', 'rice-brown'],
  // A dish, not its main ingredient.
  ['Poultry dishes, with gravy/sauce, prepared at home', 'Curry, homemade, chicken, tomato based sauce', 'curry-chicken'],
  ['Burgers, prepared outside the home', 'Hamburger, beef patty, with cheese, fast food chain', 'cheeseburger'],
  ['Eggs, chicken', 'Egg, chicken, whole, poached', 'egg-poached'],
  ['Eggs, chicken', 'Egg, chicken, white (albumen) only, raw', null],
  ['Dairy and Egg Products', 'Egg, duck, whole, fresh, raw', null],
  ['Dairy and Egg Products', 'Egg, whole, raw, fresh', 'egg'],
  ['Dairy and Egg Products', 'Egg, whole, cooked, omelet', 'omelette'],
  ['Cheese, soft', 'Cheese, soft, white mould', 'cheese-camembert'],
  ['Peanut products', 'Peanut butter, smooth & crunchy, no added sugar or salt', 'peanut-butter'],
  // Words inside other words.
  ['Breads, and bread rolls, white', 'Bread, from white flour, sour dough, commercial', 'bread-sourdough'],
  ['Doughnuts', 'Doughnut, jam filled, sugar coated', 'doughnut-jam'],
  ['Vegetables and Vegetable Products', 'Sweet Potatoes, french fried, frozen as packaged', null],
  // Near misses.
  ['Milk, regular fat', 'Milk, cow, fluid, flavoured, chocolate, reduced fat', 'milk-chocolate'],
  ['Dairy and Egg Products', 'Yogurt, chocolate, nonfat milk', null],
  ['Packed fin fish', 'Tuna, canned in brine, drained', 'tuna-canned'],
  ['Packed fin fish', 'Tuna, with legumes or grains, canned', null],
  ['Baby Foods', 'Babyfood, carrots, strained', null],
];

test.each(cases)('%s: %s', (category, name, photo) => {
  expect(photoFor({ category, name, chain: null })).toBe(photo);
});

test('fast food goes by the item name, and is unsure about the rest', () => {
  const item = (name: string) => photoFor({ name, category: 'Burgers', chain: 'any' });
  expect(item('Big Mac')).toBe('cheeseburger');
  expect(item('Fries (medium)')).toBe('chips');
  expect(item('Veggie Delite 6 inch')).toBeNull();
  expect(item('Cheeseburger Tacos')).toBeNull();
  expect(item('Sweet Potato Fries')).toBeNull();
});

test('a food without a category has no photo', () => {
  expect(photoFor({ name: 'Apple, raw', category: null, chain: null })).toBeNull();
});

test('a family shows the photo most of its foods have, the first if tied', () => {
  const family = (...foods: [category: string, name: string][]): Family => ({
    title: '',
    size: foods.length,
    rows: [{ label: '', chips: foods.map(([category, name]) => ({ label: name, food: { category, name, chain: null } as FoodSummary })) }],
  });
  const raw: [string, string] = ['Eggs, chicken', 'Egg, chicken, whole, raw'];
  const poached: [string, string] = ['Eggs, chicken', 'Egg, chicken, whole, poached'];
  const white: [string, string] = ['Eggs, chicken', 'Egg, chicken, white (albumen) only, raw'];
  expect(photoForFamily(family(raw, poached, poached))).toBe('egg-poached');
  expect(photoForFamily(family(white, raw, poached))).toBe('egg');
  expect(photoForFamily(family(white))).toBeNull();
});

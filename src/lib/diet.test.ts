import { expect, test } from 'vitest';
import { suitsDiet } from './diet';

const allowed = (name: string, category: string | null, cholesterol: number | undefined = 0) =>
  (['omnivore', 'vegetarian', 'vegan'] as const).filter((diet) => suitsDiet(diet, { name, category, cholesterol }));

const EVERYONE = ['omnivore', 'vegetarian', 'vegan'];

test.each([
  ['Lentil, dried, boiled, drained', 'Mature legumes and pulses'],
  ['Bean, lima or butter, canned, drained', 'Mature legumes and pulses, commercially sterile'],
  ['Bean, butter, fresh, boiled, drained', 'Beans'],
  ['Peanut butter, smooth & crunchy, no added sugar or salt', 'Peanut products'],
  ['Pumpkin, butternut, peeled, fresh, baked, no added fat', 'Pumpkin'],
  ['Eggplant, unpeeled, fresh, roasted, no added fat', 'Other fruiting vegetables'],
  ['Melon, honey dew, peeled, raw', 'Other fruit'],
  ['Yoghurt, soy based, natural', 'Dairy milk substitute, yoghurt, unflavoured'],
  ['Soy beverage, regular fat (~3%), added Ca', 'Legume-based milk substitute, plain, fortified'],
  ['Porridge, rolled oats, made with dairy milk alternative', 'Porridge style, oat based'],
])('everyone can have %s', (name, category) => {
  expect(allowed(name, category)).toEqual(EVERYONE);
});

test.each([
  ['Egg, chicken, whole, hard-boiled', 'Eggs, chicken', 400],
  ['Milk, cow, fluid, reduced fat (~1%)', 'Milk, cow, fluid, reduced fat, <2 g/100 g', 5],
  ['Cheese, cheddar, natural, regular fat', 'Cheese, hard cheese ripened styles', 90],
  ['Yoghurt, natural, regular fat (~3%)', 'Yoghurt, natural, regular fat and high fat, fat >4 g/100 g', 10],
  ['Breakfast cereal, whole wheat, puffed, honey, unfortified', 'Breakfast cereal, wheat based', 0],
  ["Porridge, rolled oats, made with cow's milk", 'Porridge style, oat based', 7],
  ['Pasta, white wheat flour & egg, dry', 'Pasta and noodles (other than instant noodles), wheat based', 18],
  // The recipe has egg, which only the cholesterol shows.
  ['Pasta, white wheat flour, fresh, boiled, no added salt', 'Pasta and noodles (other than instant noodles), wheat based', 33],
  // Bread can hold milk or honey without saying so.
  ['Bread, from wholemeal flour', 'Breads, and bread rolls, wholemeal and brown', 0],
  // Quorn is bound with egg white.
  ['Meat alternative, mycoprotein/fungus base, cooked', 'Protein based meat substitutes', 0],
  ['Sausage, vegetarian style, fried, no added fat', 'Vegetable and legume based meat substitutes', 0],
])('%s is vegetarian but not vegan', (name, category, cholesterol) => {
  expect(allowed(name, category, cholesterol)).toEqual(['omnivore', 'vegetarian']);
});

test.each([
  ['Beef, rump steak, lean, grilled, no added fat', 'Beef and veal'],
  ['Salmon, pink, canned in brine, drained', 'Packed fin fish'],
  ['Mussel, blue, steamed', 'Molluscs, fresh, frozen'],
  ['Gelatine, all types', 'Gelatine'],
  ['Dripping, beef', 'Animal-based solid fats'],
  ['Baked beans, canned in tomato sauce, with sausages', 'Legume and pulse products'],
  ['Soup, vegetable, homemade', 'Soup, homemade, vegetable only'],
  // Often fortified with fish oil.
  ['Bread, from white flour, added omega-3 polyunsaturates', 'Bread, and bread rolls, additional voluntary fortification'],
  ['Milk, cow, fluid, reduced fat (~1.5%), added omega 3 polyunsaturates', 'Milk, cow, fluid, fortified'],
  // Traditionally set with animal rennet.
  ['Cheese, parmesan, fresh, regular fat', 'Cheese, hard cheese ripened styles'],
  ['Cheese, brie', 'Cheese, camembert, brie and other surface ripened cheeses'],
  // The fat, seasoning or gelatine is not stated.
  ['Potato, peeled, baked, roasted, fried, stir-fried, grilled or BBQ\'d, added fat', 'Potatoes'],
  ['Bean, refried, canned', 'Mature legumes and pulses, commercially sterile'],
  ['Tofu (soy bean curd), flavoured, as purchased', 'Tofu and tempeh'],
  ['Yoghurt, vanilla flavoured (~2%)', 'Yoghurt, flavoured or added fruit, reduced fat, fat 1-4 g/100 g'],
  ['Something new', 'A category added next year'],
  ['Something without a category', null],
])('%s is left out of restricted diets', (name, category) => {
  expect(allowed(name, category)).toEqual(['omnivore']);
});

test('a vegan is not offered a food with unknown cholesterol', () => {
  expect(suitsDiet('vegan', { name: 'Apple', category: 'Apples', cholesterol: undefined })).toBe(false);
});

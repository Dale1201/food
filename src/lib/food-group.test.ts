import { expect, test } from 'vitest';
import { foodGroup, isFortified } from './food-group';

test.each([
  ['Fruits and Fruit Juices', 'Melons, honeydew, raw', 'fruit'],
  ['Fruits and Fruit Juices', 'Apple juice, canned or bottled, unsweetened', 'juice'],
  ['Fruits and Fruit Juices', 'Pears, canned, juice pack, solids and liquids', 'fruit'],
  ['Fruits and Fruit Juices', 'Plums, canned, heavy syrup, drained', 'sweetened_fruit'],
  ['Vegetables and Vegetable Products', 'Tomatoes, red, ripe, canned, packed in tomato juice', 'vegetable'],
  ['Vegetables and Vegetable Products', 'Potatoes, baked, skin, without salt', 'potato'],
  ['Grains (other than rice) and grain fractions', 'Oats, rolled, uncooked', 'wholegrain'],
  ['Baked Products', 'Rolls, dinner, oat bran', 'grain'],
  ['Baked Products', 'Bread, whole-wheat, commercially prepared', 'wholegrain'],
  ['Dairy and Egg Products', 'Cheese, cream', null],
  ['Dairy and Egg Products', 'Egg, whole, raw, fresh', 'egg'],
  ['Yoghurt, natural, regular fat and high fat, fat >4 g/100 g', 'Yoghurt, natural, regular fat (~3%)', 'yoghurt'],
  ['Milk, flavoured, reduced fat', 'Milk, cow, fluid, flavoured, chocolate, reduced fat', 'sweetened_dairy'],
  ['Pork Products', 'Pork, fresh, leg (ham), whole, raw', 'red_meat'],
  ['Pork Products', 'Pork, cured, bacon, cooked', 'processed_meat'],
  ['Finfish and Shellfish Products', 'Fish, sardine, Atlantic, canned in oil', 'seafood'],
  ['Legumes and Legume Products', 'Peanut butter, smooth style, with salt', 'nut'],
  ['Coconut and coconut products', 'Coconut, cream, regular fat', null],
  ['Herbs, fresh', 'Mint, fresh, raw', 'seasoning'],
  ['Other fruiting vegetables', 'Chilli (chili), red, raw', 'seasoning'],
  ['Vegetables and Vegetable Products', 'Peppers, jalapeno, raw', 'seasoning'],
  ['Vegetables and Vegetable Products', 'Peppers, sweet, red, raw', 'vegetable'],
  ['Seaweeds', 'Salad, seaweed', 'vegetable'],
  ['Pumpkin', 'Pumpkin, golden nugget, peeled, fresh, raw', 'vegetable'],
  ['Liver', 'Beef, liver, grilled, no added fat', 'red_meat'],
  ['Processed meat, commercially sterile', 'Chicken, breast, flesh, canned in water, drained', 'poultry'],
  ['Legume and pulse products', 'Baked beans, canned in tomato sauce', 'legume'],
  ['Legumes and Legume Products', 'Beans, baked, canned, with franks', null],
  ['Porridge style, other cereals', 'Porridge, rice (congee), made with water', 'grain'],
  ['Other nuts and nut products and dishes', 'Nut, cashew, roasted, coated in honey', 'nut'],
  [null, 'Flat White', 'sweetened_dairy'],
  ['Legume-based milk substitute, plain', 'Soy beverage, unsweetened', 'plant_milk'],
  ['Fats and Oils', 'Oil, olive, salad or cooking', 'olive_oil'],
  [null, 'Anything', null],
])('%s: %s', (category, name, group) => {
  expect(foodGroup(category, name)).toBe(group);
});

test('fortified foods are told apart from unfortified ones', () => {
  expect(isFortified('Breakfast cereal, wheat based, fortified', 'Flakes')).toBe(true);
  expect(isFortified('Breakfast cereal, wheat based', 'Flakes, unfortified')).toBe(false);
  expect(isFortified('Sweets', 'Puddings, rice, ready-to-eat')).toBe(false);
  expect(isFortified(null, 'Noodles, egg, dry, unenriched')).toBe(false);
});

import { expect, test } from 'vitest';
import { tipsFor } from './absorption';
import type { NutrientKey } from './nutrients';
import { DEFAULT_PROFILE, type Profile } from './profile';
import type { Quality } from './types';

const VEGAN: Profile = { ...DEFAULT_PROFILE, diet: 'vegan' };

function tips(
  category: string,
  name: string,
  amounts: Partial<Record<NutrientKey, number>>,
  { profile = DEFAULT_PROFILE, cholesterol = 0, quality = 'measured' }: { profile?: Profile; cholesterol?: number | null; quality?: Quality } = {},
) {
  const nutrients = (Object.keys(amounts) as NutrientKey[]).map((key) => ({ key, per100: 1, quality }));
  const withCholesterol = cholesterol === null ? nutrients : [...nutrients, { key: 'cholesterol' as const, per100: cholesterol, quality }];
  return tipsFor({ name, category, nutrients: withCholesterol }, amounts, profile);
}
const ids = (...args: Parameters<typeof tips>) => tips(...args).map((t) => t.id);

const LENTILS = ['Mature legumes and pulses', 'Lentil, dried, boiled, drained'] as const;
const SPINACH = ['Leaf vegetables', 'Spinach, baby, fresh, raw'] as const;

test('plant iron gets vitamin C, and iron-rich servings also get the tea and coffee tip', () => {
  expect(ids(...LENTILS, { iron: 1.2 })).toEqual([]);
  expect(ids(...LENTILS, { iron: 1.4 })).toEqual(['add-vitamin-c']);
  expect(ids(...LENTILS, { iron: 4 })).toEqual(['add-vitamin-c', 'iron-without-tea']);
});

test('someone who needs more iron sees the same iron tips', () => {
  const pregnant: Profile = { ...DEFAULT_PROFILE, sex: 'female', lifeStage: 'pregnant' };
  expect(ids(...LENTILS, { iron: 1.4 }, { profile: pregnant })).toEqual(['add-vitamin-c']);
});

test('food that already has vitamin C is not told to add it', () => {
  expect(ids('Broccoli, broccolini and cauliflower', 'Broccoli, fresh, raw', { iron: 1.4, vit_c: 80 })).toEqual(['vitamin-c-helps-iron']);
  expect(ids('Breakfast cereal, mixed grain, fortified', 'Flakes, added vitamins & minerals', { iron: 2, vit_c: 40 })).toEqual([]);
});

test('iron from meat, or that may be from meat, gets no plant iron tip', () => {
  expect(ids('Beef and veal', 'Beef, rump steak, grilled', { iron: 4 }, { cholesterol: 70 })).toEqual([]);
  expect(ids('Legumes and Legume Products', 'Beans, baked, canned, with beef', { iron: 4 }, { cholesterol: 22 })).toEqual([]);
  expect(ids(...LENTILS, { iron: 4 }, { cholesterol: null })).toEqual([]);
});

test('estimated values give no tips', () => {
  expect(ids(...LENTILS, { iron: 4 }, { quality: 'estimated' })).toEqual([]);
});

test('vegetables with vitamin A or K and little fat are told to add some', () => {
  const carrot = ['Carrots', 'Carrot, mature, peeled, fresh, raw'] as const;
  expect(tips(...carrot, { vit_a: 900, retinol: 0, fat: 0.1 })[0].text).toContain('the vitamin A in this');
  expect(tips(...carrot, { vit_a: 900, vit_k: 20, fat: 0.1 })[0].text).toContain('the vitamins A and K in this');
  expect(ids(...carrot, { vit_a: 900, fat: 6 })).toEqual([]);
  expect(ids(...carrot, { vit_a: 900 })).toEqual([]);
  expect(ids(...carrot, { vit_a: 900, retinol: 850, fat: 0.1 })).toEqual([]);
});

test('high-oxalate plants say their calcium is hard to absorb, and water spinach does not', () => {
  expect(tips(...SPINACH, { calcium: 120 })[0].text).toContain('about 5%');
  expect(tips('Other fruit', 'Rhubarb, stewed', { calcium: 120 })[0].text).toMatch(/^Rhubarb .* only a little/);
  expect(tips('Vegetables and Vegetable Products', 'Chard, swiss, cooked', { calcium: 120 })[0].text).toMatch(/^Silverbeet /);
  expect(ids(...SPINACH, { calcium: 60 })).toEqual([]);
  expect(ids('Leaf vegetables', 'Spinach, water, cooked', { calcium: 120 })).toEqual([]);
});

test('partner foods follow the diet setting', () => {
  const amounts = { calcium: 120, vit_a: 500, fat: 0.5 };
  const text = (profile: Profile) => tips(...SPINACH, amounts, { profile }).map((t) => t.text).join(' ');
  expect(text(DEFAULT_PROFILE)).toMatch(/milk, yoghurt.*egg/);
  expect(text(VEGAN)).not.toMatch(/\b(milk|yoghurt|egg|cheese|meat|fish)\b/);
});

test('at most 3 tips, one per nutrient first, in the order that matters to the profile', () => {
  const amounts = { calcium: 200, iron: 6, vit_a: 900, vit_c: 5, fat: 0.5 };
  expect(ids(...SPINACH, amounts)).toEqual(['oxalate', 'add-vitamin-c', 'add-fat']);
  const pregnant: Profile = { ...DEFAULT_PROFILE, sex: 'female', lifeStage: 'pregnant' };
  expect(ids(...SPINACH, amounts, { profile: pregnant })[0]).toBe('add-vitamin-c');
});

test('tea and coffee get their own tips, and drinks that only taste of them do not', () => {
  expect(ids('Tea, regular, prepared with water', 'Tea, regular, black, brewed', {})).toEqual(['tea']);
  expect(ids('Beverages', 'Beverages, tea, green, brewed, regular', {})).toEqual(['tea']);
  expect(ids('Coffee beverage, prepared with water', 'Coffee, long black', {})).toEqual(['coffee']);
  expect(ids('Beverages', 'Beverages, tea, black, ready-to-drink, lemon', {})).toEqual([]);
  expect(ids('Milk, flavoured, reduced fat', 'Iced coffee, commercially packaged', {})).toEqual([]);
  expect(ids('Cakes, other', 'Cake, coffee', {})).toEqual([]);
});

test('ingredients and infant foods get no tips', () => {
  expect(ids('Cereal Grains and Pasta', 'Wheat flour, whole-grain', { iron: 5 })).toEqual([]);
  expect(ids('Breads, and bread rolls, wholemeal and brown', 'Bread, from wholemeal flour', { iron: 2 })).toEqual(['add-vitamin-c']);
  expect(ids('Herbs (dried) and spices', 'Thyme, dried', { iron: 1.5 })).toEqual([]);
  expect(ids('Infant cereals', 'Infant cereal, rice', { iron: 5, vit_c: 40 })).toEqual([]);
});

test('a tip about vitamin K alone is ranked by vitamin K, not vitamin A', () => {
  const kale = ['Leaf vegetables', 'Kale, fresh, raw'] as const;
  const amounts = { vit_k: 60, fat: 0.4, vit_c: 40 };
  // Vitamin C matters more than vitamin K for this profile, and less than vitamin A.
  expect(ids(...kale, { ...amounts, vit_a: 0 })).toEqual(['vitamin-c-helps-iron', 'add-fat']);
  expect(ids(...kale, { ...amounts, vit_a: 900 })).toEqual(['add-fat', 'vitamin-c-helps-iron']);
});

test('bread made from flour is a serving, and flour is not', () => {
  expect(ids('English-style muffins', 'Muffin, English style, from white flour, toasted', { iron: 1.4 })).toEqual(['add-vitamin-c']);
  expect(ids('Breads, and bread rolls, white', 'Bagel, from white flour, commercial', { iron: 1.4 })).toEqual(['add-vitamin-c']);
  expect(ids('Grains (other than rice) and grain fractions', 'Flour, wheat, wholemeal', { iron: 1.4 })).toEqual([]);
});

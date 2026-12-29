import { expect, test } from 'vitest';
import { describeVisual, formatFraction, roundMeasure, spoonLevel, visualFor } from './visual';

const food = (name: string, category: string, density: number | null, ...portions: [string, number][]) => ({
  name,
  category,
  chain: null as string | null,
  density,
  portions: portions.map(([label, grams], i) => ({ label, grams, isDefault: i === 0 })),
});
const text = (f: ReturnType<typeof food>, grams: number) => {
  const v = visualFor(f, grams);
  return v && describeVisual(v);
};

const peanutButter = food('Peanut butter', 'Peanut products', 1.2, ['1 tablespoon', 24]);

test('spreads go from teaspoons to tablespoons to cups', () => {
  expect(text(peanutButter, 0.5)).toBe('Less than ¼ teaspoon');
  expect(text(peanutButter, 6)).toBe('About 1 teaspoon');
  expect(text(peanutButter, 24)).toBe('About 1 tablespoon');
  expect(text(peanutButter, 50)).toBe('About 2 tablespoons');
  expect(text(peanutButter, 150)).toBe('About ½ cup');
});

test('countable foods use the serving picked, else the default', () => {
  const egg = food('Egg, chicken', 'Eggs, chicken', 1, ['1 egg medium', 44], ['1 egg jumbo', 60]);
  expect(text(egg, 88)).toBe('About 2 × egg medium (44 g each)');
  expect(text(egg, 60)).toBe('About 1 × egg jumbo (60 g each)');
  expect(visualFor(egg, 44)).toMatchObject({ shape: 'egg' });
});

test('packets and spoons are not countable pieces', () => {
  expect(visualFor(food('Sugar', 'Sugar', null, ['1 packet single serve', 3], ['1 cup', 200]), 3)).toBeNull();
});

test('containers, orders and US volumes are not pieces', () => {
  const milk = food('Milk, whole', 'Dairy and Egg Products', 1.03, ['1 cup', 244], ['1 quart', 976]);
  expect(text(milk, 244)).toBe('About 1 cup');
  expect(text(food('Lime juice, raw', 'Fruits and Fruit Juices', 1.02, ['1 lime yields', 44]), 242)).toBe('About 1 cup');
  for (const label of ['1 order', '1 punnet', '1 regular', '1 medium']) expect(visualFor(food('Fries', 'Sides', null, [label, 111]), 111)).toBeNull();
});

test('a menu section named after a meat is not a cut of it', () => {
  expect(text({ ...food('Chicken Royale', 'Chicken', null, ['1 burger', 140]), chain: 'hungry-jacks-au' }, 140)).toBe('About 1 × burger (140 g each)');
  expect(visualFor({ ...food('Popcorn Chicken', 'Chicken', null, ['1 regular', 128]), chain: 'kfc-au' }, 128)).toBeNull();
});

test('trimmed fat is not drawn as a steak, and light pieces keep their weight', () => {
  expect(visualFor(food('Beef, all cuts, separable fat, raw', 'Beef and veal', null), 100)).toBeNull();
  expect(visualFor(food('Beef, round, separable lean and fat, raw', 'Beef Products', null), 100)?.type).toBe('plate');
  expect(text(food('Nut, pine', 'Other nuts', 0.6, ['1 nut', 0.2]), 0.4)).toBe('About 2 × nut (0.2 g each)');
});

test('too many pieces fall back to a volume', () => {
  expect(text(food('Nut, almond', 'Other nuts', 0.6, ['1 nut', 1.2]), 90)).toBe('About ⅔ cup');
});

test('meat is a size on a plate, whatever its diced density, unless minced or too big', () => {
  expect(text(food('Beef, steak, grilled, no added fat', 'Beef and veal', 0.58), 116)).toBe('About 1 playing card in size, 2 cm thick');
  expect(visualFor(food('Beef, mince', 'Beef and veal', 0.9), 116)?.type).toBe('cups');
  expect(visualFor(food('Beef, roast', 'Beef and veal', null), 2000)).toBeNull();
  expect(visualFor(food('Duck, lean flesh', 'Other poultry', null, ['1 drumstick', 94]), 94)?.type).toBe('plate');
});

test('a strip steak is a cut, stir-fry strips are not', () => {
  expect(visualFor(food('Beef, strip steaks, lean only, raw', 'Beef Products', null), 150)?.type).toBe('plate');
  expect(visualFor(food('Beef, stir-fry strips, lean, raw', 'Beef and veal', null), 150)).toBeNull();
});

test('foods with no usable size draw nothing', () => {
  expect(visualFor(food('Butter chicken', 'Poultry dishes', null), 100)).toBeNull();
  expect(visualFor(food('Pizza, cheese', 'Pizza', 0.5), 100)).toBeNull();
});

test('fractions round to the nearest kitchen measure', () => {
  expect([0.1, 0.34, 0.9, 1.5, 2.08, 7.3].map(formatFraction)).toEqual(['¼', '⅓', '1', '1½', '2', '7']);
});

test('drawings round to the same amount the caption names', () => {
  expect([0.1, 0.9, 1.5, 2.08, 7.3].map(roundMeasure)).toEqual([0.25, 1, 1.5, 2, 7]);
});

test('a half-full spoon is filled past half its height', () => {
  expect(spoonLevel(1)).toBeCloseTo(1, 3);
  expect(spoonLevel(0.5)).toBeCloseTo(0.6527, 3);
});

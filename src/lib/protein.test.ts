import { expect, test } from 'vitest';
import { aminoScore, formatEaaProfile, mixtureScore, parseEaaProfile, proteinSplit, typicalProteinType, type EaaProfile } from './protein';

// mg of amino acid per g protein
const beef: EaaProfile = { his: 34, ile: 46, leu: 80, lys: 50, saa: 38, aaa: 80, thr: 44, trp: 11, val: 50 };
const wheat: EaaProfile = { his: 23, ile: 35, leu: 68, lys: 26, saa: 39, aaa: 77, thr: 28, trp: 12, val: 43 };
const lentil: EaaProfile = { his: 28, ile: 43, leu: 72, lys: 70, saa: 21, aaa: 80, thr: 36, trp: 9, val: 50 };

test('beef is complete; its weakest amino acid is still reported', () => {
  expect(aminoScore(beef)).toMatchObject({ complete: true, weakest: 'lys' });
});

test('wheat is incomplete, weakest in lysine', () => {
  expect(aminoScore(wheat)).toMatchObject({ complete: false, weakest: 'lys' });
  expect(aminoScore(wheat).score).toBeCloseTo(26 / 45);
});

test('lentils are just under the adult pattern for methionine but within tolerance', () => {
  expect(aminoScore(lentil)).toMatchObject({ complete: true, weakest: 'saa' });
  expect(aminoScore(lentil).score).toBeCloseTo(21 / 22);
});

test('a profile below 90% of the pattern is incomplete', () => {
  expect(aminoScore({ ...beef, val: 39 * 0.89 }).complete).toBe(false);
  expect(aminoScore({ ...beef, val: 39 * 0.9 }).complete).toBe(true);
});

test('a mixture weighs each profile by its grams of protein', () => {
  // Lysine: (10 x 26 + 5 x 70) / 15 = 40.67 mg/g, against 45 in the pattern.
  const enough = mixtureScore([{ profile: wheat, protein: 10 }, { profile: lentil, protein: 5 }]);
  expect(enough).toMatchObject({ complete: true, weakest: 'lys' });
  expect(enough.score).toBeCloseTo(610 / 15 / 45);
  // Lysine: (10 x 26 + 4 x 70) / 14 = 38.57 mg/g.
  const short = mixtureScore([{ profile: wheat, protein: 10 }, { profile: lentil, protein: 4 }]);
  expect(short).toMatchObject({ complete: false, weakest: 'lys' });
  expect(short.score).toBeCloseTo(540 / 14 / 45);
});

test('two foods short on the same amino acid stay incomplete', () => {
  expect(mixtureScore([{ profile: wheat, protein: 10 }, { profile: wheat, protein: 50 }]).score).toBeCloseTo(26 / 45);
});

test('a profile survives being stored, to one decimal place', () => {
  const stored = formatEaaProfile({ ...beef, trp: 11.26 });
  expect(stored).toBe('34,46,80,50,38,80,44,11.3,50');
  expect(parseEaaProfile(stored)).toEqual({ ...beef, trp: 11.3 });
});

test.each([null, '', '1,2,3', '34,46,80,50,38,80,44,x,50', '34,46,80,50,38,80,44,,50'])('a stored profile of %j is no profile', (stored) => {
  expect(parseEaaProfile(stored)).toBeNull();
});

test.each([
  ['Beef Products', 'Beef, ground, raw', 'complete'],
  ['Dairy and Egg Products', 'Egg, whole, raw', 'complete'],
  ['Legumes and Legume Products', 'Lentils, boiled', 'incomplete'],
  ['Legumes and Legume Products', 'Tofu, firm', 'complete'],
  ['Legumes and Legume Products', 'Soybeans, mature, boiled', 'complete'],
  ['Cereal Grains and Pasta', 'Quinoa, cooked', 'complete'],
  ['Cereal Grains and Pasta', 'Rice, white, cooked', 'incomplete'],
  ['Leaf vegetables', 'Spinach, raw', 'incomplete'],
  ['Cheese, hard cheese ripened styles', 'Cheese, cheddar', 'complete'],
  ['Beef/veal dishes, with gravy/sauce, prepared at home', 'Beef stew', 'complete'],
  ['Egg dishes, savoury', 'Omelette', 'complete'],
  ['Pizza, prepared outside the home', 'Pizza, cheese', null],
  ['Sandwiches and filled rolls, prepared outside the home', 'Sandwich, ham', null],
  ['Gelatine', 'Gelatine, all types', 'incomplete'],
  ['Milk substitute, legume-based', 'Soy milk', 'complete'],
  ['Cereal-based milk substitute, plain', 'Rice milk', 'incomplete'],
  ['Nut and Seed Products', 'Almonds', 'incomplete'],
  [null, 'Mystery food', null],
  ['Salads, vegetable based', 'Salad, Asian style, made with cabbage, carrot, onion, fresh herbs, peanuts & poached chicken', null],
  ['Mature legumes and pulses, commercially sterile', 'Baked beans, canned in tomato sauce, with sausages', null],
  ['Potato mixed dishes', 'Potato, filled with bacon, cheese &/or sour cream', null],
  ['Stuffed vegetables and vegetable dishes', 'Capsicum, stuffed', null],
  ['Muesli or cereal style bars and balls', 'Bar, high protein, reduced carbohydrate, chocolate flavour', null],
  ['Savoury filled or topped breads and bread rolls', 'Bread roll, topped with cheese & bacon', null],
  ['Vegetable and legume based meat substitutes', 'Meat alternative, nut based, cooked', 'incomplete'],
  ['Breads, and bread rolls, mixed grain', 'Bread roll, mixed grain', 'incomplete'],
  ['Mixed nuts or nuts and seeds', 'Mixed nuts, with peanuts, salted', 'incomplete'],
] as const)('typicalProteinType(%j, %j) = %s', (category, name, want) => {
  expect(typicalProteinType(category, name)).toBe(want);
});

test('proteinSplit sums protein grams by type', () => {
  expect(
    proteinSplit([
      { protein: 20, type: 'complete' },
      { protein: 5, type: 'incomplete' },
      { protein: 3, type: null },
      { protein: 10, type: 'complete' },
    ]),
  ).toEqual({ complete: 30, incomplete: 5, unknown: 3 });
});

import { expect, test } from 'vitest';
import { familyOf, groupResults, type Section } from './group';
import type { FoodSummary } from './types';

let i = 0;
const food = (name: string, o: Partial<FoodSummary> = {}): FoodSummary => ({
  id: `f${++i}`, name, plainName: name, category: null, source: 'afcd', kind: 'ingredient', region: 'au', chain: null, chainName: null, grade: null, score: null, proteinType: null, proteinBasis: null, weakestAa: null, aminoScore: null,
  defaultPortion: null, energyKjPer100: null, proteinPer100: null, ...o,
});

test.each([
  ['Egg, chicken, whole, poached', 'Egg, chicken'],
  ['Egg, chicken, scotch', 'Egg, chicken'],
  ['Kale, raw', 'Kale'],
  ['Tofu', 'Tofu'],
])('%j is one of the %j foods', (name, family) => {
  expect(familyOf(name)).toBe(family);
});

const eggs = [
  food('Egg, chicken, whole, raw', { plainName: 'Raw egg' }),
  food('Egg, chicken, whole, poached', { plainName: 'Poached egg' }),
  food('Egg, chicken, yolk, raw', { plainName: 'Raw egg yolk' }),
  food('Egg, duck, whole, raw'),
  food('Custard, egg, vanilla, homemade', { kind: 'dish' }),
  food('Egg, chicken, whole, hard-boiled', { plainName: 'Hard-boiled egg' }),
  food('Egg, whole, preserved'),
  food('Eggs, Grade A, Large, egg whole', { source: 'usda', region: 'us' }),
  food('Bacon & Egg McMuffin', { source: 'chain', kind: 'fast_food', chain: 'mcdonalds-au', chainName: "McDonald's" }),
  food('Omelette, chicken egg, no added fat', { kind: 'dish' }),
];

const ids = (sections: Section[]) =>
  sections.flatMap((s) =>
    s.entries.flatMap((e) => (e.type === 'food' ? [e.food.id] : e.family.chips.map((c) => c.food.id))),
  );

test('egg results group into sections and families', () => {
  const s = groupResults(eggs);
  expect(s.map((x) => x.key)).toEqual(['ingredients', 'dishes', 'fast_food', 'us']);
  const ing = s[0];
  expect(ing.count).toBe(6);
  const chicken = ing.entries[0];
  expect(chicken.type).toBe('family');
  if (chicken.type !== 'family') return;
  expect(chicken.family.title).toBe('Egg');
  expect(chicken.family.chips.map((c) => c.label)).toEqual(['raw', 'poached', 'raw yolk', 'hard-boiled']);
  expect(ing.entries[1]).toEqual({ type: 'food', food: eggs[3] });
  expect(ing.entries[2]).toEqual({ type: 'food', food: eggs[6] });
  expect(s[1].entries.map((e) => e.type)).toEqual(['food', 'food']);
});

test('every result appears exactly once', () => {
  const out = ids(groupResults(eggs));
  expect(out.sort()).toEqual(eggs.map((f) => f.id).sort());
});

test('sections follow best rank, US data always last', () => {
  const s = groupResults([
    food('Wicked Wings', { source: 'chain', kind: 'fast_food' }),
    food('Chicken, wing, raw'),
  ]);
  expect(s.map((x) => x.key)).toEqual(['fast_food', 'ingredients']);
  const s2 = groupResults([food('Egg, raw', { source: 'usda', region: 'us' }), food('Egg, chicken, whole, raw')]);
  expect(s2.map((x) => x.key)).toEqual(['ingredients', 'us']);
});

test('empty input gives no sections', () => {
  expect(groupResults([])).toEqual([]);
});

const family = (foods: FoodSummary[]) => {
  const [entry] = groupResults(foods)[0].entries;
  return entry.type === 'family' ? [entry.family.title, ...entry.family.chips.map((c) => c.label)] : null;
};

test('a family is titled with the words its names share', () => {
  const steak = (official: string, plainName: string) => food(`Beef, rump steak, ${official}`, { plainName });
  expect(family([steak('lean, raw', 'Raw beef rump steak, lean'), steak('untrimmed, grilled', 'Grilled beef rump steak, untrimmed')])).toEqual(['Beef rump steak', 'raw, lean', 'grilled, untrimmed']);
  expect(family([food('Onions, raw'), food('Onions, dehydrated flakes')])).toEqual(['Onions', 'raw', 'dehydrated flakes']);
});

test('a family is titled with the food, not with a detail its names share', () => {
  const yoghurt = (official: string, plainName: string) => food(`Yoghurt, coconut, ${official}`, { plainName });
  expect(family([yoghurt('natural', 'Natural coconut yoghurt'), yoghurt('flavoured, with additions', 'Yoghurt, coconut, flavoured')])).toEqual(['Yoghurt', 'natural coconut', 'coconut, flavoured']);
  expect(family([food('Nut, cashew, raw', { plainName: 'Raw cashews' }), food('Nut, cashew, roasted', { plainName: 'Roasted cashews' })])).toEqual(['Cashews', 'raw', 'roasted']);
});

test('a family with brand names, or with nothing shared, shows each name in full', () => {
  const bran = (official: string, plainName: string) => food(`Breakfast cereal, wheat bran, ${official}`, { plainName });
  expect(family([bran('pellets', "Kellogg's All Bran"), bran('flakes', 'Bran flakes')])).toEqual(['Breakfast cereal, wheat bran', "Kellogg's All Bran", 'Bran flakes']);
  expect(family([bran('pellets', 'Raw sticks'), bran('flakes', 'Raw flakes')])).toEqual(['Breakfast cereal, wheat bran', 'Raw sticks', 'Raw flakes']);
});

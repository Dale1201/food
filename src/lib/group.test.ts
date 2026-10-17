import { expect, test } from 'vitest';
import { groupResults, splitName, type Section } from './group';
import type { FoodSummary } from './types';

let i = 0;
const food = (name: string, o: Partial<FoodSummary> = {}): FoodSummary => ({
  id: `f${++i}`, name, source: 'afcd', kind: 'ingredient', region: 'au', chain: null, chainName: null, grade: null, nrf: null, proteinType: null, proteinBasis: null, weakestAa: null, aminoScore: null,
  defaultPortion: null, energyKjPer100: null, proteinPer100: null, ...o,
});

test.each([
  ['Egg, chicken, whole, poached', { family: 'Egg, chicken', row: 'whole', chip: 'poached' }],
  ['Egg, chicken, whole, fried, added fat', { family: 'Egg, chicken', row: 'whole', chip: 'fried, added fat' }],
  ['Egg, chicken, scotch', { family: 'Egg, chicken', row: null, chip: 'scotch' }],
  ['Kale, raw', { family: 'Kale', row: null, chip: 'raw' }],
  ['Tofu', { family: 'Tofu', row: null, chip: 'Tofu' }],
])('splitName(%j)', (name, want) => {
  expect(splitName(name)).toEqual(want);
});

const eggs = [
  food('Egg, chicken, whole, raw'),
  food('Egg, chicken, whole, poached'),
  food('Egg, chicken, yolk, raw'),
  food('Egg, duck, whole, raw'),
  food('Custard, egg, vanilla, homemade', { kind: 'dish' }),
  food('Egg, chicken, whole, hard-boiled'),
  food('Egg, whole, preserved'),
  food('Eggs, Grade A, Large, egg whole', { source: 'usda', region: 'us' }),
  food('Bacon & Egg McMuffin', { source: 'chain', kind: 'fast_food', chain: 'mcdonalds-au', chainName: "McDonald's" }),
  food('Omelette, chicken egg, no added fat', { kind: 'dish' }),
];

const ids = (sections: Section[]) =>
  sections.flatMap((s) =>
    s.entries.flatMap((e) => (e.type === 'food' ? [e.food.id] : e.family.rows.flatMap((r) => r.chips.map((c) => c.food.id)))),
  );

test('egg results group into sections and families', () => {
  const s = groupResults(eggs);
  expect(s.map((x) => x.key)).toEqual(['ingredients', 'dishes', 'fast_food', 'us']);
  const ing = s[0];
  expect(ing.count).toBe(6);
  const chicken = ing.entries[0];
  expect(chicken.type).toBe('family');
  if (chicken.type !== 'family') return;
  expect(chicken.family.title).toBe('Egg, chicken');
  expect(chicken.family.size).toBe(4);
  expect(chicken.family.rows.map((r) => [r.label, r.chips.map((c) => c.label)])).toEqual([
    ['whole', ['raw', 'poached', 'hard-boiled']],
    ['yolk', ['raw']],
  ]);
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
    food('KFC, wing', { source: 'usda', region: 'us', kind: 'fast_food' }),
    food('Chicken, wing, raw'),
  ]);
  expect(s.map((x) => x.key)).toEqual(['fast_food', 'ingredients']);
  const s2 = groupResults([food('Egg, raw', { source: 'usda', region: 'us' }), food('Egg, chicken, whole, raw')]);
  expect(s2.map((x) => x.key)).toEqual(['ingredients', 'us']);
});

test('US fast food sits with fast food; empty input gives no sections', () => {
  expect(groupResults([food('KFC, wing', { source: 'usda', region: 'us', kind: 'fast_food' })])[0].key).toBe('fast_food');
  expect(groupResults([])).toEqual([]);
});

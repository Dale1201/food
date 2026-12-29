import { expect, test } from 'vitest';
import { pairingFor, type PairingPartner } from './pairing';
import type { EaaProfile } from './protein';

const wheat: EaaProfile = { his: 23, ile: 35, leu: 68, lys: 26, saa: 39, aaa: 77, thr: 28, trp: 12, val: 43 };
const lentil: EaaProfile = { his: 28, ile: 43, leu: 72, lys: 70, saa: 21, aaa: 80, thr: 36, trp: 9, val: 50 };
const egg: EaaProfile = { his: 24, ile: 53, leu: 86, lys: 72, saa: 53, aaa: 92, thr: 48, trp: 12, val: 61 };

const PARTNERS: PairingPartner[] = [
  { id: 'lentils', name: 'Cooked lentils', role: 'legume', profile: lentil, proteinPer100: 8, amounts: [{ label: '½ cup', grams: 100 }, { label: '1 cup', grams: 200 }] },
  { id: 'chickpeas', name: 'Canned chickpeas', role: 'legume', profile: lentil, proteinPer100: 8, amounts: [{ label: '1 cup', grams: 200 }] },
  { id: 'pita', name: 'Pita', role: 'grain', profile: wheat, proteinPer100: 9, amounts: [{ label: '1 regular', grams: 66 }] },
  { id: 'cashews', name: 'Cashews', role: 'nuts', sweet: true, profile: egg, proteinPer100: 17, amounts: [{ label: '1 handful', grams: 36 }] },
  { id: 'milk', name: 'Milk', role: 'dairy', sweet: true, profile: egg, proteinPer100: 3, amounts: [{ label: '1 cup', grams: 260 }] },
  { id: 'egg', name: 'Boiled egg', role: 'egg', profile: egg, proteinPer100: 12, amounts: [{ label: '1 egg', grams: 50 }] },
  { id: 'tuna', name: 'Canned tuna', role: 'meat', profile: egg, proteinPer100: 26, amounts: [{ label: '1 small can', grams: 95 }] },
];

type Food = Parameters<typeof pairingFor>[0];
const pasta: Food = {
  id: 'pasta',
  name: 'Pasta, cooked',
  category: 'Cereal Grains and Pasta',
  proteinType: 'incomplete',
  proteinBasis: 'amino_acids',
  weakestAa: 'lys',
  aminoProfile: wheat,
  proteinPer100: 10,
};
const typical: Food = { ...pasta, proteinBasis: 'food_type', weakestAa: null, aminoProfile: null };

const measured = (food: Food, grams = 100, diet: Parameters<typeof pairingFor>[2] = 'omnivore') => {
  const p = pairingFor(food, grams, diet, PARTNERS);
  return p?.kind === 'measured' ? p.suggestions.map((s) => `${s.name}, ${s.amount.label}`) : p;
};
const typicalPartners = (food: Food, diet: Parameters<typeof pairingFor>[2] = 'omnivore') => {
  const p = pairingFor(food, 100, diet, PARTNERS);
  return p?.kind === 'typical' ? { gap: p.gap, names: p.partners.map((x) => x.name) } : p;
};

test('offers one food of each kind first, in the smallest amount that completes the protein', () => {
  expect(measured(pasta)).toEqual(['Cooked lentils, ½ cup', 'Cashews, 1 handful', 'Milk, 1 cup', 'Boiled egg, 1 egg', 'Canned tuna, 1 small can']);
});

test('a larger serving needs a larger amount, and drops partners that fall short', () => {
  expect(measured(pasta, 200)).toEqual(['Cooked lentils, 1 cup', 'Canned tuna, 1 small can', 'Canned chickpeas, 1 cup']);
});

test('says so when no ordinary amount is enough', () => {
  expect(measured(pasta, 2000)).toEqual([]);
});

test('follows the diet in the profile', () => {
  expect(measured(pasta, 100, 'vegetarian')).toEqual(['Cooked lentils, ½ cup', 'Cashews, 1 handful', 'Milk, 1 cup', 'Boiled egg, 1 egg', 'Canned chickpeas, 1 cup']);
  expect(measured(pasta, 100, 'vegan')).toEqual(['Cooked lentils, ½ cup', 'Cashews, 1 handful', 'Canned chickpeas, 1 cup']);
});

test.each([
  ['Sweet biscuits, with chocolate', 'Biscuit, sweet'],
  ['Baked Products', 'Cake, sponge'],
  ['Breakfast Cereals', 'Corn flakes'],
])('a food from %j gets no savoury partners', (category, name) => {
  expect(measured({ ...pasta, category, name })).toEqual(['Cashews, 1 handful', 'Milk, 1 cup']);
});

test('bread is savoury, whatever else its name says', () => {
  expect(measured({ ...pasta, category: 'Baked Products', name: 'Muffins, English, plain' })).toContain('Cooked lentils, ½ cup');
});

test('a food without a measured profile gets partners by food type, with no amounts', () => {
  expect(typicalPartners(typical)).toEqual({ gap: 'lys', names: ['Cooked lentils', 'Cashews', 'Milk', 'Boiled egg', 'Canned tuna'] });
  expect(typicalPartners({ ...typical, category: 'Mature legumes and pulses', name: 'Chickpea, canned' })).toEqual({
    gap: 'saa',
    names: ['Pita', 'Cashews', 'Milk', 'Boiled egg', 'Canned tuna'],
  });
  expect(typicalPartners({ ...typical, category: 'Potatoes', name: 'Potato, baked' }, 'vegan')).toEqual({
    gap: null,
    names: ['Cooked lentils', 'Cashews', 'Canned chickpeas'],
  });
});

test('an estimated type keeps the amino acid it borrowed and is marked as an estimate', () => {
  expect(pairingFor({ ...typical, category: 'Sides', name: 'Chips', proteinBasis: 'estimated', weakestAa: 'leu' }, 100, 'omnivore', PARTNERS)).toMatchObject({
    kind: 'typical',
    basis: 'estimated',
    gap: 'leu',
  });
});

test('a takeaway side with an unknown shortfall gets general partners', () => {
  expect(pairingFor({ ...typical, category: 'Sides', name: 'Chips', proteinBasis: 'estimated' }, 100, 'omnivore', PARTNERS)).toMatchObject({
    kind: 'typical',
    basis: 'estimated',
    gap: null,
  });
});

test.each<[string, Partial<Food>, number]>([
  ['complete protein', { proteinType: 'complete' }, 100],
  ['an unknown protein type', { proteinType: null }, 100],
  ['too little protein in the serving', {}, 20],
  ['no protein value', { proteinPer100: null }, 100],
  ['meat measured just under the pattern', { category: 'Beef Products', name: 'Beef, ground' }, 100],
  ['baby food', { category: 'Infant cereals', name: 'Infant cereal' }, 100],
  ['a drink', { category: 'Cereal-based milk substitute, plain', name: 'Oat beverage' }, 100],
])('no pairing for %s', (_, patch, grams) => {
  expect(pairingFor({ ...pasta, ...patch }, grams, 'omnivore', PARTNERS)).toBeNull();
});

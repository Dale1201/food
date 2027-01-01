import { expect, test } from 'vitest';
import { gradeFor, healthScore, type ScoredFood } from './score';

const score = (per100: ScoredFood['per100'], rest: Partial<ScoredFood> = {}) =>
  healthScore({ name: '', category: null, per100, group: null, proteinType: null, fortified: false, ...rest })!;

test('null for near-zero energy', () => {
  expect(score({ energy_kj: 10, sodium: 5 })).toBeNull();
  expect(score({ sodium: 5 })).toBeNull();
});

test('nutritious food beats salty sugary food', () => {
  const spinach = score({ energy_kj: 82, protein: 2.5, fibre: 2.6, vit_a: 400, vit_c: 25, calcium: 90, iron: 3.2, magnesium: 70, sodium: 60 }, { group: 'vegetable' });
  const lolly = score({ energy_kj: 1600, sugars: 70, added_sugars: 70, sodium: 200, sat_fat: 5 });
  expect(gradeFor(spinach)).toBe('A');
  expect(gradeFor(lolly)).toBe('E');
});

test('one huge vitamin cannot carry a food', () => {
  expect(score({ energy_kj: 418.4, vit_c: 10000 })).toBeCloseTo(score({ energy_kj: 418.4, vit_c: 100 }));
});

test('a food is scored on what people eat of it, not on its energy', () => {
  const food = { energy_kj: 800, vit_c: 8 };
  expect(score(food, { group: 'oil' })).toBeLessThan(score(food, { group: 'seafood' }));
  const herb = { energy_kj: 226, fibre: 7, vit_a: 1000, calcium: 210, iron: 3.6, folate: 114 };
  expect(gradeFor(score(herb, { group: 'vegetable' }))).toBe('A');
  expect(gradeFor(score(herb, { group: 'seasoning' }))).toBe('C');
});

test('fish high in mercury and liver stop just short of an A', () => {
  const food = { energy_kj: 500, protein: 25, vit_b12: 3, calcium: 300, iodine: 60, lc_omega3: 400 };
  const fish = { group: 'seafood', proteinType: 'complete' } as const;
  expect(gradeFor(score(food, { ...fish, name: 'Salmon' }))).toBe('A');
  expect(gradeFor(score(food, { ...fish, name: 'Shark, fillet' }))).toBe('B');
  expect(gradeFor(score({ ...food, retinol: 9000 }, fish))).toBe('B');
});

test('saturated fat costs less in dairy, and unsaturated fat helps', () => {
  const fat = { energy_kj: 1600, fat: 30, sat_fat: 20 };
  const bonus = score({ energy_kj: 1600 }, { group: 'dairy' }) - score({ energy_kj: 1600 });
  expect(score(fat, { group: 'dairy' }) - score(fat)).toBeGreaterThan(bonus);
  expect(score({ energy_kj: 3700, fat: 100, sat_fat: 14 })).toBeGreaterThan(score({ energy_kj: 3700, fat: 100, sat_fat: 50 }));
});

test('sugar counts when it is added or juiced, not when it is in whole fruit', () => {
  const food = { energy_kj: 220, sugars: 12 };
  expect(score(food, { group: 'fruit' })).toBeGreaterThan(score({ ...food, added_sugars: 12 }, { group: 'fruit' }));
  expect(score({ ...food, added_sugars: 0 }, { group: 'juice' })).toBeCloseTo(score(food, { group: 'juice' }));
});

test('grades have fixed cutoffs; null score has no grade', () => {
  expect([100, 79.5, 79.4, 60, 40, 20, 19.4, 0].map(gradeFor)).toEqual(['A', 'A', 'B', 'B', 'C', 'D', 'E', 'E']);
  expect(gradeFor(null)).toBeNull();
});

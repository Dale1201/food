import { expect, test } from 'vitest';
import { gradeCutoffs, gradeFor, nrf93 } from './score';

test('null for near-zero energy', () => {
  expect(nrf93({ energy_kj: 10, sodium: 5 })).toBeNull();
  expect(nrf93({ sodium: 5 })).toBeNull();
});

test('nutrient-dense food beats salty sugary food', () => {
  const spinach = nrf93({ energy_kj: 82, protein: 2.5, fibre: 2.6, vit_a: 400, vit_c: 25, vit_e: 2, calcium: 90, iron: 3.2, magnesium: 70, potassium: 500, sodium: 60 });
  const lolly = nrf93({ energy_kj: 1600, sugars: 70, added_sugars: 70, sodium: 200, sat_fat: 5 });
  expect(spinach!).toBeGreaterThan(100);
  expect(lolly!).toBeLessThan(0);
});

test('positive contributions are capped at 100% each', () => {
  const huge = nrf93({ energy_kj: 418.4, vit_c: 10000 })!;
  expect(huge).toBeCloseTo(100, 0);
});

test('grades split into quintiles; null score has no grade', () => {
  const cutoffs = gradeCutoffs([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(gradeFor(10, cutoffs)).toBe('A');
  expect(gradeFor(1, cutoffs)).toBe('E');
  expect(gradeFor(5.5, cutoffs)).toBe('C');
  expect(gradeFor(null, cutoffs)).toBeNull();
});

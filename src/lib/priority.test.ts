import { expect, test } from 'vitest';
import { orderMicros } from './priority';
import { DEFAULT_PROFILE, type Profile } from './profile';
import { MICRO_KEYS, type NutrientKey } from './nutrients';

const p = (o: Partial<Profile>): Profile => ({ ...DEFAULT_PROFILE, ...o });
const rank = (o: Partial<Profile>, k: NutrientKey) => orderMicros(p(o)).indexOf(k);

test('returns every micro exactly once', () => {
  const order = orderMicros(DEFAULT_PROFILE);
  expect([...order].sort()).toEqual([...MICRO_KEYS].sort());
});

test('iron is first for a 30 year old woman', () => {
  expect(orderMicros(p({ sex: 'female', age: 30 }))[0]).toBe('iron');
});

test('B12 is first for vegans', () => {
  expect(orderMicros(p({ diet: 'vegan' }))[0]).toBe('vit_b12');
  expect(orderMicros(p({ diet: 'vegan', sex: 'female', age: 30 }))[0]).toBe('vit_b12');
});

test('pregnancy puts folate and iodine in the top 3', () => {
  const top = orderMicros(p({ sex: 'female', lifeStage: 'pregnant' })).slice(0, 3);
  expect(top).toEqual(expect.arrayContaining(['folate', 'iodine']));
});

test('trace minerals sit at the bottom for a default adult', () => {
  expect(rank({}, 'molybdenum')).toBeGreaterThan(rank({}, 'calcium'));
  expect(rank({}, 'chromium')).toBeGreaterThan(MICRO_KEYS.length - 5);
});

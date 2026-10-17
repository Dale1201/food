import { expect, test } from 'vitest';
import { referenceTarget, targetsFor } from './nrv';
import { MICRO_KEYS } from './nutrients';
import { DEFAULT_PROFILE, type Profile } from './profile';

const p = (o: Partial<Profile>): Profile => ({ ...DEFAULT_PROFILE, ...o });

test('iron: women 19-50 need 18 mg, men 8 mg, pregnancy 27 mg', () => {
  expect(targetsFor(p({ sex: 'female', age: 30 })).iron?.amount).toBe(18);
  expect(targetsFor(p({ sex: 'male', age: 30 })).iron?.amount).toBe(8);
  expect(targetsFor(p({ sex: 'female', age: 30, lifeStage: 'pregnant' })).iron?.amount).toBe(27);
  expect(targetsFor(p({ sex: 'female', age: 55 })).iron?.amount).toBe(8);
});

test('age bands: calcium 1300 for teens and women 51+, vit D rises with age', () => {
  expect(targetsFor(p({ age: 16 })).calcium?.amount).toBe(1300);
  expect(targetsFor(p({ sex: 'female', age: 52 })).calcium?.amount).toBe(1300);
  expect(targetsFor(p({ sex: 'male', age: 52 })).calcium?.amount).toBe(1000);
  expect(targetsFor(p({ age: 40 })).vit_d?.amount).toBe(5);
  expect(targetsFor(p({ age: 60 })).vit_d?.amount).toBe(10);
  expect(targetsFor(p({ age: 75 })).vit_d?.amount).toBe(15);
});

test('upper limits and label limits', () => {
  const t = targetsFor(p({ age: 30 }));
  expect(t.vit_a?.ul).toBe(3000);
  expect(t.zinc?.ul).toBe(40);
  expect(targetsFor(p({ age: 16 })).zinc?.ul).toBe(35);
  expect(t.sodium).toEqual({ amount: 2000, kind: 'limit' });
  expect(t.sat_fat).toEqual({ amount: 24, kind: 'limit' });
  expect(t.energy_kj).toEqual({ amount: 8700, kind: 'limit' });
});

test('every micro has a target', () => {
  const t = targetsFor(DEFAULT_PROFILE);
  for (const k of MICRO_KEYS) expect(t[k]?.amount, k).toBeGreaterThan(0);
});

test('teen pregnancy and lactation use the 14-18 values', () => {
  const teen = targetsFor(p({ sex: 'female', age: 16, lifeStage: 'pregnant' }));
  expect(teen.calcium?.amount).toBe(1300);
  expect(teen.protein?.amount).toBe(58);
  expect(teen.zinc?.ul).toBe(35);
  expect(targetsFor(p({ sex: 'female', age: 40, lifeStage: 'pregnant' })).magnesium?.amount).toBe(360);
  expect(targetsFor(p({ sex: 'female', age: 25, lifeStage: 'breastfeeding' })).vit_e?.amount).toBe(11);
});

test('chromium for girls 14-18 is 25', () => {
  expect(targetsFor(p({ sex: 'female', age: 15 })).chromium?.amount).toBe(25);
});

test('referenceTarget averages male and female 40 year old targets', () => {
  expect(referenceTarget('iron')).toBe(13);
  expect(referenceTarget('calcium')).toBe(1000);
  expect(referenceTarget('sodium')).toBe(2000);
});

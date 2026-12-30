import { expect, test } from 'vitest';
import { needFor, needOptions, uncheckedLimits, type Need } from './need';
import type { NutrientKey } from './nutrients';
import { DEFAULT_PROFILE, type Profile } from './profile';

const food = (per100: Partial<Record<NutrientKey, number>>, extra: { name?: string; category?: string; density?: number; portion?: [string, number] } = {}) => ({
  name: extra.name ?? 'Test food',
  category: extra.category ?? null,
  density: extra.density ?? null,
  portions: extra.portion ? [{ label: extra.portion[0], grams: extra.portion[1], isDefault: true }] : [],
  nutrients: Object.entries(per100).map(([key, v]) => ({ key: key as NutrientKey, per100: v, quality: 'measured' as const })),
});
const woman: Profile = { ...DEFAULT_PROFILE, sex: 'female' };
const pregnant: Profile = { ...woman, lifeStage: 'pregnant' };

test('a realistic amount reaches the target for the profile, rounded up', () => {
  const spinach = food({ iron: 3.5, energy_kj: 100 });
  expect(needFor(spinach, 'iron', woman)).toEqual({ kind: 'realistic', key: 'iron', target: 18, grams: 515, energy: { kj: 515, fraction: 515 / 8700 } });
  expect(needFor(spinach, 'iron', DEFAULT_PROFILE)).toMatchObject({ kind: 'realistic', target: 8, grams: 230 });
});

test('there is no amount for a limit, an absent value or a zero', () => {
  const f = food({ sodium: 500, iron: 0 });
  for (const key of ['sodium', 'iron', 'zinc'] as const) expect(needFor(f, key, DEFAULT_PROFILE)).toBeNull();
});

test('missing energy is not zero energy', () => {
  expect(needFor(food({ iron: 8 }), 'iron', DEFAULT_PROFILE)).toMatchObject({ kind: 'realistic', energy: null });
});

test('passing an upper limit gives the most that stays within it', () => {
  // 180 g for the iron; 3,000 µg of retinol is reached at 15.8 g.
  expect(needFor(food({ iron: 10, vit_a: 19000, retinol: 19000 }), 'iron', woman)).toMatchObject({
    kind: 'over_limit',
    grams: 180,
    limits: [{ key: 'retinol', kind: 'upper', amount: 34200, max: 3000 }],
    within: { grams: 15, fraction: 1.5 / 18 },
  });
});

test('vitamin A from plants has no upper limit', () => {
  expect(needFor(food({ iron: 10, vit_a: 19000, retinol: 0 }), 'iron', woman)?.kind).toBe('realistic');
});

test('sodium, saturated fat and sugars count against their daily limits, the first one passed leading', () => {
  const n = needFor(food({ calcium: 500, sodium: 1100, sat_fat: 20 }), 'calcium', DEFAULT_PROFILE);
  expect(n).toMatchObject({ kind: 'over_limit', grams: 200, limits: [{ key: 'sat_fat', kind: 'daily' }, { key: 'sodium', kind: 'daily' }], within: { grams: 120 } });
});

test('alcohol is held to the weekly guideline, or to none in pregnancy and under 18, and no amount is suggested', () => {
  const beer = food({ folate: 100, alcohol: 4 }, { category: 'Beers, >3.5% alcohol', portion: ['1 can', 375] });
  expect(needFor(beer, 'folate', DEFAULT_PROFILE)).toMatchObject({ kind: 'over_limit', limits: [{ key: 'alcohol', amount: 16 }], within: null });
  const strong = food({ folate: 400, alcohol: 4 }, { category: 'Beers, >3.5% alcohol' });
  expect(needFor(strong, 'folate', DEFAULT_PROFILE)?.kind).toBe('realistic');
  for (const p of [pregnant, { ...DEFAULT_PROFILE, age: 17 }]) expect(needFor(strong, 'folate', p)).toMatchObject({ kind: 'over_limit', limits: [{ kind: 'alcohol', max: 0 }], within: null });
  const weak = food({ folate: 10, alcohol: 4 }, { category: 'Beers, >3.5% alcohol', portion: ['1 can', 375] });
  expect(needFor(weak, 'folate', DEFAULT_PROFILE)).toMatchObject({ kind: 'too_much', limits: [{ key: 'alcohol' }], serving: null });
});

test('a trace of alcohol is ignored', () => {
  expect(needFor(food({ folate: 100, alcohol: 0.4 }), 'folate', pregnant)?.kind).toBe('realistic');
});

test('caffeine has a lower limit in pregnancy', () => {
  const coffee = food({ manganese: 1, caffeine: 50 }, { category: 'Coffee beverage, prepared with water', density: 1 });
  expect(needFor(coffee, 'manganese', DEFAULT_PROFILE)?.kind).toBe('realistic');
  expect(needFor(coffee, 'manganese', pregnant)).toMatchObject({ kind: 'over_limit', limits: [{ key: 'caffeine', amount: 250, max: 200 }] });
});

const kindOf = (n: Need | null) => (n?.kind === 'too_much' ? `too_much: ${n.reason}` : n?.kind);

test('no one eats over 1 kg of a food, 2 kg of a drink, 100 g of fat or 20 g of a dried herb in a day', () => {
  const at = (iron: number, category: string, name?: string) => kindOf(needFor(food({ iron }, { category, name }), 'iron', DEFAULT_PROFILE));
  expect([at(0.8, 'Carrots'), at(0.79, 'Carrots')]).toEqual(['realistic', 'too_much: amount']);
  expect([at(0.4, 'Fruit juices'), at(0.39, 'Fruit juices')]).toEqual(['realistic', 'too_much: amount']);
  expect([at(8, 'Butter'), at(7.9, 'Butter')]).toEqual(['realistic', 'too_much: amount']);
  expect([at(40, 'Herbs (dried) and spices'), at(39, 'Herbs (dried) and spices')]).toEqual(['realistic', 'too_much: amount']);
  expect(at(10, 'Spices and Herbs', 'Basil, fresh')).toBe('realistic');
  expect([at(0.6, 'Fortified dry beverage flavourings'), at(0.6, 'Water ice confection, gelato, sorbet')]).toEqual(['too_much: amount', 'too_much: amount']);
});

test('light, bulky food is held to eight cups', () => {
  expect(kindOf(needFor(food({ iron: 2 }, { density: 0.2 }), 'iron', DEFAULT_PROFILE))).toBe('realistic');
  expect(kindOf(needFor(food({ iron: 2 }, { density: 0.19 }), 'iron', DEFAULT_PROFILE))).toBe('too_much: amount');
});

test('over half a day of energy from one food is too much', () => {
  expect(kindOf(needFor(food({ protein: 32, energy_kj: 2175 }), 'protein', DEFAULT_PROFILE))).toBe('realistic');
  expect(kindOf(needFor(food({ protein: 32, energy_kj: 2180 }), 'protein', DEFAULT_PROFILE))).toBe('too_much: energy');
});

test('too much gives what the usual serving has, unless that passes a limit itself', () => {
  const rice = food({ iron: 0.1 }, { portion: ['1 cup', 190] });
  expect(needFor(rice, 'iron', DEFAULT_PROFILE)).toMatchObject({ kind: 'too_much', grams: 8000, limits: [], serving: { label: '1 cup', grams: 190, fraction: 0.19 / 8 } });
  const salty = food({ iron: 0.1, sodium: 2500 }, { portion: ['1 cup', 190] });
  expect(needFor(salty, 'iron', DEFAULT_PROFILE)).toMatchObject({ kind: 'too_much', limits: [{ key: 'sodium' }], serving: { label: '80 g', grams: 80 } });
});

test('options leave out limits, zeros and absent values, and lead with the fewest grams', () => {
  const f = food({ iron: 1, vit_c: 45, sodium: 900, sugars: 50, zinc: 0, protein: 6.4 });
  expect(needOptions(f, DEFAULT_PROFILE).map((o) => o.key)).toEqual(['vit_c', 'iron', 'protein']);
});

test('an upper limit with no data is reported, vitamin A by its retinol', () => {
  const all = food({ vit_a: 100, vit_b6: 0, vit_d: 0, vit_e: 0, calcium: 0, iron: 0, phosphorus: 0, zinc: 0, selenium: 0, copper: 0, molybdenum: 0 });
  expect(uncheckedLimits(all, DEFAULT_PROFILE)).toEqual(['vit_a', 'iodine']);
});

test('an unrealistic amount names every limit it passes, and the serving stays the same', () => {
  // 4,000 g for the iron. Sat fat passes at 480 g and sodium at 2,000 g, both under the amount but only one under 1 kg.
  const n = needFor(food({ iron: 0.2, sat_fat: 5, sodium: 100 }), 'iron', DEFAULT_PROFILE);
  expect(n).toMatchObject({ kind: 'too_much', grams: 4000, limits: [{ key: 'sat_fat' }, { key: 'sodium' }], serving: { grams: 100 } });
});

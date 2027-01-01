import { expect, test } from 'vitest';
import type { GapFoodKind } from './gap-foods';
import { findGaps, fitsDay, suggestFoods, type Amounts, type Candidate, type DayContext } from './gaps';
import type { Goals } from './goals';
import { targetsFor } from './nrv';
import { DEFAULT_PROFILE, type Profile } from './profile';
import { kj } from './serving';
import { totalsFor, type TotalsEntry } from './totals';
import type { NutrientKey } from './nutrients';

const entry = (amounts: Amounts, quality: 'measured' | 'estimated' = 'measured'): TotalsEntry => ({
  grams: 100,
  nutrients: (Object.entries(amounts) as [NutrientKey, number][]).map(([key, per100]) => ({ key, per100, quality })),
});
const gapsOf = (entries: TotalsEntry[], profile: Partial<Profile> = {}, goals: Goals = {}) =>
  findGaps(totalsFor(entries), entries.length, { ...DEFAULT_PROFILE, ...profile }, goals);
const dayOf = (eaten: Amounts, goals: Goals = {}): DayContext => ({
  eaten,
  goals,
  targets: targetsFor(DEFAULT_PROFILE),
  gaps: gapsOf([entry(eaten)], {}, goals).gaps,
});
const food = (id: string, kind: GapFoodKind, amounts: Amounts): Candidate => ({ id, plainName: id, kind, portion: { label: '1 serve', grams: 100 }, amounts });
const idsOf = (day: DayContext, foods: Candidate[], eaten: string[] = [], shown: string[] = [], count?: number) =>
  suggestFoods(day, foods, new Set(eaten), shown, count).map((s) => s.food.id);

test('a nutrient below its target is a gap, one at its target is not', () => {
  const { gaps } = gapsOf([entry({ iron: 2, vit_c: 45, zinc: 13.95 })]);
  expect(gaps.map((g) => [g.key, g.fraction])).toEqual([['iron', 0.25]]);
});

test('no data is unknown, not a gap', () => {
  const { gaps, unknown } = gapsOf([entry({ iron: 0 })]);
  expect(gaps).toMatchObject([{ key: 'iron', fraction: 0 }]);
  expect(unknown).toContain('vit_k');
  expect(unknown).not.toContain('iron');
});

test('a gap is partial and counts for less when some foods have no data', () => {
  const { gaps } = gapsOf([entry({ iron: 2, zinc: 3.5 }, 'estimated'), entry({ zinc: 0 }), entry({ zinc: 0 })]);
  expect(gaps.find((g) => g.key === 'iron')).toMatchObject({ partial: true, quality: 'estimated' });
  expect(gaps.find((g) => g.key === 'zinc')!.partial).toBe(false);
  expect(gaps[0].key).toBe('zinc');
});

test('targets follow the profile, and a protein goal replaces the protein target', () => {
  expect(gapsOf([entry({ iron: 9 })]).gaps).toEqual([]);
  expect(gapsOf([entry({ iron: 9 })], { sex: 'female' }).gaps[0].fraction).toBe(0.5);
  expect(gapsOf([entry({ protein: 64 })]).gaps).toEqual([]);
  expect(gapsOf([entry({ protein: 64 })], {}, { protein: 128 }).gaps[0].fraction).toBe(0.5);
});

test('limits such as sodium are never gaps', () => {
  expect(gapsOf([entry({ sodium: 0, sat_fat: 0, sugars: 0, fat: 0, carbs: 0, energy_kj: 0 })]).gaps).toEqual([]);
});

test('a suggestion says how far each gap would move, most useful first', () => {
  const day = dayOf({ iron: 2, zinc: 7 });
  const [s] = suggestFoods(day, [food('lentils', 'legumes', { iron: 4, zinc: 1.4, energy_kj: 400 })], new Set());
  expect(s.fills).toMatchObject([
    { key: 'iron', from: 0.25, to: 0.75, partial: false },
    { key: 'zinc', from: 0.5, to: 0.6 },
  ]);
});

test('more than the gap needs earns nothing extra', () => {
  const day = dayOf({ iron: 4, zinc: 0 });
  const foods = [food('lots of iron', 'red_meat', { iron: 30 }), food('zinc', 'nuts', { zinc: 12 })];
  expect(idsOf(day, foods)).toEqual(['zinc', 'lots of iron']);
});

test('of two foods that fill the same gap, the lighter one wins', () => {
  const foods = [food('heavy', 'nuts', { iron: 4, energy_kj: 900 }), food('light', 'greens', { iron: 4, energy_kj: 100 })];
  expect(idsOf(dayOf({ iron: 0 }), foods)[0]).toBe('light');
});

test('one food of each kind, and no kind that was already eaten', () => {
  const foods = [
    food('spinach', 'greens', { iron: 4 }),
    food('kale', 'greens', { iron: 3.9 }),
    food('almonds', 'nuts', { iron: 3 }),
    food('cashews', 'nuts', { iron: 3 }),
  ];
  expect(idsOf(dayOf({ iron: 0 }), foods)).toEqual(['spinach', 'almonds']);
  expect(idsOf(dayOf({ iron: 0 }), foods, ['kale'])).toEqual(['almonds']);
});

test('after one pick, a food for another gap comes before more of the same', () => {
  const foods = [food('a', 'greens', { calcium: 1000 }), food('b', 'nuts', { calcium: 900 }), food('c', 'mushroom', { magnesium: 270 })];
  expect(idsOf(dayOf({ calcium: 0, magnesium: 0 }), foods)).toEqual(['a', 'c', 'b']);
});

test('the serve must fit what is left of the energy, carb and fat goals', () => {
  const eaten = { iron: 0, energy_kj: kj(1800), carbs: 100, fat: 50 };
  const goals = { energy_kj: kj(2000), carbs: 120, fat: 60 };
  const fits = (serve: Amounts) => fitsDay(dayOf(eaten, goals), serve);
  expect(fits({ energy_kj: kj(199), carbs: 20, fat: 10 })).toBe(true);
  expect(fits({ energy_kj: kj(201) })).toBe(false);
  expect(fits({ carbs: 21 })).toBe(false);
  expect(fits({ fat: 11 })).toBe(false);
});

test('over the energy goal, only a light serve fits', () => {
  const day = dayOf({ iron: 0, energy_kj: kj(2500) }, { energy_kj: kj(2000) });
  const foods = [food('lentils', 'legumes', { iron: 4, energy_kj: kj(95) }), food('spinach', 'greens', { iron: 3, energy_kj: kj(14) })];
  expect(idsOf(day, foods)).toEqual(['spinach']);
});

test('never past an upper limit, with vitamin A judged on retinol', () => {
  const day = dayOf({ vit_a: 0, retinol: 0, selenium: 300 });
  expect(fitsDay(day, { vit_a: 9000, retinol: 0 })).toBe(true);
  expect(fitsDay(day, { vit_a: 9000, retinol: 9000 })).toBe(false);
  expect(fitsDay(day, { selenium: 101 })).toBe(false);
  expect(fitsDay(day, { selenium: 99 })).toBe(true);
  expect(fitsDay(dayOf({ zinc: 45 }), { zinc: 0.1 })).toBe(true);
  expect(fitsDay(dayOf({ zinc: 45 }), { zinc: 2 })).toBe(false);
});

test.each([
  ['sodium', 2000],
  ['sat_fat', 24],
  ['sugars', 90],
] as const)('a day over its %s limit takes only a small amount more', (key, limit) => {
  expect(fitsDay(dayOf({ [key]: limit * 0.5 }), { [key]: limit * 0.4 })).toBe(true);
  expect(fitsDay(dayOf({ [key]: limit * 1.1 }), { [key]: limit * 0.2 })).toBe(false);
  expect(fitsDay(dayOf({ [key]: limit * 0.9 }), { [key]: limit * 0.2 })).toBe(false);
  expect(fitsDay(dayOf({ [key]: limit * 1.1 }), { [key]: limit * 0.05 })).toBe(true);
});

test('adding a food fills its row and leaves the others in place', () => {
  const foods = [
    food('a', 'greens', { iron: 4 }),
    food('b', 'nuts', { zinc: 5 }),
    food('c', 'legumes', { magnesium: 100 }),
    food('d', 'egg', { calcium: 200 }),
  ];
  const before = idsOf(dayOf({ iron: 0, zinc: 0, magnesium: 0, calcium: 0 }), foods, [], [], 3);
  expect(before).toEqual(['a', 'b', 'c']);
  const after = idsOf(dayOf({ iron: 0, zinc: 5, magnesium: 0, calcium: 0 }), foods, ['b'], before, 3);
  expect(after).toEqual(['a', 'd', 'c']);
});

test('a shown food that is no longer worth it goes', () => {
  const foods = [food('a', 'greens', { iron: 4 }), food('b', 'nuts', { zinc: 7 })];
  expect(idsOf(dayOf({ iron: 8, zinc: 0 }), foods, [], ['a'])).toEqual(['b']);
});

test('nothing to suggest without gaps, candidates or a useful amount', () => {
  expect(idsOf(dayOf({ iron: 8 }), [food('a', 'greens', { iron: 4 })])).toEqual([]);
  expect(idsOf(dayOf({ iron: 0 }), [])).toEqual([]);
  expect(idsOf(dayOf({ iron: 0 }), [food('a', 'greens', { iron: 0.1 }), food('b', 'nuts', { energy_kj: 100 })])).toEqual([]);
});

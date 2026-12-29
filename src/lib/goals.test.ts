import { expect, test } from 'vitest';
import { estimateNotOffered, goalProgress, maintenanceKcal, parseBody, parseGoalInput, parseGoals } from './goals';
import { DEFAULT_PROFILE } from './profile';
import type { NutrientValue } from './types';

const nv = (key: string, per100: number, quality: NutrientValue['quality'] = 'measured') => ({ key, per100, quality }) as NutrientValue;
const entry = (...nutrients: NutrientValue[]) => ({ grams: 100, nutrients });

test('parseGoals keeps valid goals and drops everything else', () => {
  expect(parseGoals({ energy_kj: 8368, protein: 120, fat: 70.5 })).toEqual({ energy_kj: 8368, protein: 120, fat: 70.5 });
  expect(parseGoals({ energy_kj: 0, protein: -5, carbs: '200', fat: NaN, iron: 18 })).toEqual({});
  expect(parseGoals({ energy_kj: 1e9, protein: Infinity, carbs: null, fat: 1001 })).toEqual({});
  for (const raw of [undefined, null, 'x', 5, []]) expect(parseGoals(raw)).toEqual({});
});

test.each([
  ['energy_kj', '2000', 8368],
  ['protein', ' 120 ', 120],
  ['fat', '70.4', 70],
  ['protein', '99999', 1000],
  ['protein', '0', null],
  ['protein', '', null],
  ['carbs', '-20', null],
  ['carbs', 'abc', null],
] as const)('parseGoalInput(%s, %j)', (key, s, want) => {
  expect(parseGoalInput(key, s)).toBe(want);
});

test('every accepted input is a goal that survives storage', () => {
  for (const key of ['energy_kj', 'protein', 'carbs', 'fat'] as const) {
    for (const s of ['1', '2001', '99999']) {
      const v = parseGoalInput(key, s)!;
      expect(parseGoals({ [key]: v })).toEqual({ [key]: v });
    }
  }
});

test('an empty day has the whole goal left, and unset goals are absent', () => {
  expect(goalProgress({ energy_kj: 8368 }, [])).toEqual([
    { kind: 'left', key: 'energy_kj', goal: 2000, eaten: 0, amount: 2000, partial: false, fraction: 0, quality: 'measured' },
  ]);
  expect(goalProgress({}, [entry(nv('protein', 10))])).toEqual([]);
});

test('energy progress is in kcal', () => {
  const [p] = goalProgress({ energy_kj: 8368 }, [entry(nv('energy_kj', 2092))]);
  expect(p).toMatchObject({ kind: 'left', goal: 2000, eaten: 500, amount: 1500, fraction: 0.25 });
});

test('over the goal', () => {
  const [p] = goalProgress({ fat: 50 }, [entry(nv('fat', 60, 'estimated'))]);
  expect(p).toMatchObject({ kind: 'over', amount: 10, partial: false, quality: 'estimated' });
});

test('a difference that rounds to nothing is 0 left, not over', () => {
  expect(goalProgress({ protein: 50 }, [entry(nv('protein', 50.3))])[0]).toMatchObject({ kind: 'left', amount: 0 });
});

test('the eaten and left amounts add up to the goal', () => {
  expect(goalProgress({ protein: 70 }, [entry(nv('protein', 3.4))])[0]).toMatchObject({ eaten: 3, amount: 67 });
});

test('missing parts make the amount a bound', () => {
  const entries = [entry(nv('protein', 30), nv('fat', 80)), entry()];
  expect(goalProgress({ protein: 100, fat: 70 }, entries)).toMatchObject([
    { key: 'protein', kind: 'left', eaten: 30, amount: 70, partial: true },
    { key: 'fat', kind: 'over', eaten: 80, amount: 10, partial: true },
  ]);
});

test('items without any data for a goal are not 0 eaten', () => {
  expect(goalProgress({ carbs: 200 }, [entry(nv('protein', 30))])).toEqual([{ kind: 'no_data', key: 'carbs', goal: 200 }]);
});

test('maintenance energy follows Mifflin-St Jeor times the activity factor', () => {
  const body = { heightCm: 180, weightKg: 80, activity: 'moderate' } as const;
  // Resting: 800 + 1125 - 150 + 5 = 1780, or 1614 for a woman.
  expect(maintenanceKcal({ ...DEFAULT_PROFILE, age: 30, sex: 'male' }, body)).toBe(2760);
  expect(maintenanceKcal({ ...DEFAULT_PROFILE, age: 30, sex: 'female' }, body)).toBe(2500);
  expect(maintenanceKcal({ ...DEFAULT_PROFILE, age: 30, sex: 'male' }, { ...body, activity: 'sedentary' })).toBe(2140);
});

test('parseBody needs a plausible height, weight and activity', () => {
  expect(parseBody({ height: '172.5', weight: '70', activity: 'light' })).toEqual({ heightCm: 172.5, weightKg: 70, activity: 'light' });
  expect(parseBody({ height: '1.72', weight: '70', activity: 'light' })).toBeNull();
  expect(parseBody({ height: '172', weight: '', activity: 'light' })).toBeNull();
  expect(parseBody({ height: '172', weight: '70', activity: '' })).toBeNull();
});

test('no estimate under 18, in pregnancy or while breastfeeding', () => {
  expect(estimateNotOffered({ ...DEFAULT_PROFILE, age: 17 })).toBe('under_18');
  expect(estimateNotOffered({ ...DEFAULT_PROFILE, age: 18 })).toBeNull();
  expect(estimateNotOffered({ ...DEFAULT_PROFILE, sex: 'female', lifeStage: 'pregnant' })).toBe('pregnant');
  expect(estimateNotOffered({ ...DEFAULT_PROFILE, sex: 'female', lifeStage: 'breastfeeding' })).toBe('breastfeeding');
});

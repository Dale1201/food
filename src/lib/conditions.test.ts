import { expect, test } from 'vitest';
import {
  conditionBasis,
  defaultCondition,
  describeCondition,
  formatConditions,
  MAX_CONDITIONS,
  parseConditionAmount,
  parseConditions,
  suggestCondition,
  withNutrient,
  withOp,
  type Condition,
} from './conditions';
import { NUTRIENTS } from './nutrients';

test('conditions survive a trip through the URL', () => {
  const list: Condition[] = [
    { key: 'protein', op: 'min', amount: 5 },
    { key: 'sat_fat', op: 'max', amount: 0.25 },
    { key: 'alcohol', op: 'max', amount: 0 },
  ];
  const params = new URLSearchParams({ c: formatConditions(list) });
  expect(params.toString()).toBe('c=protein-min-5+sat_fat-max-0.25+alcohol-max-0');
  expect(parseConditions(new URLSearchParams(params.toString()).get('c'))).toEqual(list);
});

test.each([null, '', ' ', 'protein', 'protein-min', 'protein-min-', 'protein-min-abc', 'protein-min-0', 'protein-min--5', 'protein-min-1e3', 'protein-min-999999999', 'protein-over-5', 'gold-min-5', 'constructor-min-5', 'protein-min-5-6'])(
  'ignores %j',
  (raw) => {
    expect(parseConditions(raw)).toEqual([]);
  },
);

test('keeps the good parts of a broken link, without repeats, up to the limit', () => {
  expect(parseConditions('protein-min-5 junk protein-min-9 protein-max-20')).toEqual([
    { key: 'protein', op: 'min', amount: 5 },
    { key: 'protein', op: 'max', amount: 20 },
  ]);
  const many = parseConditions('bad iron-min-1 zinc-min-1 fibre-min-1 calcium-min-1 protein-min-1');
  expect(many.map((c) => c.key)).toEqual(['iron', 'zinc', 'fibre', 'calcium']);
  expect(many).toHaveLength(MAX_CONDITIONS);
});

test('typed energy is in kcal and stored in kJ', () => {
  const amount = parseConditionAmount({ key: 'energy_kj', op: 'max' }, ' 200 ')!;
  expect(amount).toBeCloseTo(836.8);
  expect(describeCondition({ key: 'energy_kj', op: 'max', amount })).toBe('at most 200 kcal energy');
});

test.each([
  ['5', 5],
  ['.5', 0.5],
  ['5.', 5],
  ['', null],
  ['0', null],
  ['-5', null],
  ['1,5', null],
  ['0.0001', null],
])('typing %j as a minimum gives %j', (input, amount) => {
  expect(parseConditionAmount({ key: 'protein', op: 'min' }, input)).toBe(amount);
});

test('zero is allowed as a maximum', () => {
  expect(parseConditionAmount({ key: 'alcohol', op: 'max' }, '0')).toBe(0);
});

test('nutrients people limit start as a maximum, the rest as a minimum, at 10% of the reference', () => {
  expect(defaultCondition('protein')).toEqual({ key: 'protein', op: 'min', amount: 5.5 });
  expect(defaultCondition('sodium')).toEqual({ key: 'sodium', op: 'max', amount: 200 });
  expect(describeCondition(defaultCondition('energy_kj'))).toBe('at most 210 kcal energy');
  for (const key of ['sat_fat', 'trans_fat', 'sugars', 'added_sugars', 'cholesterol', 'caffeine', 'alcohol'] as const) expect(defaultCondition(key).op, key).toBe('max');
  for (const key of ['fibre', 'iron', 'vit_d', 'lc_omega3', 'water'] as const) expect(defaultCondition(key).op, key).toBe('min');
});

test('every nutrient has a default that a link can hold', () => {
  for (const { key } of NUTRIENTS) {
    const c = defaultCondition(key);
    expect(c.amount, key).toBeGreaterThan(0);
    expect(parseConditions(formatConditions([c])), key).toEqual([c]);
  }
});

test('suggests a nutrient that is not in use, until the list is full', () => {
  expect(suggestCondition([], 'iron')?.key).toBe('protein');
  expect(suggestCondition([], 'protein')?.key).toBe('sodium');
  const list: Condition[] = [];
  for (let next = suggestCondition(list, 'sodium'); next; next = suggestCondition(list, 'sodium')) list.push(next);
  expect(new Set(list.map((c) => c.key)).size).toBe(MAX_CONDITIONS);
  expect(list.map((c) => c.key)).not.toContain('sodium');
});

test('choosing a nutrient that already has its usual direction takes the other one', () => {
  expect(withNutrient([{ key: 'protein', op: 'min', amount: 5 }], 'protein').op).toBe('max');
  expect(withNutrient([], 'protein').op).toBe('min');
});

test('a maximum of zero gets a usable amount when it becomes a minimum', () => {
  expect(withOp({ key: 'alcohol', op: 'max', amount: 0 }, 'min')).toEqual({ key: 'alcohol', op: 'min', amount: 0.5 });
  expect(withOp({ key: 'sodium', op: 'max', amount: 120 }, 'min').amount).toBe(120);
});

test('energy is compared per 100 g when the list is per 100 kcal', () => {
  expect(conditionBasis('energy_kj', '100kcal')).toBe('100g');
  expect(conditionBasis('energy_kj', 'serve')).toBe('serve');
  expect(conditionBasis('protein', '100kcal')).toBe('100kcal');
});

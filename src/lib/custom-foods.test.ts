import { describe, expect, test } from 'vitest';
import {
  draftOf,
  emptyDraft,
  labelWarnings,
  mergeResults,
  otherColumn,
  parseAmount,
  parseCustomFoods,
  parseDraft,
  searchCustomFoods,
  toFoodDetail,
  upsertCustomFood,
  type CustomFood,
  type LabelDraft,
  type PacketLabel,
} from './custom-foods';
import { totalsFor } from './totals';

const bar: CustomFood = {
  id: 'custom-1',
  name: 'Apricot muesli bar',
  basis: '100',
  serving: { amount: 35, unit: 'g' },
  energy: { amount: 1700, unit: 'kJ' },
  nutrients: { protein: 7.5, fat: 14, sat_fat: 4, carbs: 60, sugars: 0, sodium: 40 },
};
const per100 = (food: CustomFood, key: string) => toFoodDetail(food).nutrients.find((n) => n.key === key)?.per100;
const typed = (patch: Partial<LabelDraft>): LabelDraft => ({ ...emptyDraft('Bar'), serving: '35', energy: '1700', ...patch });

describe('toFoodDetail', () => {
  test('amounts per 100 g are kept, and a serve is the default portion', () => {
    expect(per100(bar, 'energy_kj')).toBe(1700);
    expect(per100(bar, 'protein')).toBe(7.5);
    expect(toFoodDetail(bar)).toMatchObject({ source: 'custom', defaultPortion: { label: '1 serve', grams: 35 }, energyKjPer100: 1700, proteinPer100: 7.5, density: null });
  });

  test('amounts per serve are converted to 100 g', () => {
    const food: CustomFood = { ...bar, basis: 'serve', serving: { amount: 40, unit: 'g' }, energy: { amount: 100, unit: 'kcal' }, nutrients: { protein: 4, sodium: 10 } };
    expect(per100(food, 'energy_kj')).toBeCloseTo(1046);
    expect(per100(food, 'protein')).toBe(10);
    expect(per100(food, 'sodium')).toBe(25);
  });

  test('a typed 0 is zero, and a nutrient that is not on the label is absent', () => {
    expect(per100(bar, 'sugars')).toBe(0);
    expect(per100(bar, 'fibre')).toBeUndefined();
    const noProtein = toFoodDetail({ ...bar, nutrients: { fat: 1 } });
    expect(noProtein.proteinPer100).toBeNull();
    expect(noProtein.nutrients.map((n) => n.key)).toEqual(['energy_kj', 'fat']);
  });

  test('every value is marked as coming from a label', () => {
    expect(new Set(toFoodDetail(bar).nutrients.map((n) => n.quality))).toEqual(new Set(['label']));
  });

  test('1 mL counts as 1 g and the portion says mL', () => {
    expect(toFoodDetail({ ...bar, serving: { amount: 250, unit: 'mL' } })).toMatchObject({ defaultPortion: { label: '250 mL serve', grams: 250 }, density: 1 });
  });
});

describe('parseCustomFoods', () => {
  test('keeps a well-formed food as it is', () => {
    expect(parseCustomFoods(JSON.parse(JSON.stringify([bar])))).toEqual([bar]);
  });

  test.each([
    'nope', null, {}, [null], ['x'], [{ ...bar, id: 'fsanz-F1' }], [{ ...bar, id: 4 }], [{ ...bar, name: ' ' }], [{ ...bar, basis: '50' }],
    [{ ...bar, serving: null }], [{ ...bar, serving: { amount: 0, unit: 'g' } }], [{ ...bar, serving: { amount: 5, unit: 'oz' } }],
    [{ ...bar, energy: { amount: -1, unit: 'kJ' } }], [{ ...bar, energy: { amount: '1700', unit: 'kJ' } }], [{ ...bar, energy: undefined }],
  ])('drops what cannot be used: %j', (raw) => {
    expect(parseCustomFoods(raw)).toEqual([]);
  });

  test('drops a bad nutrient without turning it into 0', () => {
    const [food] = parseCustomFoods([{ ...bar, nutrients: { protein: 'x', fat: -1, carbs: 5, made_up: 3, energy_kj: 9 } }]);
    expect(food.nutrients).toEqual({ carbs: 5 });
    expect(parseCustomFoods([{ ...bar, nutrients: null }])[0].nutrients).toEqual({});
  });
});

test('upsert adds a new food first and replaces one in place', () => {
  const other = { ...bar, id: 'custom-2' };
  const both = upsertCustomFood([bar], other);
  expect(both.map((f) => f.id)).toEqual(['custom-2', 'custom-1']);
  expect(upsertCustomFood(both, { ...bar, name: 'New' }).map((f) => f.name)).toEqual([bar.name, 'New']);
});

test.each([
  ['0', 0], ['12.5', 12.5], [' 7 ', 7], ['.5', 0.5], ['1,740', 1740], ['1,740.5', 1740.5], ['12.', 12],
  ['', null], ['<1', null], ['-1', null], ['3,5', null], ['1e3', null], ['5 g', null], ['99999999', null],
])('parseAmount(%j) = %j', (input, want) => {
  expect(parseAmount(input)).toBe(want);
});

describe('parseDraft', () => {
  test('only name, serving and energy are required, and blanks stay off the label', () => {
    const r = parseDraft(typed({ name: '  Muesli   bar ', nutrients: { protein: '', sugars: '0', iron: ' ' } }));
    expect(r).toEqual({ ok: true, label: { name: 'Muesli bar', basis: '100', serving: { amount: 35, unit: 'g' }, energy: { amount: 1700, unit: 'kJ' }, nutrients: { sugars: 0 } } });
  });

  test('says which fields are wrong', () => {
    const r = parseDraft(typed({ name: ' ', serving: '0', energy: '', nutrients: { fat: '<1' } }));
    expect(!r.ok && Object.keys(r.errors)).toEqual(['name', 'serving', 'energy', 'fat']);
  });

  test('editing shows the numbers as they were typed', () => {
    const perServe: PacketLabel = { ...bar, basis: 'serve', energy: { amount: 142, unit: 'kcal' }, nutrients: { protein: 2.6, sugars: 0 } };
    const draft = draftOf(perServe);
    expect(draft).toMatchObject({ energy: '142', nutrients: { protein: '2.6', sugars: '0' } });
    const back = parseDraft(draft);
    expect(back.ok && back.label).toEqual({ name: bar.name, basis: 'serve', serving: bar.serving, energy: perServe.energy, nutrients: perServe.nutrients });
  });
});

test('the other column converts both ways and is empty without a serving size', () => {
  expect(otherColumn(typed({ serving: '40' }), '10')).toBe(4);
  expect(otherColumn(typed({ serving: '40', basis: 'serve' }), '10')).toBe(25);
  expect(otherColumn(typed({ serving: '' }), '10')).toBeNull();
  expect(otherColumn(typed({}), '')).toBeNull();
});

describe('labelWarnings', () => {
  test('a normal label has none', () => {
    expect(labelWarnings(bar)).toEqual([]);
    expect(labelWarnings({ ...bar, nutrients: {} })).toEqual([]);
  });

  test('macros over 100 g per 100 g', () => {
    expect(labelWarnings({ ...bar, energy: { amount: 2100, unit: 'kJ' }, nutrients: { protein: 30, fat: 20, carbs: 55 } })).toEqual([
      'Protein, fat and carbohydrate add up to more than 100 g per 100 g.',
    ]);
    const heavyServe: PacketLabel = { ...bar, basis: 'serve', serving: { amount: 20, unit: 'g' }, nutrients: { carbs: 25 } };
    expect(labelWarnings(heavyServe)[0]).toBe('Protein, fat and carbohydrate add up to more than the serving weighs.');
  });

  test('100 mL of honey weighs more than 100 g', () => {
    expect(labelWarnings({ ...bar, serving: { amount: 20, unit: 'mL' }, energy: { amount: 1950, unit: 'kJ' }, nutrients: { protein: 0.4, fat: 0, carbs: 115, sugars: 115 } })).toEqual([]);
  });

  test('a part that is higher than its whole', () => {
    expect(labelWarnings({ ...bar, nutrients: { fat: 4, sat_fat: 14, carbs: 5, sugars: 6 } })).toEqual(['More saturated fat than total fat.', 'More sugars than carbohydrate.']);
    expect(labelWarnings({ ...bar, nutrients: { sat_fat: 14 } })).toEqual([]);
  });

  test('energy that does not match, with a hint when the unit looks swapped', () => {
    expect(labelWarnings({ ...bar, energy: { amount: 406, unit: 'kJ' } })[0]).toMatch(/looks like kcal, not kJ/);
    expect(labelWarnings({ ...bar, energy: { amount: 1700, unit: 'kcal' } })[0]).toMatch(/looks like kJ, not kcal/);
    expect(labelWarnings({ ...bar, energy: { amount: 170, unit: 'kJ' } })).toEqual(['Energy does not match the protein, fat and carbohydrate. Fibre, alcohol or sweeteners can explain a gap.']);
    expect(labelWarnings({ ...bar, energy: { amount: 17000, unit: 'kJ' }, nutrients: {} })).toEqual(['Energy is higher than in pure fat.']);
  });
});

describe('search', () => {
  const foods = ['Muesli bar, apricot', 'Bar', "Nana's café biscuits", 'Barley crackers', 'Mixed berry yoghurt'].map((name) => ({ name }));
  test.each([
    ['bar', ['Bar', 'Barley crackers', 'Muesli bar, apricot']],
    ['apricot bars', ['Muesli bar, apricot']],
    ['nanas CAFE', ["Nana's café biscuits"]],
    ['berries', ['Mixed berry yoghurt']],
    ['pricot', []],
    ['bar chocolate', []],
    ['  ', []],
    ['***', []],
  ])('%j finds %j', (q, want) => {
    expect(searchCustomFoods(foods, q).map((f) => f.name)).toEqual(want);
  });

  test('custom foods come first but leave room for the database', () => {
    expect(mergeResults(['a'], ['1', '2', '3', '4'], 4)).toEqual(['a', '1', '2', '3']);
    expect(mergeResults(['a', 'b', 'c', 'd', 'e'], ['1', '2', '3', '4'], 4)).toEqual(['a', 'b', '1', '2']);
    expect(mergeResults(['a', 'b', 'c', 'd', 'e'], ['1'], 4)).toEqual(['a', 'b', 'c', '1']);
  });
});

test('a total with a label value says so, and counts nutrients that are not on the label as missing', () => {
  const t = totalsFor([
    { grams: 100, nutrients: [{ key: 'protein', per100: 5, quality: 'measured' }, { key: 'iron', per100: 1, quality: 'measured' }] },
    { grams: 35, nutrients: toFoodDetail(bar).nutrients },
  ]);
  expect(t.qualities.protein).toBe('label');
  expect(t.missing).toMatchObject({ iron: 1 });
});

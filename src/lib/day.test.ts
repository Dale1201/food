import { describe, expect, test } from 'vitest';
import {
  addItem,
  addSavedMeal,
  dayItemCount,
  deleteSavedMeal,
  emptyDay,
  itemGrams,
  MAX_QTY,
  mealForHour,
  newItem,
  parseDay,
  parseQty,
  parseSavedMeals,
  removeItem,
  saveMeal,
  updateItem,
} from './day';

let n = 0;
const ids = () => `id${++n}`;
const egg = newItem({ id: 'fsanz-egg', plainName: 'Egg' }, { label: '1 large egg', grams: 52 }, 2, () => 'u1');

describe('parseDay', () => {
  test('garbage gives an empty day', () => {
    expect(parseDay('nope')).toEqual(emptyDay());
    expect(parseDay(null)).toEqual(emptyDay());
  });

  test('keeps valid items and drops bad ones', () => {
    const raw = {
      breakfast: [
        egg,
        { ...egg, uid: 'u2', qty: 0 },
        { ...egg, uid: 'u3', qty: Number.POSITIVE_INFINITY },
        { ...egg, uid: 'u4', portion: { label: 'x', grams: 0 } },
        { ...egg, uid: 'u5', portion: null },
        { ...egg, uid: 6 },
        'junk',
      ],
      lunch: 'nope',
      brunch: [egg],
    };
    expect(parseDay(raw)).toEqual({ ...emptyDay(), breakfast: [egg] });
  });
});

test('parseSavedMeals keeps only well-formed meals', () => {
  expect(parseSavedMeals([{ id: 's1', name: 'Usual', items: [egg, 'bad'] }, { id: 2 }, null])).toEqual([{ id: 's1', name: 'Usual', items: [egg] }]);
  expect(parseSavedMeals('x')).toEqual([]);
});

test.each([
  ['2', 2], ['1.5', 1.5], [' 3 ', 3], ['', null], ['0', null], ['-1', null], ['abc', null], ['1e9', null], ['10000', 10000], ['10001', null],
])('parseQty(%j)', (s, want) => {
  expect(parseQty(s)).toBe(want);
});

test.each([
  [7, 'breakfast'], [12, 'lunch'], [18, 'dinner'], [22, 'snacks'], [3, 'snacks'], [11, 'lunch'], [15, 'dinner'],
])('mealForHour(%i) = %s', (h, meal) => {
  expect(mealForHour(h)).toBe(meal);
});

test('itemGrams and dayItemCount', () => {
  expect(itemGrams(egg)).toBe(104);
  expect(dayItemCount({ ...emptyDay(), breakfast: [egg], lunch: [egg] })).toBe(2);
});

test('add, update and remove are immutable and targeted', () => {
  const d0 = emptyDay();
  const d1 = addItem(d0, 'breakfast', egg);
  expect(d0.breakfast).toEqual([]);
  expect(d1.breakfast).toEqual([egg]);
  const d2 = updateItem(d1, 'breakfast', 'u1', { qty: 3 });
  expect(d2.breakfast[0].qty).toBe(3);
  expect(d1.breakfast[0].qty).toBe(2);
  expect(updateItem(d1, 'breakfast', 'u1', { qty: 0 })).toEqual(d1);
  expect(updateItem(d1, 'lunch', 'u1', { qty: 5 })).toEqual(d1);
  expect(removeItem(d2, 'breakfast', 'u1').breakfast).toEqual([]);
});

test('saved meals', () => {
  expect(saveMeal([], '   ', [egg], ids)).toEqual([]);
  expect(saveMeal([], 'Usual', [], ids)).toEqual([]);
  const saved = saveMeal([], '  Usual breakfast ', [egg], ids);
  expect(saved).toHaveLength(1);
  expect(saved[0].name).toBe('Usual breakfast');
  expect(saved[0].items).toEqual([egg]);
  const day = addSavedMeal(addItem(emptyDay(), 'lunch', egg), 'lunch', saved[0], ids);
  expect(day.lunch).toHaveLength(2);
  expect(day.lunch[1].uid).not.toBe(egg.uid);
  expect(day.lunch[1].foodId).toBe(egg.foodId);
  expect(deleteSavedMeal(saved, saved[0].id)).toEqual([]);
});

test('MAX_QTY is the cap used for quantities', () => {
  expect(MAX_QTY).toBe(10000);
  expect(parseQty(String(MAX_QTY))).toBe(MAX_QTY);
});

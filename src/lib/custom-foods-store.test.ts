import { beforeEach, expect, test } from 'vitest';
import { parseCustomFoods, toFoodDetail, type CustomFood } from './custom-foods';
import { deleteCustomFood, saveCustomFood } from './custom-foods-store';
import { addItem, emptyDay, newItem, parseDay, parseSavedMeals, saveMeal } from './day';
import { parseSavedList, readStore, writeStore } from './store';

const mem = new Map<string, string>();
let full = false;
beforeEach(() => {
  mem.clear();
  full = false;
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError');
      mem.set(k, v);
    },
  } as Storage;
});

const food: CustomFood = { id: 'custom-1', name: 'Bar', basis: '100', serving: { amount: 35, unit: 'g' }, energy: { amount: 1700, unit: 'kJ' }, nutrients: {} };
const stored = () => readStore('customFoods', parseCustomFoods);

test('saving twice keeps one food', () => {
  expect(saveCustomFood(food)).toBe(true);
  expect(saveCustomFood({ ...food, serving: { amount: 40, unit: 'g' } })).toBe(true);
  expect(stored()).toEqual([{ ...food, serving: { amount: 40, unit: 'g' } }]);
});

test('says when the device could not keep the food', () => {
  full = true;
  expect(saveCustomFood(food)).toBe(false);
  expect(stored()).toEqual([]);
});

test('a new name reaches saved lists, My day and saved meals, and logged grams stay', () => {
  saveCustomFood(food);
  const item = newItem(toFoodDetail(food), { label: '1 serve', grams: 35 }, 2);
  const egg = newItem({ id: 'fsanz-egg', plainName: 'Egg' }, { label: '100 g', grams: 100 });
  writeStore('favourites', [{ id: 'fsanz-egg', name: 'Egg' }, { id: food.id, name: food.name }]);
  writeStore('day', addItem(addItem(emptyDay(), 'lunch', item), 'lunch', egg));
  writeStore('savedMeals', saveMeal([], 'Usual', [item]));
  saveCustomFood({ ...food, name: 'Oat bar', serving: { amount: 40, unit: 'g' } });
  expect(readStore('favourites', parseSavedList).map((f) => f.name)).toEqual(['Egg', 'Oat bar']);
  expect(readStore('day', parseDay).lunch).toEqual([{ ...item, name: 'Oat bar' }, egg]);
  expect(readStore('savedMeals', parseSavedMeals)[0].items[0].name).toBe('Oat bar');
});

test('deleting forgets the food in saved lists but leaves the logged item', () => {
  saveCustomFood(food);
  writeStore('favourites', [{ id: food.id, name: food.name }]);
  writeStore('day', addItem(emptyDay(), 'lunch', newItem(toFoodDetail(food), { label: '1 serve', grams: 35 })));
  expect(deleteCustomFood(food.id)).toBe(true);
  expect(stored()).toEqual([]);
  expect(readStore('favourites', parseSavedList)).toEqual([]);
  expect(readStore('day', parseDay).lunch).toHaveLength(1);
});

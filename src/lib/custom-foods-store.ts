import { isCustomId, parseCustomFoods, upsertCustomFood, type CustomFood } from './custom-foods';
import { MEALS, parseDay, parseSavedMeals, type DayItem } from './day';
import { forgetFoods, parseSavedList, readStore, writeStore } from './store';

/** Returns false when the device did not keep the food. Saving the same food again is safe. */
export function saveCustomFood(food: CustomFood): boolean {
  const foods = readStore('customFoods', parseCustomFoods);
  const before = foods.find((f) => f.id === food.id);
  if (!writeStore('customFoods', upsertCustomFood(foods, food))) return false;
  if (before && before.name !== food.name) renameEverywhere(food);
  return true;
}

export function deleteCustomFood(id: string): boolean {
  if (!isCustomId(id)) return false;
  if (!writeStore('customFoods', readStore('customFoods', parseCustomFoods).filter((f) => f.id !== id))) return false;
  forgetFoods([id]);
  return true;
}

// Saved lists and logged items carry a copy of the name.
function renameEverywhere({ id, name }: CustomFood) {
  for (const key of ['favourites', 'recents', 'compare'] as const) {
    writeStore(key, readStore(key, parseSavedList).map((f) => (f.id === id ? { id, name } : f)));
  }
  const rename = (items: DayItem[]) => items.map((i) => (i.foodId === id ? { ...i, name } : i));
  const day = readStore('day', parseDay);
  for (const { id: meal } of MEALS) day[meal] = rename(day[meal]);
  writeStore('day', day);
  writeStore('savedMeals', readStore('savedMeals', parseSavedMeals).map((m) => ({ ...m, items: rename(m.items) })));
}

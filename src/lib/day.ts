export type MealId = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export const MEALS: { id: MealId; name: string }[] = [
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'lunch', name: 'Lunch' },
  { id: 'dinner', name: 'Dinner' },
  { id: 'snacks', name: 'Snacks' },
];

export interface ItemPortion {
  label: string;
  grams: number;
}

export const GRAMS_PORTION: ItemPortion = { label: 'g', grams: 1 };

export interface DayItem {
  uid: string;
  foodId: string;
  name: string;
  qty: number;
  portion: ItemPortion;
}

export type Day = Record<MealId, DayItem[]>;

export interface SavedMeal {
  id: string;
  name: string;
  items: DayItem[];
}

export const MAX_QTY = 10000;
const defaultId = () => crypto.randomUUID();

export const emptyDay = (): Day => ({ breakfast: [], lunch: [], dinner: [], snacks: [] });

const validQty = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= MAX_QTY;

function parseItem(x: unknown): DayItem | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const p = o.portion as Record<string, unknown> | null | undefined;
  if (typeof o.uid !== 'string' || typeof o.foodId !== 'string' || typeof o.name !== 'string' || !validQty(o.qty)) return null;
  if (!p || typeof p.label !== 'string' || typeof p.grams !== 'number' || !(p.grams > 0) || !Number.isFinite(p.grams)) return null;
  return { uid: o.uid, foodId: o.foodId, name: o.name, qty: o.qty, portion: { label: p.label, grams: p.grams } };
}

const parseItems = (raw: unknown): DayItem[] =>
  Array.isArray(raw) ? raw.map(parseItem).filter((i): i is DayItem => i !== null) : [];

export function parseDay(raw: unknown): Day {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const day = emptyDay();
  for (const { id } of MEALS) day[id] = parseItems(o[id]);
  return day;
}

export function parseSavedMeals(raw: unknown): SavedMeal[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object' && typeof m.id === 'string' && typeof m.name === 'string')
    .map((m) => ({ id: m.id as string, name: m.name as string, items: parseItems(m.items) }));
}

export function parseQty(input: string): number | null {
  const s = input.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return validQty(n) ? n : null;
}

export const itemGrams = (i: DayItem) => i.qty * i.portion.grams;

export const dayItemCount = (d: Day) => MEALS.reduce((n, m) => n + d[m.id].length, 0);

export function mealForHour(h: number): MealId {
  if (h >= 5 && h < 11) return 'breakfast';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 15 && h < 21) return 'dinner';
  return 'snacks';
}

export function newItem(food: { id: string; plainName: string }, portion: ItemPortion, qty = 1, makeId = defaultId): DayItem {
  return { uid: makeId(), foodId: food.id, name: food.plainName, qty, portion };
}

export const addItem = (d: Day, meal: MealId, item: DayItem): Day => ({ ...d, [meal]: [...d[meal], item] });

export function updateItem(d: Day, meal: MealId, uid: string, patch: { qty?: number; portion?: ItemPortion }): Day {
  if (patch.qty !== undefined && !validQty(patch.qty)) return d;
  if (!d[meal].some((i) => i.uid === uid)) return d;
  return { ...d, [meal]: d[meal].map((i) => (i.uid === uid ? { ...i, ...patch } : i)) };
}

export const removeItem = (d: Day, meal: MealId, uid: string): Day => ({ ...d, [meal]: d[meal].filter((i) => i.uid !== uid) });

export function saveMeal(saved: SavedMeal[], name: string, items: DayItem[], makeId = defaultId): SavedMeal[] {
  const trimmed = name.trim();
  if (!trimmed || !items.length) return saved;
  return [...saved, { id: makeId(), name: trimmed, items: items.map((i) => ({ ...i })) }];
}

export function addSavedMeal(d: Day, meal: MealId, saved: SavedMeal, makeId = defaultId): Day {
  return { ...d, [meal]: [...d[meal], ...saved.items.map((i) => ({ ...i, uid: makeId() }))] };
}

export const deleteSavedMeal = (saved: SavedMeal[], id: string) => saved.filter((m) => m.id !== id);

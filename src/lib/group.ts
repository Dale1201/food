import type { FoodSummary } from './types';

export type SectionKey = 'custom' | 'ingredients' | 'dishes' | 'fast_food' | 'us';

export interface Chip {
  food: FoodSummary;
  label: string;
}
export interface FamilyRow {
  label: string | null;
  chips: Chip[];
}
export interface Family {
  title: string;
  rows: FamilyRow[];
  size: number;
}
export type Entry = { type: 'family'; family: Family } | { type: 'food'; food: FoodSummary };
export interface Section {
  key: SectionKey;
  title: string;
  entries: Entry[];
  count: number;
}

const TITLES: Record<SectionKey, string> = {
  custom: 'Your foods',
  ingredients: 'Ingredients',
  dishes: 'Dishes',
  fast_food: 'Fast food',
  us: 'More from US data',
};

export function sectionOf(f: FoodSummary): SectionKey {
  if (f.source === 'custom') return 'custom';
  if (f.kind === 'fast_food') return 'fast_food';
  if (f.region === 'us') return 'us';
  return f.kind === 'dish' ? 'dishes' : 'ingredients';
}

// FSANZ/USDA names read general -> specific: "Egg, chicken, whole, poached".
export function splitName(name: string): { family: string; row: string | null; chip: string } {
  const segs = name.split(',').map((s) => s.trim()).filter(Boolean);
  if (segs.length >= 3) {
    const rest = segs.slice(2);
    return rest.length === 1
      ? { family: segs.slice(0, 2).join(', '), row: null, chip: rest[0] }
      : { family: segs.slice(0, 2).join(', '), row: rest[0], chip: rest.slice(1).join(', ') };
  }
  return { family: segs[0] ?? name, row: null, chip: segs[1] ?? name };
}

function familyEntries(foods: FoodSummary[]): Entry[] {
  const families = new Map<string, { foods: FoodSummary[]; rows: Map<string | null, Chip[]> }>();
  for (const f of foods) {
    const { family, row, chip } = splitName(f.name);
    const fam = families.get(family) ?? { foods: [], rows: new Map<string | null, Chip[]>() };
    fam.foods.push(f);
    fam.rows.set(row, [...(fam.rows.get(row) ?? []), { food: f, label: chip }]);
    families.set(family, fam);
  }
  return [...families].map(([title, fam]): Entry =>
    fam.foods.length === 1
      ? { type: 'food', food: fam.foods[0] }
      : { type: 'family', family: { title, size: fam.foods.length, rows: [...fam.rows].map(([label, chips]) => ({ label, chips })) } },
  );
}

export function groupResults(foods: FoodSummary[]): Section[] {
  const buckets = new Map<SectionKey, FoodSummary[]>();
  for (const f of foods) {
    const k = sectionOf(f);
    buckets.set(k, [...(buckets.get(k) ?? []), f]);
  }
  const order: SectionKey[] = [...buckets.keys()].filter((k) => k !== 'us');
  if (buckets.has('us')) order.push('us');
  return order.map((key) => {
    const list = buckets.get(key)!;
    return {
      key,
      title: TITLES[key],
      count: list.length,
      entries: key === 'ingredients' || key === 'us' ? familyEntries(list) : list.map((food): Entry => ({ type: 'food', food })),
    };
  });
}

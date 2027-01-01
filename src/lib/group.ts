import type { FoodSummary } from './types';

export type SectionKey = 'custom' | 'ingredients' | 'dishes' | 'fast_food' | 'us';

export interface Chip {
  food: FoodSummary;
  label: string;
}
export interface Family {
  title: string;
  chips: Chip[];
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

/** FSANZ and USDA names read general to specific, so "Egg, chicken, whole, poached" is one of the "Egg, chicken" foods. */
export function familyOf(name: string): string {
  const segs = name.split(',').map((s) => s.trim()).filter(Boolean);
  return segs.slice(0, segs.length >= 3 ? 2 : 1).join(', ') || name;
}

const wordsOf = (name: string) => name.split(' ');
const bare = (word: string) => word.replace(/,$/, '').toLowerCase();
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Words that do not name a food, so a title needs more than these. */
const NOT_A_FOOD = /^(raw|cooked|boiled|baked|fried|grilled|roasted|steamed|frozen|canned|dried|homemade|takeaway|fast|food|lean|fat|added|with|without|and|or|in|&|no|\W*)$/;
const UNFINISHED = /^(with|without|made|from|and|or|in|&|no|topped)$/;
const BRAND = /^[A-Z]\S*['’]s\b/;

const indexOfRun = (words: string[], run: string[]) => words.findIndex((_, i) => run.every((w, j) => words[i + j] !== undefined && bare(words[i + j]) === w));

/** The longest run of words that every name has: "beef rump steak" in "Raw beef rump steak, lean" and "Grilled beef rump steak". */
function sharedWords(names: string[]): string[] {
  const words = names.map(wordsOf);
  const first = words[0].map(bare);
  for (let length = first.length; length > 0; length--) {
    for (let i = 0; i + length <= first.length; i++) {
      const run = first.slice(i, i + length);
      if (!run.every((w) => NOT_A_FOOD.test(w)) && !UNFINISHED.test(run[length - 1]) && words.every((w) => indexOfRun(w, run) >= 0)) return run;
    }
  }
  return [];
}

function chipLabel(food: FoodSummary, text: string): string {
  const word = /^[A-Z][a-z]+/.exec(text)?.[0];
  const isProper = !word || food.name.slice(1).includes(word);
  return (isProper ? text : text.charAt(0).toLowerCase() + text.slice(1)) || food.plainName;
}

function toFamily(title: string, foods: FoodSummary[]): Family {
  const run = foods.some((f) => BRAND.test(f.plainName)) ? [] : sharedWords(foods.map((f) => f.plainName));
  if (!run.length) return { title, chips: foods.map((food) => ({ food, label: food.plainName })) };
  const words = wordsOf(foods[0].plainName);
  const start = indexOfRun(words, run);
  const chips = foods.map((food) => {
    const w = wordsOf(food.plainName);
    const at = indexOfRun(w, run);
    const [before, after] = [w.slice(0, at).join(' '), w.slice(at + run.length).join(' ')];
    const comma = before && w[at + run.length - 1].endsWith(',') ? ', ' : ' ';
    return { food, label: chipLabel(food, [before, after].filter(Boolean).join(comma)) };
  });
  return { title: upperFirst(words.slice(start, start + run.length).join(' ').replace(/,$/, '')), chips };
}

function familyEntries(foods: FoodSummary[]): Entry[] {
  const families = new Map<string, FoodSummary[]>();
  for (const f of foods) {
    const family = familyOf(f.name);
    families.set(family, [...(families.get(family) ?? []), f]);
  }
  return [...families].map(([title, members]): Entry => (members.length === 1 ? { type: 'food', food: members[0] } : { type: 'family', family: toFamily(title, members) }));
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

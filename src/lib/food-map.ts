import type { Db } from './db';
import type { FoodGroup } from './food-group';
import { isFortified } from './food-group';
import { MAP_GROUPS, mapGroup, type MapGroup } from './food-map-groups';
import { targetsFor } from './nrv';
import type { NutrientKey } from './nutrients';
import type { Profile } from './profile';
import type { ProteinType } from './protein';
import { freeSugars, LIMIT, scoreParts, type Grade, type ScoredFood, type ScorePart } from './score';
import { usualServe } from './serve';

export interface MapNutrientDef {
  name: string;
  /** Fits a tile 56px wide. */
  short: string;
  /** Fits a tile 28px wide. */
  symbol: string;
  kind: 'vitamin' | 'mineral' | 'more' | 'limit';
  /** What the body uses it for, or why to limit it. */
  fact: string;
}

/** Only nutrients that FSANZ gives for every food here, so a group's typical amount never rests on a few foods. */
export const MAP_NUTRIENTS = {
  vit_a: { name: 'Vitamin A', short: 'Vitamin A', symbol: 'A', kind: 'vitamin', fact: 'Helps you see in dim light and keeps skin healthy.' },
  thiamin: { name: 'Thiamin (B1)', short: 'Thiamin', symbol: 'B1', kind: 'vitamin', fact: 'Helps turn carbohydrate into energy.' },
  riboflavin: { name: 'Riboflavin (B2)', short: 'Riboflavin', symbol: 'B2', kind: 'vitamin', fact: 'Helps release energy from food.' },
  niacin: { name: 'Niacin (B3)', short: 'Niacin', symbol: 'B3', kind: 'vitamin', fact: 'Helps release energy from food. The body also makes it from protein.' },
  vit_b6: { name: 'Vitamin B6', short: 'Vitamin B6', symbol: 'B6', kind: 'vitamin', fact: 'Helps the body use protein and make red blood cells.' },
  folate: { name: 'Folate (B9)', short: 'Folate', symbol: 'B9', kind: 'vitamin', fact: 'Needed to make new cells, which matters most in early pregnancy.' },
  vit_b12: { name: 'Vitamin B12', short: 'Vitamin B12', symbol: 'B12', kind: 'vitamin', fact: 'Keeps nerves and blood cells working. Plants have almost none unless it is added.' },
  vit_c: { name: 'Vitamin C', short: 'Vitamin C', symbol: 'C', kind: 'vitamin', fact: 'Helps wounds heal, and helps you absorb the iron in plants.' },
  vit_d: { name: 'Vitamin D', short: 'Vitamin D', symbol: 'D', kind: 'vitamin', fact: 'Helps you absorb calcium. Most of it comes from sun on skin.' },
  vit_e: { name: 'Vitamin E', short: 'Vitamin E', symbol: 'E', kind: 'vitamin', fact: 'Protects cells from damage.' },
  calcium: { name: 'Calcium', short: 'Calcium', symbol: 'Ca', kind: 'mineral', fact: 'Builds bones and teeth.' },
  iron: { name: 'Iron', short: 'Iron', symbol: 'Fe', kind: 'mineral', fact: 'Carries oxygen in the blood. The iron in meat and fish is easier to absorb.' },
  magnesium: { name: 'Magnesium', short: 'Magnesium', symbol: 'Mg', kind: 'mineral', fact: 'Keeps muscles and nerves working.' },
  phosphorus: { name: 'Phosphorus', short: 'Phosphorus', symbol: 'P', kind: 'mineral', fact: 'Builds bones and teeth with calcium.' },
  potassium: { name: 'Potassium', short: 'Potassium', symbol: 'K', kind: 'mineral', fact: 'Helps keep blood pressure normal.' },
  zinc: { name: 'Zinc', short: 'Zinc', symbol: 'Zn', kind: 'mineral', fact: 'Supports the immune system and helps wounds heal.' },
  iodine: { name: 'Iodine', short: 'Iodine', symbol: 'I', kind: 'mineral', fact: 'Needed for thyroid hormones. Most Australian bread has iodised salt.' },
  selenium: { name: 'Selenium', short: 'Selenium', symbol: 'Se', kind: 'mineral', fact: 'Protects cells from damage and supports the thyroid.' },
  ala: { name: 'Omega-3 ALA', short: 'Plant ω-3', symbol: 'ALA', kind: 'more', fact: 'The omega-3 in plants. The body has to get it from food.' },
  lc_omega3: { name: 'Omega-3 EPA+DHA+DPA', short: 'Fish ω-3', symbol: 'EPA', kind: 'more', fact: 'The omega-3 in fish, which is good for the heart.' },
  protein: { name: 'Protein', short: 'Protein', symbol: 'Pro', kind: 'more', fact: 'Builds and repairs muscle.' },
  fibre: { name: 'Fibre', short: 'Fibre', symbol: 'Fib', kind: 'more', fact: 'Keeps the gut healthy. Animal foods have almost none.' },
  sodium: { name: 'Sodium', short: 'Sodium', symbol: 'Na', kind: 'limit', fact: 'The part of salt that raises blood pressure.' },
  sat_fat: { name: 'Saturated fat', short: 'Sat. fat', symbol: 'Sat', kind: 'limit', fact: 'Raises LDL cholesterol, which is linked to heart disease.' },
  free_sugars: { name: 'Free sugars', short: 'Sugars', symbol: 'Sug', kind: 'limit', fact: 'Added sugar, honey and juice. Sugar inside whole fruit and milk does not count.' },
} as const satisfies Partial<Record<NutrientKey | 'free_sugars', MapNutrientDef>>;

export type MapNutrient = keyof typeof MAP_NUTRIENTS;
export type Measure = 'score' | MapNutrient;

const KEYS = Object.keys(MAP_NUTRIENTS) as MapNutrient[];
const isLimit = (key: MapNutrient) => MAP_NUTRIENTS[key].kind === 'limit';
export const LIMITS = KEYS.filter(isLimit);
export const GAINS = KEYS.filter((key) => !isLimit(key));

export const isMeasure = (raw: string | null): raw is Measure => raw === 'score' || (raw !== null && Object.hasOwn(MAP_NUTRIENTS, raw));
export const isLimitMeasure = (m: Measure) => m !== 'score' && isLimit(m);

export interface MapFood {
  id: string;
  plainName: string;
  score: number;
  grade: Grade;
  /** One usual serve. */
  grams: number;
  /** In one serve, in the nutrient's own unit. */
  amounts: Record<MapNutrient | 'energy_kj', number>;
  parts: Record<ScorePart, number>;
}

/** Every Australian food that has a score and is eaten as it is, by group. Menu items are left out because their vitamins are estimates. */
export function loadMapFoods(db: Db): Map<MapGroup, MapFood[]> {
  const rows = db.all<{ id: string; name: string; plainName: string; category: string | null; foodGroup: FoodGroup | null; proteinType: ProteinType | null; score: number; grade: Grade; per100: string }>(
    `SELECT f.id, f.name, coalesce(f.plain_name, f.name) AS plainName, f.category, f.food_group AS foodGroup, f.protein_type AS proteinType, f.score, f.grade,
        json_group_object(n.key, n.per_100g) AS per100
      FROM foods f JOIN food_nutrients n ON n.food_id = f.id AND (n.key NOT LIKE 'raw:%' OR n.key = 'raw:Free sugars (g)')
      WHERE f.region = 'au' AND f.kind != 'fast_food' AND f.score IS NOT NULL AND f.list_name IS NOT NULL
      GROUP BY f.id`,
  );
  const groups = new Map<MapGroup, MapFood[]>();
  for (const { id, name, plainName, category, foodGroup, proteinType, score, grade, ...row } of rows) {
    const group = mapGroup(foodGroup, category);
    if (!group) continue;
    const { 'raw:Free sugars (g)': stated, ...per100 }: ScoredFood['per100'] & { 'raw:Free sugars (g)'?: number } = JSON.parse(row.per100);
    const food: ScoredFood = { name, category, freeSugars: stated, per100, group: foodGroup, proteinType, fortified: isFortified(category, name) };
    const parts = scoreParts(food);
    if (!parts) continue;
    const { grams } = usualServe(foodGroup, name, category, per100.energy_kj!);
    const inServe = (per: number | null | undefined) => ((per ?? 0) * grams) / 100;
    const amounts = Object.fromEntries([...KEYS, 'energy_kj' as const].map((key) => [key, inServe(key === 'free_sugars' ? freeSugars(food) : per100[key])])) as MapFood['amounts'];
    const list = groups.get(group) ?? [];
    list.push({ id, plainName, score, grade, grams, amounts, parts });
    groups.set(group, list);
  }
  return groups;
}

export type DailyTargets = Record<MapNutrient, number>;

export function dailyTargets(profile: Profile): DailyTargets {
  const targets = targetsFor(profile);
  return Object.fromEntries(KEYS.map((key) => [key, key === 'free_sugars' ? LIMIT.free_sugars : targets[key]!.amount])) as DailyTargets;
}

/** A score out of 100, or the % of a day's target in one serve. */
export const measureOf = (food: MapFood, measure: Measure, targets: DailyTargets) =>
  measure === 'score' ? food.score : (food.amounts[measure] / targets[measure]) * 100;

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface MapGroupSummary {
  key: MapGroup;
  name: string;
  examples: string;
  note?: string;
  foods: MapFood[];
  /** What the middle food of the group has. */
  typical: Record<Measure, number>;
  sources: MapNutrient[];
  grams: number;
  energyKj: number;
}

export function summarise(foods: ReadonlyMap<MapGroup, MapFood[]>, targets: DailyTargets): MapGroupSummary[] {
  return [...foods].map(([key, list]) => {
    const typical = Object.fromEntries((['score', ...KEYS] as Measure[]).map((m) => [m, median(list.map((f) => measureOf(f, m, targets)))])) as Record<Measure, number>;
    return {
      key,
      ...MAP_GROUPS[key],
      foods: list,
      typical,
      sources: goodSources(typical, targets),
      grams: median(list.map((f) => f.grams)),
      energyKj: median(list.map((f) => f.amounts.energy_kj)),
    };
  });
}

/** The groups with the most of something first. */
export const rankGroups = (groups: readonly MapGroupSummary[], measure: Measure) =>
  [...groups].sort((a, b) => b.typical[measure] - a.typical[measure] || b.typical.score - a.typical.score);

/** What a serve needs before a label may say "good source" (Food Standards Code, Schedule 4). Plant omega-3 never counts. Vitamins and minerals need a quarter of the viewer's own day. */
const GOOD_SOURCE: Partial<Record<MapNutrient, number>> = { lc_omega3: 60, ala: Infinity, protein: 10, fibre: 4 };

/** The nutrients a typical serve is a good source of, the most of a day first. */
const goodSources = (typical: Record<Measure, number>, targets: DailyTargets) =>
  GAINS.filter((key) => (typical[key] / 100) * targets[key] >= (GOOD_SOURCE[key] ?? targets[key] / 4)).sort((a, b) => typical[b] - typical[a]);

/** The average points that each part of the score adds or takes away across a group, most added first. */
export function averageParts(foods: readonly MapFood[]): { part: ScorePart; points: number }[] {
  return (Object.keys(foods[0].parts) as ScorePart[])
    .map((part) => ({ part, points: foods.reduce((sum, f) => sum + f.parts[part], 0) / foods.length }))
    .sort((a, b) => b.points - a.points);
}

export type Mix = Partial<Record<MapGroup, number>>;
export const MAX_SERVES = 9;

const isMapGroup = (raw: string): raw is MapGroup => Object.hasOwn(MAP_GROUPS, raw);
export const parseMapGroup = (raw: string | null): MapGroup | null => (raw !== null && isMapGroup(raw) ? raw : null);

/** Written in the URL as "fish-1.greens-2". */
export function parseMix(raw: string | null): Mix {
  const mix: Mix = {};
  for (const part of (raw ?? '').split('.')) {
    const [, group, serves] = /^([a-z_]+)-([1-9])$/.exec(part) ?? [];
    if (group && isMapGroup(group)) mix[group] = Number(serves);
  }
  return mix;
}

export const formatMix = (mix: Mix) =>
  Object.entries(mix)
    .filter(([, serves]) => serves > 0)
    .map(([group, serves]) => `${group}-${serves}`)
    .join('.');

export interface MixTotals {
  share: Record<MapNutrient, number>;
  energyKj: number;
  serves: number;
}

export function mixTotals(groups: readonly MapGroupSummary[], mix: Mix): MixTotals {
  const chosen = groups.flatMap((g) => (mix[g.key] ? [{ ...g, serves: mix[g.key]! }] : []));
  const sum = (amount: (g: MapGroupSummary) => number) => chosen.reduce((total, g) => total + amount(g) * g.serves, 0);
  return {
    share: Object.fromEntries(KEYS.map((key) => [key, sum((g) => g.typical[key])])) as MixTotals['share'],
    energyKj: sum((g) => g.energyKj),
    serves: sum(() => 1),
  };
}

import { isBakedBeans, isSweetened, type FoodGroup } from './food-group';
import type { NutrientKey } from './nutrients';
import { referenceTarget } from './nrv';
import { SHORTFALL_WEIGHTS } from './priority';
import type { ProteinType } from './protein';
import { usualServe } from './serve';
import { MIN_KJ_FOR_DENSITY } from './serving';

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';
type Amounts = Partial<Record<NutrientKey, number>>;

const WHOLE_PLANTS: (FoodGroup | null)[] = ['vegetable', 'fruit', 'sweetened_fruit', 'wholegrain', 'nut', 'legume'];

export interface ScoredFood {
  name: string;
  category: string | null;
  /** Grams per 100 g, where the source states them. */
  freeSugars?: number;
  per100: Amounts;
  group: FoodGroup | null;
  proteinType: ProteinType | null;
  fortified: boolean;
}

const MICROS: NutrientKey[] = [
  'vit_a', 'thiamin', 'riboflavin', 'niacin', 'vit_b6', 'folate', 'vit_b12', 'vit_c', 'vit_d', 'vit_e',
  'calcium', 'iron', 'magnesium', 'phosphorus', 'potassium', 'zinc', 'iodine', 'selenium',
];

/** Caps, in % of a day, stop one extreme value from deciding the score. */
const CAP = { micro: 30, protein: 50, fibre: 50, omega3: 1000, sodium: 100 };
const ALL_MICROS = MICROS.reduce((sum, key) => sum + SHORTFALL_WEIGHTS[key], 0);

// Points per % of a day in one serve. See "Food score" in docs/decisions.md before changing any.
const POINTS = { micros: 1, protein: 0.15, fibre: 0.35, omega3: 0.014, saturated: 0.4, trans: 0.2, sugar: 0.35, sodium: 0.35, alcohol: 0.8 };
/** Points for each gram in one serve. */
const UNSATURATED = 0.6;
const MAX_UNSATURATED = 16;
const STARCH = 0.17;
/** Cohort studies do not show the harm from dairy fat that they show from other animal fats. */
const DAIRY_SATURATED = 0.2;
const ADDED_MICROS = 0.6;

/**
 * The hazard ratio of early death for one serve a day, and how sure the evidence is, out of 10 (NutriGrade).
 * Sources are in docs/decisions.md. Groups that are not here have no clear effect, so only their nutrients count.
 */
const EVIDENCE: Partial<Record<FoodGroup, [hazardRatio: number, quality: number]>> = {
  nut: [0.845, 7],
  legume: [0.83, 6],
  wholegrain: [0.87, 8],
  vegetable: [0.835, 5.8],
  fruit: [0.865, 5.8],
  sweetened_fruit: [0.93, 5.8],
  // Half the effect found for all fish. Omega-3 gives the rest, because only fatty fish clearly helps.
  seafood: [0.96, 7.75],
  yoghurt: [0.89, 6],
  olive_oil: [0.9, 6],
  dairy: [0.975, 6],
  egg: [1.08, 3.8],
  red_meat: [1.03, 6.5],
  processed_meat: [1.23, 7.5],
};
/** How much the evidence on whole foods counts against the nutrients. */
const EVIDENCE_WEIGHT = 80;

function groupPoints(group: FoodGroup | null): number {
  const [hazardRatio, quality] = (group && EVIDENCE[group]) ?? [1, 0];
  return -Math.log(hazardRatio) * (quality / 10) * EVIDENCE_WEIGHT;
}

/** Daily limits that `referenceTarget` has no value for, in grams, with sodium in mg. */
export const LIMIT = { sat_fat: 24, trans_fat: 2.2, free_sugars: 50, sodium: 2000, alcohol: 20 };

const MIDDLE = 6;
const SPREAD = 6.5;
const A_FROM = MIDDLE + SPREAD * Math.log(4);

/** An S-curve up to 80. It would bunch the best foods at 99 to 100, so a slower curve spreads them out above that. */
function toScore(points: number): number {
  if (points < A_FROM) return 100 / (1 + Math.exp((MIDDLE - points) / SPREAD));
  return 100 - 20 * Math.exp((A_FROM - points) / 18);
}

/** FSANZ advises eating these only once a week or less. */
const HIGH_MERCURY = /\b(shark|swordfish|broadbill|marlin|orange roughy|roughy, orange|catfish|king mackerel|mackerel, king|tilefish)\b/i;
/** The daily upper limit for an adult, in µg. Liver has several times this in one serve. */
const RETINOL_LIMIT = 3000;
const LIVER = /\bliver\b/i;
/** Just short of an A. */
const LIMITED_SCORE = 79;

const isDairy = (group: FoodGroup | null) => group === 'dairy' || group === 'sweetened_dairy' || group === 'yoghurt';

export type ScorePart = 'micros' | 'protein' | 'fibre' | 'omega3' | 'unsaturated' | 'evidence' | 'saturated' | 'trans' | 'sugar' | 'sodium' | 'alcohol' | 'starch';

/** What one serve of a food gains and loses, in points, or null when it cannot be scored. */
export function scoreParts(food: ScoredFood): Record<ScorePart, number> | null {
  const { name, category, per100, group, proteinType, fortified } = food;
  const energyKj = per100.energy_kj;
  if (energyKj === undefined || energyKj < MIN_KJ_FOR_DENSITY) return null;
  const sugar = freeSugars(food);
  if (sugar === null) return null;
  const serve = usualServe(group, name, category, energyKj);
  const factor = serve.grams / 100;
  const grams = (key: NutrientKey) => (per100[key] ?? 0) * factor;
  const share = (key: NutrientKey, cap: number) => Math.min(cap, (grams(key) / referenceTarget(key)!) * 100);

  const known = MICROS.filter((key) => per100[key] !== undefined);
  const knownWeight = known.reduce((sum, key) => sum + SHORTFALL_WEIGHTS[key], 0);
  const micros = known.reduce((sum, key) => sum + SHORTFALL_WEIGHTS[key] * share(key, CAP.micro), 0) / Math.max(knownWeight, ALL_MICROS / 2);

  const unsaturated = per100.sat_fat === undefined ? 0 : Math.max(0, grams('fat') - grams('sat_fat') - grams('trans_fat'));
  const starch = WHOLE_PLANTS.includes(group) ? 0 : Math.max(0, grams('carbs') - grams('sugars') - grams('fibre'));
  // The trans fat in milk and beef occurs naturally.
  const trans = isDairy(group) || group === 'red_meat' ? 0 : grams('trans_fat');

  return {
    micros: POINTS.micros * micros * (fortified && !isDairy(group) && group !== 'plant_milk' ? ADDED_MICROS : 1),
    protein: POINTS.protein * share('protein', CAP.protein) * (proteinType === 'complete' ? 1 : 0.7),
    fibre: POINTS.fibre * share('fibre', CAP.fibre),
    omega3: POINTS.omega3 * share('lc_omega3', CAP.omega3),
    unsaturated: UNSATURATED * Math.min(MAX_UNSATURATED, unsaturated),
    evidence: groupPoints(group) * serve.share,
    saturated: -POINTS.saturated * (isDairy(group) ? DAIRY_SATURATED : 1) * (grams('sat_fat') / LIMIT.sat_fat) * 100,
    trans: -POINTS.trans * (trans / LIMIT.trans_fat) * 100,
    sugar: -POINTS.sugar * ((sugar * factor) / LIMIT.free_sugars) * 100,
    sodium: -POINTS.sodium * Math.min(CAP.sodium, (grams('sodium') / LIMIT.sodium) * 100),
    alcohol: -POINTS.alcohol * (grams('alcohol') / LIMIT.alcohol) * 100,
    starch: -STARCH * starch,
  };
}

/** How good one serve of a food is for health, from 0 to 100. */
export function healthScore(food: ScoredFood): number | null {
  const parts = scoreParts(food);
  if (!parts) return null;
  const score = toScore(Object.values(parts).reduce((sum, points) => sum + points, 0));
  const { name, category, per100, group } = food;
  const retinol = ((per100.retinol ?? 0) * usualServe(group, name, category, per100.energy_kj!).grams) / 100;
  const limited = HIGH_MERCURY.test(name) || LIVER.test(name) || retinol > RETINOL_LIMIT;
  return limited ? Math.min(LIMITED_SCORE, score) : score;
}

const ADDED_IN: FoodGroup[] = ['sweetened_dairy', 'sweetened_fruit', 'yoghurt', 'plant_milk'];
/** In g per 100 g. Salads and soups have about this much from vegetables. */
const VEGETABLE_SUGARS = 3;

/**
 * Sugars that are not part of whole fruit, vegetables, grains or milk, or null when that is unknown.
 * USDA and the chains have only total sugars, so those are estimated.
 */
export function freeSugars({ name, per100, group, category, freeSugars: stated }: ScoredFood): number | null {
  if (stated !== undefined) return stated;
  const mayHaveAdded = group === null || ADDED_IN.includes(group) || isBakedBeans(name) || isSweetened(name);
  if (per100.sugars === undefined && mayHaveAdded && (per100.carbs ?? 0) > 5) return null;
  const sugars = per100.sugars ?? 0;
  if (group === 'juice' || /^honey/i.test(category ?? '')) return sugars;
  if (per100.added_sugars !== undefined) return per100.added_sugars;
  if (group === 'sweetened_fruit') return Math.max(0, sugars - 9);
  // Milk has about 1.6 g of lactose for each gram of protein.
  if (isDairy(group)) return Math.max(0, sugars - 1.6 * (per100.protein ?? 0));
  if (group === 'wholegrain') return Math.max(0, sugars - 3);
  if (group === 'plant_milk' || isBakedBeans(name)) return Math.max(0, sugars - 1);
  if (group === 'nut') return Math.max(0, sugars - 4.5);
  if (group === null && /salad|soup|\bbowl\b/i.test(name)) return Math.max(0, sugars - VEGETABLE_SUGARS);
  return group === null || group === 'processed_meat' || group === 'grain' ? sugars : 0;
}

export function gradeFor(score: number | null): Grade | null {
  if (score === null) return null;
  return (['E', 'D', 'C', 'B', 'A'] as const)[Math.min(4, Math.floor(Math.round(score) / 20))];
}

import { NUTRIENTS, type NutrientKey } from './nutrients';
import { targetsFor, type Targets } from './nrv';
import type { Profile } from './profile';
import { amountsFor, scale } from './serving';
import type { FoodDetail } from './types';
import { ulKey } from './warnings';

type Food = Pick<FoodDetail, 'name' | 'category' | 'density' | 'portions' | 'nutrients'>;

/** Something this amount of the food has more of than a day should. */
export interface PassedLimit {
  /** `retinol` stands for the vitamin A upper limit, which counts nothing else. */
  key: NutrientKey;
  kind: 'upper' | 'daily' | 'alcohol' | 'caffeine';
  amount: number;
  max: number;
}

export interface Share {
  label: string;
  grams: number;
  fraction: number;
}

/** How much of a food holds a whole day's target. A null share means no amount should be suggested. */
export type Need = { key: NutrientKey; target: number; grams: number; energy: { kj: number; fraction: number } | null } & (
  | { kind: 'realistic' }
  | { kind: 'over_limit'; limits: [PassedLimit, ...PassedLimit[]]; within: Share | null }
  | { kind: 'too_much'; reason: 'amount' | 'energy'; limits: PassedLimit[]; serving: Share | null }
);

const MAX_DRINK_G = 2000;
const MAX_FOOD_G = 1000;
const MAX_FAT_G = 100;
const MAX_SEASONING_G = 20;
/** Eight cups, for foods that are light for their size. */
const MAX_ML = 2000;

/** One food should leave room in the day for others. */
const MAX_ENERGY_SHARE = 0.5;

const DRINK_CATEGORY =
  /^(beers|wines|fortified wines|reduced alcohol wines|cider|perry|fruit juices|fruit and vegetable juice|fruit and\/or vegetable juices|vegetable juices|milk, (cow|flavoured|fluid|non-bovine)|tea, |herbal tea)|\b(drinks|beverages?|milkshakes|mineral waters?|packaged water|domestic water)\b|milk substitute, (plain|flavoured)|beverage flavourings, prepared|^cordials, made/i;
const US_DRINK_NAME = /^milk, |\bjuice, /i;
const POWDER = /\b(dry|dried|powder|powders)\b/i;
const FAT_CATEGORY = /\boils?\b|\bfats\b|margarine|^butter|^dairy blend/i;
const SEASONING_CATEGORY = /^(herbs \(dried\)|spices and herbs|salt$|tea powders|dry coffee|essences|other additives|chemical raising|gelatine|stock cubes|yeast$|intense sweeteners)/i;

function dayWeight(name: string, category: string): number {
  if (SEASONING_CATEGORY.test(category) && !/\bfresh\b/i.test(name)) return MAX_SEASONING_G;
  if (FAT_CATEGORY.test(category)) return MAX_FAT_G;
  const isDrink = (DRINK_CATEGORY.test(category) || US_DRINK_NAME.test(name)) && !POWDER.test(`${name} ${category}`);
  return isDrink ? MAX_DRINK_G : MAX_FOOD_G;
}

export const STANDARD_DRINK_G = 10;
// NHMRC 2020: at most 10 standard drinks a week, and none under 18, in pregnancy or while breastfeeding.
const ALCOHOL_G_PER_DAY = (10 * STANDARD_DRINK_G) / 7;
// 1.15% by volume, below which Australia does not class a drink as alcoholic.
const ALCOHOLIC_PER_100 = 0.9;
// FSANZ: 400 mg a day for adults, 200 mg in pregnancy. The lower figure is also used while breastfeeding and under 18.
const CAFFEINE_MG = { adult: 400, lower: 200 };

interface Ceiling {
  key: NutrientKey;
  kind: PassedLimit['kind'];
  max: number;
  per100: number;
}

const DAILY_LIMITS: NutrientKey[] = ['sodium', 'sat_fat', 'sugars'];

function ceilingsFor(per100: Partial<Record<NutrientKey, number>>, profile: Profile, targets: Targets): Ceiling[] {
  const cautious = profile.age < 18 || profile.lifeStage !== 'none';
  const out: Ceiling[] = [];
  const add = (key: NutrientKey, kind: Ceiling['kind'], max: number | undefined, min = 0) => {
    const v = per100[key];
    if (max !== undefined && v !== undefined && v > min) out.push({ key, kind, max, per100: v });
  };
  for (const { key } of NUTRIENTS) add(ulKey(key), 'upper', targets[key]?.ul);
  for (const key of DAILY_LIMITS) add(key, 'daily', targets[key]?.amount);
  add('alcohol', 'alcohol', cautious ? 0 : ALCOHOL_G_PER_DAY, ALCOHOLIC_PER_100);
  add('caffeine', 'caffeine', cautious ? CAFFEINE_MG.lower : CAFFEINE_MG.adult);
  return out;
}

const gramsFor = (amount: number, per100: number) => (amount / per100) * 100;

function roundGrams(grams: number, to: 'up' | 'down'): number {
  const step = grams < 1 ? 0.01 : grams < 10 ? 0.1 : grams < 100 ? 1 : grams < 1000 ? 5 : 10;
  const steps = to === 'up' ? Math.ceil(grams / step - 1e-6) : Math.floor(grams / step + 1e-6);
  return Number((steps * step).toFixed(2));
}

export interface NeedOption {
  key: NutrientKey;
  name: string;
}

/**
 * Nutrients with a target to reach that this food contains, fewest grams first.
 * Ranking by share of target per 100 g or per 100 kcal gives the same order within one food.
 */
export function needOptions(food: Pick<FoodDetail, 'nutrients'>, profile: Profile): NeedOption[] {
  const targets = targetsFor(profile);
  const per100 = amountsFor(food.nutrients, 100);
  return NUTRIENTS.flatMap(({ key, name }) => {
    const t = targets[key];
    const v = per100[key];
    return t && t.kind !== 'limit' && v ? [{ key, name, share: v / t.amount }] : [];
  })
    .sort((a, b) => b.share - a.share)
    .map(({ key, name }) => ({ key, name }));
}

export function needFor(food: Food, key: NutrientKey, profile: Profile): Need | null {
  const targets = targetsFor(profile);
  const target = targets[key];
  const per100 = amountsFor(food.nutrients, 100);
  const own = per100[key];
  if (!target || target.kind === 'limit' || !own) return null;

  const grams = roundGrams(gramsFor(target.amount, own), 'up');
  const dayKj = targets.energy_kj!.amount;
  const kj = per100.energy_kj;
  const base = { key, target: target.amount, grams, energy: kj === undefined ? null : { kj: scale(kj, grams), fraction: scale(kj, grams) / dayKj } };

  const maxByAmount = Math.min(dayWeight(food.name, food.category ?? ''), food.density ? food.density * MAX_ML : Infinity);
  const maxByEnergy = kj ? gramsFor(dayKj * MAX_ENERGY_SHARE, kj) : Infinity;
  const edible = Math.min(maxByAmount, maxByEnergy);

  const ceilings = ceilingsFor(per100, profile, targets)
    .map((c) => ({ ...c, grams: gramsFor(c.max, c.per100) }))
    .filter((c) => c.grams < grams)
    .sort((a, b) => a.grams - b.grams);
  const passed = ceilings.map(({ key, kind, max, per100 }): PassedLimit => ({ key, kind, max, amount: scale(per100, grams) }));
  const safe = ceilings.some((c) => c.kind === 'alcohol' && c.grams < edible) ? 0 : roundGrams(Math.min(edible, ...ceilings.map((c) => c.grams)), 'down');
  const share = (g: number, label = `${g} g`): Share | null => (g > 0 ? { label, grams: g, fraction: scale(own, g) / target.amount } : null);

  if (grams > edible) {
    const usual = food.portions.find((p) => p.isDefault && p.grams <= safe);
    return {
      ...base,
      kind: 'too_much',
      reason: grams > maxByAmount ? 'amount' : 'energy',
      limits: passed,
      serving: usual ? share(usual.grams, usual.label) : share(Math.min(100, safe)),
    };
  }
  const [first, ...rest] = passed;
  return first ? { ...base, kind: 'over_limit', limits: [first, ...rest], within: share(safe) } : { ...base, kind: 'realistic' };
}

/** Nutrients with an upper limit that cannot be checked, because this food has no value for them. */
export function uncheckedLimits(food: Pick<FoodDetail, 'nutrients'>, profile: Profile): NutrientKey[] {
  const targets = targetsFor(profile);
  const per100 = amountsFor(food.nutrients, 100);
  return NUTRIENTS.filter(({ key }) => targets[key]?.ul !== undefined && per100[ulKey(key)] === undefined).map(({ key }) => key);
}

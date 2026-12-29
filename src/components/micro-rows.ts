import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import type { Profile } from '@/lib/profile';
import { amountsFor } from '@/lib/serving';
import { qualitiesOf } from '@/lib/totals';
import type { FoodDetail, Quality } from '@/lib/types';
import { ulAmount } from '@/lib/warnings';

export interface MicroRow {
  key: NutrientKey;
  name: string;
  unit: string;
  amount: number | null;
  target: number;
  fraction: number | null;
  quality: Quality | null;
  overUl: boolean;
  missingCount: number;
}

export function microRowsFromAmounts(
  amounts: Partial<Record<NutrientKey, number>>,
  qualities: Partial<Record<NutrientKey, Quality>>,
  profile: Profile,
  missing: Partial<Record<NutrientKey, number>> = {},
): MicroRow[] {
  const targets = targetsFor(profile);
  const rows = orderMicros(profile).map((key): MicroRow => {
    const t = targets[key]!;
    const amount = amounts[key] ?? null;
    const ulValue = ulAmount(key, amounts);
    return {
      key,
      name: NUTRIENT_BY_KEY[key].name,
      unit: NUTRIENT_BY_KEY[key].unit,
      amount,
      target: t.amount,
      fraction: amount === null ? null : amount / t.amount,
      quality: qualities[key] ?? null,
      overUl: ulValue !== undefined && t.ul !== undefined && ulValue > t.ul,
      missingCount: missing[key] ?? 0,
    };
  });
  return [...rows.filter((r) => r.amount !== null), ...rows.filter((r) => r.amount === null)];
}

export function buildMicroRows(food: Pick<FoodDetail, 'nutrients'>, grams: number, profile: Profile): MicroRow[] {
  return microRowsFromAmounts(amountsFor(food.nutrients, grams), qualitiesOf(food.nutrients), profile);
}

const MICRO_GROUPS = [
  { group: 'vitamin', title: 'Vitamins' },
  { group: 'mineral', title: 'Minerals' },
  { group: 'fatty_acid', title: 'Omega-3 fats' },
] as const;

export function groupMicroRows(rows: MicroRow[]) {
  return MICRO_GROUPS.map((g) => ({ ...g, rows: rows.filter((r) => NUTRIENT_BY_KEY[r.key].group === g.group) }));
}

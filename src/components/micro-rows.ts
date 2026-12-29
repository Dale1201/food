import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import type { Profile } from '@/lib/profile';
import { amountsFor } from '@/lib/serving';
import { qualitiesOf, type Totals } from '@/lib/totals';
import type { FoodDetail, Quality } from '@/lib/types';
import { ulAmount } from '@/lib/warnings';

export interface AmountRow {
  key: NutrientKey;
  name: string;
  unit: string;
  amount: number | null;
  quality: Quality | null;
  missingCount: number;
}

export interface MicroRow extends AmountRow {
  target: number;
  fraction: number | null;
  overUl: boolean;
}

const amountRow = (key: NutrientKey, { amounts, qualities, missing }: Totals): AmountRow => ({
  key,
  name: NUTRIENT_BY_KEY[key].name,
  unit: NUTRIENT_BY_KEY[key].unit,
  amount: amounts[key] ?? null,
  quality: qualities[key] ?? null,
  missingCount: missing[key] ?? 0,
});

const OTHER_KEYS: NutrientKey[] = ['trans_fat', 'added_sugars', 'omega6', 'cholesterol', 'caffeine', 'alcohol', 'water'];

export const otherRows = (totals: Totals): AmountRow[] => OTHER_KEYS.map((key) => amountRow(key, totals));

export function microRowsFromAmounts(
  amounts: Partial<Record<NutrientKey, number>>,
  qualities: Partial<Record<NutrientKey, Quality>>,
  profile: Profile,
  missing: Partial<Record<NutrientKey, number>> = {},
): MicroRow[] {
  const targets = targetsFor(profile);
  const rows = orderMicros(profile).map((key): MicroRow => {
    const t = targets[key]!;
    const row = amountRow(key, { amounts, qualities, missing });
    const ulValue = ulAmount(key, amounts);
    return {
      ...row,
      target: t.amount,
      fraction: row.amount === null ? null : row.amount / t.amount,
      overUl: ulValue !== undefined && t.ul !== undefined && ulValue > t.ul,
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

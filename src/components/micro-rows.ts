import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import type { Profile } from '@/lib/profile';
import { amountsFor, scale } from '@/lib/serving';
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
}

export function buildMicroRows(food: Pick<FoodDetail, 'nutrients'>, grams: number, profile: Profile): MicroRow[] {
  const targets = targetsFor(profile);
  const byKey = new Map(food.nutrients.map((n) => [n.key, n]));
  const amounts = amountsFor(food.nutrients, grams);
  const rows = orderMicros(profile).map((key): MicroRow => {
    const n = byKey.get(key);
    const t = targets[key]!;
    const amount = n ? scale(n.per100, grams) : null;
    const ulValue = ulAmount(key, amounts);
    return {
      key,
      name: NUTRIENT_BY_KEY[key].name,
      unit: NUTRIENT_BY_KEY[key].unit,
      amount,
      target: t.amount,
      fraction: amount === null ? null : amount / t.amount,
      quality: n?.quality ?? null,
      overUl: ulValue !== undefined && t.ul !== undefined && ulValue > t.ul,
    };
  });
  return [...rows.filter((r) => r.amount !== null), ...rows.filter((r) => r.amount === null)];
}

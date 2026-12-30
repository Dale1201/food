import { itemGrams, type DayItem } from './day';
import { isNutrientKey, type NutrientKey } from './nutrients';
import { formatAmount } from './format';
import { kcal, scale } from './serving';
import type { FoodDetail, NutrientValue, Quality } from './types';

export interface TotalsEntry {
  grams: number;
  nutrients: NutrientValue[];
}

export interface Totals {
  amounts: Partial<Record<NutrientKey, number>>;
  missing: Partial<Record<NutrientKey, number>>;
  qualities: Partial<Record<NutrientKey, Quality>>;
}

const CERTAINTY: Record<Quality, number> = { measured: 0, official: 1, label: 2, reported: 3, estimated: 4 };

export function qualitiesOf(nutrients: NutrientValue[]): Partial<Record<NutrientKey, Quality>> {
  const out: Partial<Record<NutrientKey, Quality>> = {};
  for (const n of nutrients) if (isNutrientKey(n.key)) out[n.key] = n.quality;
  return out;
}

export function totalsFor(entries: TotalsEntry[]): Totals {
  const amounts: Partial<Record<NutrientKey, number>> = {};
  const present: Partial<Record<NutrientKey, number>> = {};
  const qualities: Partial<Record<NutrientKey, Quality>> = {};
  for (const e of entries) {
    for (const n of e.nutrients) {
      if (!isNutrientKey(n.key)) continue;
      amounts[n.key] = (amounts[n.key] ?? 0) + scale(n.per100, e.grams);
      present[n.key] = (present[n.key] ?? 0) + 1;
      const q = qualities[n.key];
      if (!q || CERTAINTY[n.quality] > CERTAINTY[q]) qualities[n.key] = n.quality;
    }
  }
  const missing: Partial<Record<NutrientKey, number>> = {};
  for (const [k, count] of Object.entries(present) as [NutrientKey, number][]) {
    if (count < entries.length) missing[k] = entries.length - count;
  }
  return { amounts, missing, qualities };
}

export function formatTotal(t: Totals, key: NutrientKey): string {
  const v = t.amounts[key];
  if (v === undefined) return '-';
  return `${t.missing[key] ? '≥ ' : ''}${formatAmount(key === 'energy_kj' ? kcal(v) : v)}`;
}

// Items still loading count as missing data; items whose food is gone are left out.
export function entriesFor(items: DayItem[], getFood: (id: string) => FoodDetail | null | undefined): TotalsEntry[] {
  return items.flatMap((i) => {
    const f = getFood(i.foodId);
    if (f === null) return [];
    return [{ grams: itemGrams(i), nutrients: f?.nutrients ?? [] }];
  });
}

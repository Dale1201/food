import { isNutrientKey, type NutrientKey } from './nutrients';
import type { NutrientValue } from './types';

export const MIN_KJ_FOR_DENSITY = 40;

export function parseGrams(input: string): number | null {
  const s = input.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 5000 ? n : null;
}

export const scale = (per100: number, grams: number) => (per100 * grams) / 100;
export const kcal = (kj: number) => kj / 4.184;
export const kj = (kcal: number) => kcal * 4.184;

export function per100kcal(per100: number, kjPer100: number | undefined): number | null {
  if (kjPer100 === undefined || kjPer100 < MIN_KJ_FOR_DENSITY) return null;
  return (per100 / kcal(kjPer100)) * 100;
}

export function amountsFor(nutrients: NutrientValue[], grams: number): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  for (const n of nutrients) if (isNutrientKey(n.key)) out[n.key] = scale(n.per100, grams);
  return out;
}

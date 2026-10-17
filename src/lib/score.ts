import type { NutrientKey } from './nutrients';
import { referenceTarget } from './nrv';
import { kcal, MIN_KJ_FOR_DENSITY } from './serving';

const POSITIVE: NutrientKey[] = ['protein', 'fibre', 'vit_a', 'vit_c', 'vit_e', 'calcium', 'iron', 'magnesium', 'potassium'];

const REF = Object.fromEntries(POSITIVE.map((k) => [k, referenceTarget(k)!])) as Record<NutrientKey, number>;

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';

export function nrf93(per100: Partial<Record<NutrientKey, number>>): number | null {
  const kj = per100.energy_kj;
  if (kj === undefined || kj < MIN_KJ_FOR_DENSITY) return null;
  const f = 100 / kcal(kj);
  let score = 0;
  for (const k of POSITIVE) score += Math.min(100, (((per100[k] ?? 0) * f) / REF[k]) * 100);
  const sugarShare = per100.added_sugars !== undefined ? per100.added_sugars / 50 : (per100.sugars ?? 0) / 90;
  score -= (((per100.sat_fat ?? 0) * f) / 24) * 100;
  score -= sugarShare * f * 100;
  score -= (((per100.sodium ?? 0) * f) / 2000) * 100;
  return score;
}

export function gradeCutoffs(scores: number[]): number[] {
  const s = [...scores].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => s[Math.floor(q * (s.length - 1))]);
}

export function gradeFor(score: number | null, cutoffs: number[]): Grade | null {
  if (score === null) return null;
  const above = cutoffs.filter((c) => score > c).length;
  return (['E', 'D', 'C', 'B', 'A'] as const)[above];
}

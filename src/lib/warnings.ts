import type { NutrientKey } from './nutrients';
import type { Target, Targets } from './nrv';

export interface Warning {
  key: NutrientKey;
  level: 'high' | 'over_ul';
}

const HIGH_IN: NutrientKey[] = ['sodium', 'sat_fat', 'sugars'];

// The vitamin A upper limit covers preformed retinol only; beta-carotene has none.
const UL_BASIS: Partial<Record<NutrientKey, NutrientKey>> = { vit_a: 'retinol' };

export const ulKey = (key: NutrientKey): NutrientKey => UL_BASIS[key] ?? key;

export function ulAmount(key: NutrientKey, amounts: Partial<Record<NutrientKey, number>>): number | undefined {
  return amounts[ulKey(key)];
}

export function warningsFor(amounts: Partial<Record<NutrientKey, number>>, targets: Targets, highFraction = 1 / 3): Warning[] {
  const out: Warning[] = [];
  for (const k of HIGH_IN) {
    const v = amounts[k];
    const t = targets[k];
    if (v !== undefined && t && v > t.amount * highFraction) out.push({ key: k, level: 'high' });
  }
  for (const [k, t] of Object.entries(targets) as [NutrientKey, Target][]) {
    const v = ulAmount(k, amounts);
    if (t.ul !== undefined && v !== undefined && v > t.ul) out.push({ key: k, level: 'over_ul' });
  }
  return out;
}

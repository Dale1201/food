import type { NutrientKey } from './nutrients';

const LOWER_IS_BETTER = new Set<NutrientKey>(['energy_kj', 'sat_fat', 'trans_fat', 'sugars', 'added_sugars', 'sodium', 'cholesterol', 'alcohol']);
const NEUTRAL = new Set<NutrientKey>(['fat', 'carbs', 'caffeine', 'omega6', 'water']);

export function betterDirection(key: NutrientKey): 'higher' | 'lower' | null {
  if (NEUTRAL.has(key)) return null;
  return LOWER_IS_BETTER.has(key) ? 'lower' : 'higher';
}

export function bestIndex(values: (number | null)[], better: 'higher' | 'lower'): number | null {
  const present = values
    .map((v, i) => [v, i] as const)
    .filter((x): x is readonly [number, number] => x[0] !== null);
  if (present.length < 2) return null;
  present.sort((a, b) => (better === 'higher' ? b[0] - a[0] : a[0] - b[0]));
  return present[0][0] === present[1][0] ? null : present[0][1];
}

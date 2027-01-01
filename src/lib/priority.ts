import { MICRO_KEYS, type NutrientKey } from './nutrients';
import type { Profile } from './profile';

// Base weights follow Australian Health Survey 2011-12 inadequate-intake prevalence for adults.
export const SHORTFALL_WEIGHTS: Record<string, number> = {
  calcium: 90, vit_d: 85, magnesium: 75, zinc: 60, vit_b6: 55, iron: 55, iodine: 55, folate: 50,
  lc_omega3: 50, potassium: 50, vit_a: 45, vit_b12: 40, vit_e: 35, selenium: 35, riboflavin: 30,
  vit_c: 30, thiamin: 25, niacin: 20, vit_k: 20, ala: 20, phosphorus: 15, pantothenic: 10, biotin: 10,
  copper: 10, manganese: 8, chromium: 5, molybdenum: 5,
};

export function priorityWeights(p: Profile): Record<NutrientKey, number> {
  const w = { ...SHORTFALL_WEIGHTS };
  const set = (k: string, v: number) => (w[k] = Math.max(w[k], v));
  const add = (k: string, v: number) => (w[k] = Math.min(100, w[k] + v));

  if (p.sex === 'female' && p.age <= 50) { set('iron', 96); set('folate', 70); }
  if (p.sex === 'female' && p.age > 50) { set('calcium', 99); set('vit_d', 95); }
  if (p.sex === 'male') { set('zinc', 75); set('magnesium', 80); }
  if (p.age <= 18) set('calcium', 99);
  if (p.age > 50) { set('vit_b12', 60); set('vit_b6', 65); add('vit_d', 10); }
  if (p.lifeStage === 'pregnant') { set('folate', 100); set('iodine', 99); set('iron', 98); set('vit_b12', 70); set('lc_omega3', 70); }
  if (p.lifeStage === 'breastfeeding') { set('iodine', 99); set('vit_b12', 70); set('lc_omega3', 70); set('vit_a', 60); }
  if (p.diet === 'vegetarian') { set('vit_b12', 90); add('iron', 15); add('zinc', 15); add('lc_omega3', 15); }
  if (p.diet === 'vegan') { set('vit_b12', 100); add('calcium', 10); add('iodine', 15); add('vit_d', 10); add('iron', 20); add('zinc', 20); add('lc_omega3', 20); }
  return w as Record<NutrientKey, number>;
}

// Ties keep registry order, which lists B12 before iron so vegans see B12 first.
export function orderMicros(p: Profile): NutrientKey[] {
  const w = priorityWeights(p);
  return [...MICRO_KEYS].sort((a, b) => w[b] - w[a] || MICRO_KEYS.indexOf(a) - MICRO_KEYS.indexOf(b));
}

import type { NutrientKey } from './nutrients';
import { DEFAULT_PROFILE, type Profile } from './profile';

export interface Target {
  amount: number;
  kind: 'rdi' | 'ai' | 'limit';
  ul?: number;
}
export type Targets = Partial<Record<NutrientKey, Target>>;

type Bands = [number, number, number, number, number]; // 14-18, 19-30, 31-50, 51-70, 71+
type LifeBands = [number, number, number]; // 14-18, 19-30, 31-50
interface Row {
  kind: 'rdi' | 'ai';
  m: Bands | number;
  f: Bands | number;
  preg: LifeBands | number;
  lact: LifeBands | number;
  ul?: [teen: number, adult: number];
}

// NHMRC/MoH Nutrient Reference Values for Australia and New Zealand, checked against eatforhealth.gov.au.
const NRV: Partial<Record<NutrientKey, Row>> = {
  protein: { kind: 'rdi', m: [65, 64, 64, 64, 81], f: [45, 46, 46, 46, 57], preg: [58, 60, 60], lact: [63, 67, 67] },
  fibre: { kind: 'ai', m: [28, 30, 30, 30, 30], f: [22, 25, 25, 25, 25], preg: [25, 28, 28], lact: [27, 30, 30] },
  vit_a: { kind: 'rdi', m: 900, f: 700, preg: [700, 800, 800], lact: 1100, ul: [2800, 3000] },
  thiamin: { kind: 'rdi', m: 1.2, f: 1.1, preg: 1.4, lact: 1.4 },
  riboflavin: { kind: 'rdi', m: [1.3, 1.3, 1.3, 1.3, 1.6], f: [1.1, 1.1, 1.1, 1.1, 1.3], preg: 1.4, lact: 1.6 },
  niacin: { kind: 'rdi', m: 16, f: 14, preg: 18, lact: 17 },
  pantothenic: { kind: 'ai', m: 6, f: 4, preg: 5, lact: 6 },
  vit_b6: { kind: 'rdi', m: [1.3, 1.3, 1.3, 1.7, 1.7], f: [1.2, 1.3, 1.3, 1.5, 1.5], preg: 1.9, lact: 2.0, ul: [40, 50] },
  biotin: { kind: 'ai', m: 30, f: 25, preg: 30, lact: 35 },
  folate: { kind: 'rdi', m: 400, f: 400, preg: 600, lact: 500 },
  vit_b12: { kind: 'rdi', m: 2.4, f: 2.4, preg: 2.6, lact: 2.8 },
  vit_c: { kind: 'rdi', m: [40, 45, 45, 45, 45], f: [40, 45, 45, 45, 45], preg: [55, 60, 60], lact: [80, 85, 85] },
  vit_d: { kind: 'ai', m: [5, 5, 5, 10, 15], f: [5, 5, 5, 10, 15], preg: 5, lact: 5, ul: [80, 80] },
  vit_e: { kind: 'ai', m: 10, f: [8, 7, 7, 7, 7], preg: [8, 7, 7], lact: [12, 11, 11], ul: [250, 300] },
  vit_k: { kind: 'ai', m: [55, 70, 70, 70, 70], f: [55, 60, 60, 60, 60], preg: 60, lact: 60 },
  calcium: { kind: 'rdi', m: [1300, 1000, 1000, 1000, 1300], f: [1300, 1000, 1000, 1300, 1300], preg: [1300, 1000, 1000], lact: [1300, 1000, 1000], ul: [2500, 2500] },
  iron: { kind: 'rdi', m: [11, 8, 8, 8, 8], f: [15, 18, 18, 8, 8], preg: 27, lact: [10, 9, 9], ul: [45, 45] },
  // Magnesium UL applies to supplements only, so none is set here.
  magnesium: { kind: 'rdi', m: [410, 400, 420, 420, 420], f: [360, 310, 320, 320, 320], preg: [400, 350, 360], lact: [360, 310, 320] },
  phosphorus: { kind: 'rdi', m: [1250, 1000, 1000, 1000, 1000], f: [1250, 1000, 1000, 1000, 1000], preg: [1250, 1000, 1000], lact: [1250, 1000, 1000], ul: [4000, 4000] },
  potassium: { kind: 'ai', m: [3600, 3800, 3800, 3800, 3800], f: [2600, 2800, 2800, 2800, 2800], preg: 2800, lact: 3200 },
  zinc: { kind: 'rdi', m: [13, 14, 14, 14, 14], f: [7, 8, 8, 8, 8], preg: [10, 11, 11], lact: [11, 12, 12], ul: [35, 40] },
  iodine: { kind: 'rdi', m: 150, f: 150, preg: 220, lact: 270, ul: [900, 1100] },
  selenium: { kind: 'rdi', m: 70, f: 60, preg: 65, lact: 75, ul: [400, 400] },
  copper: { kind: 'ai', m: [1.5, 1.7, 1.7, 1.7, 1.7], f: [1.1, 1.2, 1.2, 1.2, 1.2], preg: [1.2, 1.3, 1.3], lact: [1.4, 1.5, 1.5], ul: [8, 10] },
  manganese: { kind: 'ai', m: [3.5, 5.5, 5.5, 5.5, 5.5], f: [3, 5, 5, 5, 5], preg: 5, lact: 5 },
  chromium: { kind: 'ai', m: 35, f: 25, preg: [29, 30, 30], lact: [44, 45, 45] },
  molybdenum: { kind: 'rdi', m: [43, 45, 45, 45, 45], f: [43, 45, 45, 45, 45], preg: 50, lact: 50, ul: [1700, 2000] },
  ala: { kind: 'ai', m: [1.2, 1.3, 1.3, 1.3, 1.3], f: [0.8, 0.8, 0.8, 0.8, 0.8], preg: 1.0, lact: 1.2 },
  lc_omega3: { kind: 'ai', m: [125, 160, 160, 160, 160], f: [85, 90, 90, 90, 90], preg: [110, 115, 115], lact: [140, 145, 145] },
};

// FSANZ %DI label reference values, except sodium (NHMRC suggested dietary target, 2017).
const LIMITS: Partial<Record<NutrientKey, number>> = {
  energy_kj: 8700, fat: 70, sat_fat: 24, carbs: 310, sugars: 90, sodium: 2000,
};

/** Whether the reference amount is a ceiling. */
export const isLimit = (key: NutrientKey) => Object.hasOwn(LIMITS, key);

function band(age: number): number {
  if (age <= 18) return 0;
  if (age <= 30) return 1;
  if (age <= 50) return 2;
  if (age <= 70) return 3;
  return 4;
}

export function targetsFor(p: Profile): Targets {
  const b = band(p.age);
  const out: Targets = {};
  for (const [key, row] of Object.entries(NRV) as [NutrientKey, Row][]) {
    const bySex = p.sex === 'male' ? row.m : row.f;
    let amount = typeof bySex === 'number' ? bySex : bySex[b];
    const life = p.lifeStage === 'pregnant' ? row.preg : p.lifeStage === 'breastfeeding' ? row.lact : null;
    if (life !== null) amount = typeof life === 'number' ? life : life[Math.min(b, 2)];
    const t: Target = { amount, kind: row.kind };
    if (row.ul) t.ul = b === 0 ? row.ul[0] : row.ul[1];
    out[key] = t;
  }
  for (const [key, amount] of Object.entries(LIMITS) as [NutrientKey, number][]) out[key] = { amount, kind: 'limit' };
  return out;
}

const REFERENCE = (() => {
  const m = targetsFor({ ...DEFAULT_PROFILE, age: 40, sex: 'male' });
  const f = targetsFor({ ...DEFAULT_PROFILE, age: 40, sex: 'female' });
  return { m, f };
})();

// Mean of male and female 31-50 targets: a viewer-independent "average adult".
export function referenceTarget(key: NutrientKey): number | undefined {
  const m = REFERENCE.m[key]?.amount;
  const f = REFERENCE.f[key]?.amount;
  return m === undefined || f === undefined ? undefined : (m + f) / 2;
}

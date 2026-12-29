import type { NutrientKey } from '@/lib/nutrients';
import type { EaaGroup, EaaProfile } from '@/lib/protein';

type FieldMap = Record<string, { key: NutrientKey; factor?: number }>;

export function normalizeHeader(h: unknown): string {
  return String(h ?? '').replace(/\s+/g, ' ').trim();
}

export function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const SHARED: FieldMap = {
  'Protein (g)': { key: 'protein' },
  'Available carbohydrate, with sugar alcohols (g)': { key: 'carbs' },
  'Total sugars (g)': { key: 'sugars' },
  'Added sugars (g)': { key: 'added_sugars' },
  'Sodium (Na) (mg)': { key: 'sodium' },
  'Cholesterol (mg)': { key: 'cholesterol' },
  'Caffeine (mg)': { key: 'caffeine' },
  'Alcohol (g)': { key: 'alcohol' },
  'Vitamin A retinol equivalents (ug)': { key: 'vit_a' },
  'Thiamin (B1) (mg)': { key: 'thiamin' },
  'Riboflavin (B2) (mg)': { key: 'riboflavin' },
  'Niacin derived equivalents (mg)': { key: 'niacin' },
  'Pyridoxine (B6) (mg)': { key: 'vit_b6' },
  'Cobalamin (B12) (ug)': { key: 'vit_b12' },
  'Dietary folate equivalents (ug)': { key: 'folate' },
  'Vitamin C (mg)': { key: 'vit_c' },
  'Vitamin D3 equivalents (ug)': { key: 'vit_d' },
  'Vitamin E (mg)': { key: 'vit_e' },
  'Calcium (Ca) (mg)': { key: 'calcium' },
  'Iron (Fe) (mg)': { key: 'iron' },
  'Magnesium (Mg) (mg)': { key: 'magnesium' },
  'Phosphorus (P) (mg)': { key: 'phosphorus' },
  'Potassium (K) (mg)': { key: 'potassium' },
  'Zinc (Zn) (mg)': { key: 'zinc' },
  'Iodine (I) (ug)': { key: 'iodine' },
  'Selenium (Se) (ug)': { key: 'selenium' },
};

export const AFCD_MAP: FieldMap = {
  ...SHARED,
  'Moisture (water) (g)': { key: 'water' },
  'Retinol (preformed vitamin A) (ug)': { key: 'retinol' },
  'Energy with dietary fibre, equated (kJ)': { key: 'energy_kj' },
  'Fat, total (g)': { key: 'fat' },
  'Total saturated fatty acids, equated (g)': { key: 'sat_fat' },
  'Total trans fatty acids, imputed (mg)': { key: 'trans_fat', factor: 0.001 },
  'Total dietary fibre (g)': { key: 'fibre' },
  'Pantothenic acid (B5) (mg)': { key: 'pantothenic' },
  'Biotin (B7) (ug)': { key: 'biotin' },
  'Copper (Cu) (mg)': { key: 'copper' },
  'Manganese (Mn) (mg)': { key: 'manganese' },
  'Chromium (Cr) (ug)': { key: 'chromium' },
  'Molybdenum (Mo) (ug)': { key: 'molybdenum' },
  'C18:3w3 (g)': { key: 'ala' },
  'C18:2w6 (g)': { key: 'omega6' },
  'Total long chain omega 3 fatty acids, equated (mg)': { key: 'lc_omega3' },
};

export const AUSNUT_MAP: FieldMap = {
  ...SHARED,
  'Moisture (g)': { key: 'water' },
  'Preformed vitamin A (retinol) (ug)': { key: 'retinol' },
  'Energy with dietary fibre (kJ)': { key: 'energy_kj' },
  'Total fat (g)': { key: 'fat' },
  'Total saturated fat (g)': { key: 'sat_fat' },
  'Total trans fatty acids (mg)': { key: 'trans_fat', factor: 0.001 },
  'Dietary fibre (g)': { key: 'fibre' },
  'Alpha linolenic acid (g)': { key: 'ala' },
  'Linoleic acid (g)': { key: 'omega6' },
  'Total long chain omega 3 fatty acids (mg)': { key: 'lc_omega3' },
};

export function mapFsanzRow(headers: string[], row: unknown[], map: FieldMap, firstDataCol: number) {
  const mapped: Partial<Record<NutrientKey, number>> = {};
  const raw: Record<string, number> = {};
  for (let i = firstDataCol; i < headers.length; i++) {
    const v = toNum(row[i]);
    if (v === null) continue;
    const h = headers[i];
    const m = map[h];
    if (m) mapped[m.key] = v * (m.factor ?? 1);
    else if (!h.endsWith('(%T)') && !h.endsWith('(mg/gN)')) raw[h] = v;
  }
  return { mapped, raw };
}

const USDA_DIRECT: Record<number, NutrientKey> = {
  1003: 'protein', 1004: 'fat', 1258: 'sat_fat', 1257: 'trans_fat', 2000: 'sugars', 1235: 'added_sugars',
  1079: 'fibre', 1093: 'sodium', 1105: 'retinol', 1253: 'cholesterol', 1057: 'caffeine', 1106: 'vit_a', 1165: 'thiamin',
  1166: 'riboflavin', 1167: 'niacin', 1170: 'pantothenic', 1175: 'vit_b6', 1176: 'biotin', 1178: 'vit_b12',
  1190: 'folate', 1162: 'vit_c', 1114: 'vit_d', 1109: 'vit_e', 1185: 'vit_k', 1087: 'calcium', 1089: 'iron',
  1090: 'magnesium', 1091: 'phosphorus', 1092: 'potassium', 1095: 'zinc', 1100: 'iodine', 1103: 'selenium',
  1098: 'copper', 1101: 'manganese', 1096: 'chromium', 1102: 'molybdenum', 1018: 'alcohol', 1051: 'water',
};

export function mapUsdaNutrients(raw: Map<number, number>): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  for (const [id, key] of Object.entries(USDA_DIRECT)) {
    const v = raw.get(Number(id));
    if (v !== undefined) out[key] = v;
  }
  const kcal = raw.get(1008);
  const kj = raw.get(1062) ?? (kcal !== undefined ? kcal * 4.184 : undefined);
  if (kj !== undefined) out.energy_kj = kj;
  // USDA carbohydrate is "by difference" and includes fibre; AU uses available carbohydrate.
  const carbDiff = raw.get(1005);
  if (carbDiff !== undefined) out.carbs = Math.max(0, carbDiff - (raw.get(1079) ?? 0));
  const ala = raw.get(1404) ?? raw.get(1270);
  if (ala !== undefined) out.ala = ala;
  const omega6 = raw.get(1316) ?? raw.get(1269);
  if (omega6 !== undefined) out.omega6 = omega6;
  const lc = [1278, 1272, 1280].map((id) => raw.get(id)).filter((v): v is number => v !== undefined);
  if (lc.length) out.lc_omega3 = lc.reduce((a, b) => a + b, 0) * 1000;
  return out;
}

const EAA_SOURCES: Record<EaaGroup, { fsanz: string[]; usda: number[] }> = {
  his: { fsanz: ['Histidine (mg)'], usda: [1221] },
  ile: { fsanz: ['Isoleucine (mg)'], usda: [1212] },
  leu: { fsanz: ['Leucine (mg)'], usda: [1213] },
  lys: { fsanz: ['Lysine (mg)'], usda: [1214] },
  saa: { fsanz: ['Methionine (mg)', 'Cystine plus cysteine (mg)'], usda: [1215, 1216] },
  aaa: { fsanz: ['Phenylalanine (mg)', 'Tyrosine (mg)'], usda: [1217, 1218] },
  thr: { fsanz: ['Threonine (mg)'], usda: [1211] },
  trp: { fsanz: ['Tryptophan (mg)'], usda: [1210] },
  val: { fsanz: ['Valine (mg)'], usda: [1219] },
};

function buildProfile(read: (src: { fsanz: string[]; usda: number[] }) => number[] | null, proteinG: number): EaaProfile | null {
  if (!(proteinG > 0)) return null;
  const out = {} as EaaProfile;
  for (const [g, src] of Object.entries(EAA_SOURCES) as [EaaGroup, (typeof EAA_SOURCES)[EaaGroup]][]) {
    const parts = read(src);
    if (!parts) return null;
    out[g] = parts.reduce((a, b) => a + b, 0) / proteinG;
  }
  return out;
}

export function fsanzProfile(raw: Record<string, number>, proteinG: number): EaaProfile | null {
  return buildProfile((s) => (s.fsanz.every((h) => h in raw) ? s.fsanz.map((h) => raw[h]) : null), proteinG);
}

export function usdaProfile(raw: Map<number, number>, proteinG: number): EaaProfile | null {
  return buildProfile((s) => (s.usda.every((id) => raw.has(id)) ? s.usda.map((id) => raw.get(id)! * 1000) : null), proteinG);
}

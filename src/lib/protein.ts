export type EaaGroup = 'his' | 'ile' | 'leu' | 'lys' | 'saa' | 'aaa' | 'thr' | 'trp' | 'val';
export type EaaProfile = Record<EaaGroup, number>;
export type ProteinType = 'complete' | 'incomplete';
export type ProteinBasis = 'amino_acids' | 'food_type' | 'estimated';

// WHO/FAO/UNU 2007 adult scoring pattern, mg amino acid per g protein.
export const EAA_PATTERN: EaaProfile = { his: 15, ile: 30, leu: 59, lys: 45, saa: 22, aaa: 38, thr: 23, trp: 6, val: 39 };

export const EAA_NAMES: Record<EaaGroup, string> = {
  his: 'histidine',
  ile: 'isoleucine',
  leu: 'leucine',
  lys: 'lysine',
  saa: 'methionine',
  aaa: 'phenylalanine',
  thr: 'threonine',
  trp: 'tryptophan',
  val: 'valine',
};

const EAA_GROUPS = Object.keys(EAA_PATTERN) as EaaGroup[];

/** Stored as nine numbers in `EAA_PATTERN` order, to one decimal place. */
export const formatEaaProfile = (profile: EaaProfile) => EAA_GROUPS.map((g) => Number(profile[g].toFixed(1))).join(',');

export function parseEaaProfile(stored: string | null): EaaProfile | null {
  const values = stored?.split(',').map((v) => (v.trim() === '' ? NaN : Number(v)));
  if (values?.length !== EAA_GROUPS.length || !values.every((v) => Number.isFinite(v) && v >= 0)) return null;
  return Object.fromEntries(EAA_GROUPS.map((g, i) => [g, values[i]])) as EaaProfile;
}

export const MIN_PROTEIN_FOR_TYPE = 1;
// Allows for analytical variation between amino acid measurements.
export const COMPLETE_SCORE = 0.9;

export function aminoScore(profile: EaaProfile): { complete: boolean; weakest: EaaGroup; score: number } {
  let weakest: EaaGroup = 'his';
  let score = Infinity;
  for (const g of EAA_GROUPS) {
    const ratio = profile[g] / EAA_PATTERN[g];
    if (ratio < score) {
      score = ratio;
      weakest = g;
    }
  }
  return { complete: score >= COMPLETE_SCORE, weakest, score };
}

/** The amino acid score of foods eaten together, each weighted by the grams of protein it brings. */
export function mixtureScore(parts: { profile: EaaProfile; protein: number }[]) {
  const total = parts.reduce((sum, p) => sum + p.protein, 0);
  const mixed = { ...EAA_PATTERN };
  for (const g of EAA_GROUPS) mixed[g] = parts.reduce((sum, p) => sum + p.profile[g] * p.protein, 0) / total;
  return aminoScore(mixed);
}

const INCOMPLETE_NAME = /gelatin/i;
const COMPLETE_NAME = /\b(quinoa|buckwheat|soy|soya|soybeans?|tofu|tempeh|edamame|amaranth)\b/i;
const COMPLETE_CATEGORY =
  /beef|veal|lamb|mutton|pork|poultry|chicken|turkey|meat|sausage|bacon|\bham\b|delicatessen|offal|liver|kidney|game|kangaroo|fish|seafood|crustacea|mollusc|shellfish|egg|dairy|milk|cheese|yoghurt|yogurt|whey/i;
const MIXED_CATEGORY = /pizza|sandwich|burger|pasta\/noodle|rice based|tacos|savoury pastry|savoury dumplings|sushi|soup|meals, entrees|restaurant|fast foods/i;
// Plant-category foods that name an animal ingredient (or are stuffed/filled) have unknown protein mix.
const MIXED_NAME =
  /chicken|beef|pork|lamb|bacon|\bham\b|sausage|\bmeat\b|cheese|\begg|fish|tuna|salmon|prawn|milk|yoghurt|whey|protein|stuffed|filled|fillings/i;
const INCOMPLETE_CATEGORY =
  /grain|cereal|bread|biscuit|rice|pasta|noodle|flour|legume|pulse|bean|nut|seed|vegetable|fruit|potato|tomato|leaf|root|brassica|onion|pumpkin|mushroom|sprout|squash|carrot|peas|corn|crisps|snack/i;

export const isAnimalCategory = (category: string | null) => category !== null && !/substitute/i.test(category) && COMPLETE_CATEGORY.test(category);

export function typicalProteinType(category: string | null, name: string): ProteinType | null {
  if (INCOMPLETE_NAME.test(name)) return 'incomplete';
  if (COMPLETE_NAME.test(name)) return 'complete';
  if (!category) return null;
  if (/substitute/i.test(category)) return 'incomplete';
  if (COMPLETE_CATEGORY.test(category)) return 'complete';
  if (MIXED_CATEGORY.test(category)) return null;
  if (INCOMPLETE_CATEGORY.test(category)) return MIXED_NAME.test(name) ? null : 'incomplete';
  return null;
}

export function proteinSplit(entries: { protein: number; type: ProteinType | null }[]) {
  const out = { complete: 0, incomplete: 0, unknown: 0 };
  for (const e of entries) out[e.type ?? 'unknown'] += e.protein;
  return out;
}

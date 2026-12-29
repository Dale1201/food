export type Unit = 'kJ' | 'g' | 'mg' | 'ug';
export type NutrientGroup = 'energy' | 'macro' | 'vitamin' | 'mineral' | 'fatty_acid' | 'other';

export interface NutrientDef {
  key: string;
  name: string;
  unit: Unit;
  group: NutrientGroup;
}

export const NUTRIENTS = [
  { key: 'energy_kj', name: 'Energy', unit: 'kJ', group: 'energy' },
  { key: 'protein', name: 'Protein', unit: 'g', group: 'macro' },
  { key: 'fat', name: 'Fat', unit: 'g', group: 'macro' },
  { key: 'sat_fat', name: 'Saturated fat', unit: 'g', group: 'macro' },
  { key: 'trans_fat', name: 'Trans fat', unit: 'g', group: 'macro' },
  { key: 'carbs', name: 'Carbohydrate', unit: 'g', group: 'macro' },
  { key: 'sugars', name: 'Sugars', unit: 'g', group: 'macro' },
  { key: 'added_sugars', name: 'Added sugars', unit: 'g', group: 'macro' },
  { key: 'fibre', name: 'Fibre', unit: 'g', group: 'macro' },
  { key: 'sodium', name: 'Sodium', unit: 'mg', group: 'macro' },
  { key: 'vit_a', name: 'Vitamin A', unit: 'ug', group: 'vitamin' },
  { key: 'thiamin', name: 'Thiamin (B1)', unit: 'mg', group: 'vitamin' },
  { key: 'riboflavin', name: 'Riboflavin (B2)', unit: 'mg', group: 'vitamin' },
  { key: 'niacin', name: 'Niacin (B3)', unit: 'mg', group: 'vitamin' },
  { key: 'pantothenic', name: 'Pantothenic acid (B5)', unit: 'mg', group: 'vitamin' },
  { key: 'vit_b6', name: 'Vitamin B6', unit: 'mg', group: 'vitamin' },
  { key: 'biotin', name: 'Biotin (B7)', unit: 'ug', group: 'vitamin' },
  { key: 'folate', name: 'Folate (B9)', unit: 'ug', group: 'vitamin' },
  { key: 'vit_b12', name: 'Vitamin B12', unit: 'ug', group: 'vitamin' },
  { key: 'vit_c', name: 'Vitamin C', unit: 'mg', group: 'vitamin' },
  { key: 'vit_d', name: 'Vitamin D', unit: 'ug', group: 'vitamin' },
  { key: 'vit_e', name: 'Vitamin E', unit: 'mg', group: 'vitamin' },
  { key: 'vit_k', name: 'Vitamin K', unit: 'ug', group: 'vitamin' },
  { key: 'calcium', name: 'Calcium', unit: 'mg', group: 'mineral' },
  { key: 'iron', name: 'Iron', unit: 'mg', group: 'mineral' },
  { key: 'magnesium', name: 'Magnesium', unit: 'mg', group: 'mineral' },
  { key: 'phosphorus', name: 'Phosphorus', unit: 'mg', group: 'mineral' },
  { key: 'potassium', name: 'Potassium', unit: 'mg', group: 'mineral' },
  { key: 'zinc', name: 'Zinc', unit: 'mg', group: 'mineral' },
  { key: 'iodine', name: 'Iodine', unit: 'ug', group: 'mineral' },
  { key: 'selenium', name: 'Selenium', unit: 'ug', group: 'mineral' },
  { key: 'copper', name: 'Copper', unit: 'mg', group: 'mineral' },
  { key: 'manganese', name: 'Manganese', unit: 'mg', group: 'mineral' },
  { key: 'chromium', name: 'Chromium', unit: 'ug', group: 'mineral' },
  { key: 'molybdenum', name: 'Molybdenum', unit: 'ug', group: 'mineral' },
  { key: 'ala', name: 'Omega-3 ALA', unit: 'g', group: 'fatty_acid' },
  { key: 'lc_omega3', name: 'Omega-3 EPA+DHA+DPA', unit: 'mg', group: 'fatty_acid' },
  { key: 'omega6', name: 'Omega-6 (linoleic acid)', unit: 'g', group: 'other' },
  { key: 'retinol', name: 'Preformed vitamin A (retinol)', unit: 'ug', group: 'other' },
  { key: 'cholesterol', name: 'Cholesterol', unit: 'mg', group: 'other' },
  { key: 'caffeine', name: 'Caffeine', unit: 'mg', group: 'other' },
  { key: 'alcohol', name: 'Alcohol', unit: 'g', group: 'other' },
  { key: 'water', name: 'Water', unit: 'g', group: 'other' },
] as const satisfies readonly NutrientDef[];

export type NutrientKey = (typeof NUTRIENTS)[number]['key'];

export const NUTRIENT_BY_KEY = Object.fromEntries(NUTRIENTS.map((n) => [n.key, n])) as Record<NutrientKey, NutrientDef>;

export const MICRO_KEYS: NutrientKey[] = NUTRIENTS.filter(
  (n) => n.group === 'vitamin' || n.group === 'mineral' || n.group === 'fatty_acid',
).map((n) => n.key);

export function isNutrientKey(k: string): k is NutrientKey {
  return Object.hasOwn(NUTRIENT_BY_KEY, k);
}

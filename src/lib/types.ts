import type { NutrientKey } from './nutrients';
import type { EaaGroup, EaaProfile, ProteinBasis, ProteinType } from './protein';

export type Quality = 'measured' | 'official' | 'label' | 'reported' | 'estimated';
export type FoodKind = 'ingredient' | 'dish' | 'fast_food';
export type Region = 'au' | 'us';
export type FoodSource = 'afcd' | 'ausnut' | 'usda' | 'chain' | 'custom';

export interface Portion {
  label: string;
  grams: number;
  isDefault: boolean;
}

export interface NutrientValue {
  key: NutrientKey | `raw:${string}`;
  per100: number;
  quality: Quality;
}

export interface FoodSummary {
  id: string;
  /** The source's own name. Rules for photos, scores and diets read this one. */
  name: string;
  /** The name to show. */
  plainName: string;
  category: string | null;
  source: FoodSource;
  kind: FoodKind;
  region: Region;
  chain: string | null;
  chainName: string | null;
  grade: string | null;
  score: number | null;
  proteinType: ProteinType | null;
  proteinBasis: ProteinBasis | null;
  weakestAa: EaaGroup | null;
  aminoScore: number | null;
  defaultPortion: Portion | null;
  energyKjPer100: number | null;
  proteinPer100: number | null;
}

export interface Ingredient {
  id: string;
  plainName: string;
  /** Grams that go into 100 g of the finished food, so a recipe rarely adds up to 100. */
  per100: number;
}

export interface FoodDetail extends FoodSummary {
  description: string | null;
  /** Largest amount first. Empty when the source has no recipe. */
  ingredients: Ingredient[];
  /** Measured essential amino acids, mg per g of protein. */
  aminoProfile: EaaProfile | null;
  sourceUrl: string | null;
  estimateRef: { id: string | null; name: string; url: string | null } | null;
  nutrients: NutrientValue[];
  portions: Portion[];
  /** Grams per mL as spooned or poured, air gaps included. */
  density: number | null;
}

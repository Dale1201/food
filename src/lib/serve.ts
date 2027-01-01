import type { FoodGroup } from './food-group';

interface Serve {
  grams: number;
  /** Also caps the serve, so dried and concentrated foods get a smaller one. */
  kj?: number;
}

// Standard serves from the Australian Dietary Guidelines, with these exceptions, which are closer to what people put on a plate:
// two serves of vegetables that are not leaves, a whole potato, a tablespoon of oil, and a generous pinch of seasoning.
const SERVES: Record<FoodGroup, Serve> = {
  vegetable: { grams: 150, kj: 350 },
  potato: { grams: 150, kj: 500 },
  fruit: { grams: 150, kj: 350 },
  sweetened_fruit: { grams: 150, kj: 350 },
  juice: { grams: 125 },
  wholegrain: { grams: 120, kj: 500 },
  grain: { grams: 120, kj: 500 },
  legume: { grams: 150, kj: 600 },
  nut: { grams: 30 },
  seafood: { grams: 100, kj: 1000 },
  egg: { grams: 120, kj: 700 },
  poultry: { grams: 80 },
  red_meat: { grams: 65 },
  processed_meat: { grams: 50 },
  dairy: { grams: 250, kj: 700 },
  sweetened_dairy: { grams: 250, kj: 700 },
  oil: { grams: 14 },
  olive_oil: { grams: 14 },
  yoghurt: { grams: 200, kj: 700 },
  plant_milk: { grams: 250, kj: 700 },
  seasoning: { grams: 10, kj: 65 },
};

/** Foods people use less of than their group suggests. The first match counts. */
const SMALLER: { category?: RegExp; name?: RegExp; grams: number }[] = [
  { name: /\b(baking powder|baking soda|leavening agents)\b/i, grams: 5 },
  { name: /^(oil|margarine)\b/i, grams: 14 },
  {
    name: /^(?!.*\b(toast|bread|on soy|cheese|milk|bar|roll|crispbread|cereal)\b).*\b(bran, (unprocessed|crude)|wheat germ|chia|linseed|flaxseed|poppy|seeds?, (sesame|hemp)|tahini|psyllium|wattle seed|yeast,.*\b(dry|dried|compressed)|lecithin|cocoa powder|cocoa, dry powder|baobab|maca)\b/i,
    grams: 15,
  },
  { category: /^(yeast extracts|stock cubes|essences|vegetable and meat extracts|dry gravy|chemical raising|gelatine|other additives|intense sweeteners)/i, grams: 5 },
  { name: /^(yeast extract|soup, (beef|chicken) broth.*cubes?|gravy.*dry|vanilla (extract|essence|bean))/i, grams: 5 },
  { name: /\b(soy sauce|tamari|fish sauce|oyster sauce|worcestershire|hot pepper sauce|tabasco|wasabi|capers|miso|paste, soybean|shrimp paste|paste, shrimp|anchov(y|ies),.*canned|fish roe|caviar)\b/i, grams: 15 },
  { category: /^(vinegar|savoury sauces|mayonnaise|vinaigrette|honey|sugar$|jams|sweet spreads|toppings|butter|cream|dairy blend|frostings|savoury pastes)/i, name: /^(?!sauce, (pasta|white|cheese)|pasta|curry|salsa, tomato|.*homemade)/i, grams: 20 },
  { name: /tomato(es)?\b.*\b(paste|concentrate)|^(catsup|ketchup)|^(sauce|gravy|salad dressing|mustard(?! (greens|cabbage|spinach))|relish)(?!.*(pasta|marinara|spaghetti))/i, grams: 20 },
  { category: /^(vegetable-based pickles|fruit-based pickles)/i, grams: 30 },
  { name: /\b(pickled|pickles?|sauerkraut)\b|^olives?\b(?! (garden|loaf))/i, grams: 30 },
  { category: /^(dairy based dips|vegetable based dips|legume based dips|other dips)/i, grams: 40 },
  { name: /\bhumm?us\b/i, grams: 40 },
  { name: /^cheese\b(?!.*(cottage|ricotta)| fruit)/i, grams: 40 },
  { name: /^cheese\b(?! fruit)/i, grams: 120 },
  { category: /^(leaf vegetables)/i, name: /\braw\b|lettuce/i, grams: 75 },
  { name: /^(lettuce|spinach|kale|watercress|arugula|rocket|endive|silverbeet|chard|.*(leaves|greens)).*\braw\b/i, grams: 75 },
  { category: /^(sport and protein, dry|supplementary and medical foods dry|meal replacement and similar dry|fibre supp)/i, grams: 30 },
];

// Treats, drinks and mixed dishes are compared at 600 kJ, the guidelines' serve for a treat and about one can of soft drink.
// A whole meal would always look worse than a snack on sodium and better on vitamins, only because it is bigger.
const OTHER: Serve = { grams: 375, kj: 600 };

const RAW_MEAT: Partial<Record<FoodGroup, number>> = { red_meat: 95, poultry: 100, seafood: 115 };

export interface UsualServe {
  grams: number;
  /** Size compared with a standard serve of the group, from 0 to 1. */
  share: number;
}

/** What people eat of a food at one time. */
export function usualServe(group: FoodGroup | null, name: string, category: string | null, kjPer100: number): UsualServe {
  const { grams, kj } = group ? SERVES[group] : OTHER;
  const raw = group && /\braw\b/i.test(name) ? RAW_MEAT[group] : undefined;
  const standard = Math.min(raw ?? grams, kj === undefined ? Infinity : (kj / kjPer100) * 100);
  const smaller = SMALLER.find((s) => (!s.category || s.category.test(category ?? '')) && (!s.name || s.name.test(name)));
  if (!smaller || smaller.grams >= standard) return { grams: standard, share: 1 };
  const isNormalServe = group === 'dairy' || group === 'yoghurt' || /\braw\b/i.test(name);
  return { grams: smaller.grams, share: isNormalServe ? 1 : smaller.grams / standard };
}

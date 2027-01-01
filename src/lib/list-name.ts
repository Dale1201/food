import type { FoodGroup } from './food-group';

const NOT_A_MEAL =
  /^(infant|toddler|baby foods|supplementary|meal replacement|sport and protein|fibre supp|other additives|intense sweet|chemical raising|stock cubes|yeast|wild |insects|reptiles|american indian|biscuit and bar meal|cereal flours|dry |fortified dry|unfortified dry|essences|herbs|spices|tea powders)/i;
const INGREDIENT = /\b(flours?|powder|granules|uncooked|isolate|concentrate|protein, soy|meat extender|not further defined|flesh & organs|dehydrated|dry mix|lecithin|textured|hulled, dry|splits|drained solids only|almond meal|meat & organs|deep fried|for use in)\b/i;
const COOKED = /cooked|boiled|baked|grilled|roasted|fried|steamed|canned|poached|casseroled|sashimi|smoked/i;
const EATEN_COOKED: (FoodGroup | null)[] = ['seafood', 'poultry', 'red_meat', 'egg', 'potato', 'legume'];

/** Words that only say what kind of food it is, so the next part of the name has to tell foods apart. */
const KIND = /^(fish|fin fish|nuts?|seeds?|beans?|cheese|oil|juice|bread|breakfast cereal|beef|lamb|pork|veal|chicken|mixed|soup|salad|crustaceans|mollusks|spread|meat|cereals ready-to-eat|milk|dip|flour)$/i;

/**
 * What the list of healthiest foods calls a food, so that raw, steamed and baked snapper take one row.
 * Null for what nobody eats as it is, such as flour, dried beans and infant formula.
 */
export function listName(category: string | null, name: string, group: FoodGroup | null): string | null {
  if (NOT_A_MEAL.test(category ?? '') || INGREDIENT.test(name) || group === 'seasoning') return null;
  if (EATEN_COOKED.includes(group) && /\b(raw|dried|dry)\b/i.test(name) && !COOKED.test(name)) return null;
  const parts = name.toLowerCase().replace(/\([^)]*\)/g, '').split(',').map((p) => p.trim()).filter(Boolean);
  return parts.slice(0, KIND.test(parts[0]) ? 2 : 1).join(', ');
}

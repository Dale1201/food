import type { FoodKind } from '@/lib/types';

const DISH_CATEGORY =
  /dish|prepared (at home|outside the home)|^pizza|^burgers|^sandwiches|^sushi|^salads|^soup, homemade|^tacos|^savoury pastry|^stuffed vegetables|^savoury dumplings/i;

export function fsanzKind(category: string | null, derivation: string): FoodKind {
  if (category) return DISH_CATEGORY.test(category) ? 'dish' : 'ingredient';
  return derivation === 'Recipe' ? 'dish' : 'ingredient';
}

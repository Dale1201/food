import { normalizeHeader, toNum } from './maps';
import { headerRow } from './xlsx';

export interface Recipe {
  weightChangePct: number;
  ingredients: { key: string; grams: number }[];
}

/** Grams of each ingredient that go into 100 g of the finished food. */
export function per100gFinished({ weightChangePct, ingredients }: Recipe): { key: string; per100: number }[] {
  const finished = ingredients.reduce((sum, i) => sum + i.grams, 0) * (1 + weightChangePct / 100);
  return ingredients.map(({ key, grams }) => ({ key, per100: (grams / finished) * 100 }));
}

/** Reads the AFCD or AUSNUT recipe sheet, one row per ingredient, into recipes by Public Food Key. */
export function readRecipes(rows: unknown[][], firstHeader: string): Map<string, Recipe> {
  const head = headerRow(rows, firstHeader);
  const headers = rows[head].map((h) => normalizeHeader(h).toLowerCase());
  const column = (name: string) => {
    const i = headers.indexOf(name);
    if (i < 0) throw new Error(`Recipe column "${name}" not found`);
    return i;
  };
  const food = column('public food key');
  const change = column('total weight change (%)');
  const ingredient = column('ingredient public food key');
  const weight = column('ingredient weight (g)');
  const recipes = new Map<string, Recipe>();
  for (const r of rows.slice(head + 1)) {
    if (!r[food]) continue;
    const key = String(r[food]);
    const weightChangePct = toNum(r[change]);
    const grams = toNum(r[weight]);
    if (weightChangePct === null || grams === null || !r[ingredient]) throw new Error(`Incomplete recipe row for ${key}`);
    const recipe = recipes.get(key) ?? { weightChangePct, ingredients: [] };
    recipe.ingredients.push({ key: String(r[ingredient]), grams });
    recipes.set(key, recipe);
  }
  return recipes;
}

const MAX_DENSITY_SPREAD = 1.25;

// Densities that disagree this much describe different forms of a food, such as shelled and in the shell.
export function agreedDensity(list: number[]): number | null {
  if (!list.length || Math.max(...list) / Math.min(...list) > MAX_DENSITY_SPREAD) return null;
  return list.reduce((a, b) => a + b, 0) / list.length;
}

const US_ML: [RegExp, number][] = [
  [/^cups?\b/i, 236.6],
  [/^fl oz\b/i, 29.57],
  [/^(tbsp|tablespoons?)\b/i, 14.79],
  [/^(tsp|teaspoons?)\b/i, 4.93],
];

// Spoon weights are rounded too coarsely to use when there is a cup or fluid ounce.
export function usDensity(list: { amount: number; desc: string; grams: number }[]): number | null {
  const densities = (units: typeof US_ML) =>
    list.flatMap((m) => {
      const ml = units.find(([unit]) => unit.test(m.desc))?.[1];
      return ml && m.amount > 0 ? [m.grams / (m.amount * ml)] : [];
    });
  const big = densities(US_ML.slice(0, 2));
  return agreedDensity(big.length ? big : densities(US_ML.slice(2)));
}

const SOLID_PREFERRED = ['serve', 'piece', 'slice', 'medium', 'regular'];
const LIQUID_PREFERRED = ['cup', 'glass', 'serve'];
const MIN_DEFAULT_GRAMS = 20;
const MAX_DEFAULT_GRAMS = 500;

export function isLiquidCategory(category: string | null): boolean {
  if (!category || /powder|dry|concentrate/i.test(category)) return false;
  return /milk|juice|drink|beverage|water|soup|coffee|tea|cordial|beer|wine|cider|shake|smoothie|yoghurt, drinks/i.test(category);
}

export function defaultMeasureIndex(list: { grams: number; d1: string }[], liquid: boolean): number | null {
  const usable = list.map((m, i) => ({ ...m, i })).filter((m) => m.grams >= MIN_DEFAULT_GRAMS && m.grams <= MAX_DEFAULT_GRAMS);
  for (const p of liquid ? LIQUID_PREFERRED : SOLID_PREFERRED) {
    const hit = usable.find((m) => m.d1 === p);
    if (hit) return hit.i;
  }
  const candidates = liquid ? usable : usable.filter((m) => m.d1 !== 'cup');
  if (!candidates.length) return null;
  const dist = (g: number) => Math.abs(Math.log(g / 100));
  return candidates.reduce((best, m) => (dist(m.grams) < dist(best.grams) ? m : best)).i;
}

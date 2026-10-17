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

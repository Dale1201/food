export function formatAmount(v: number): string {
  if (v === 0) return '0';
  if (v < 1) return String(Number(v.toPrecision(2)));
  if (v < 10) return v.toFixed(1).replace(/\.0$/, '');
  return Math.round(v).toLocaleString('en-AU');
}

export function formatPct(fraction: number): string {
  const pct = fraction * 100;
  return pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
}

export function formatUnit(unit: string): string {
  return unit === 'ug' ? 'µg' : unit;
}

/** A nutrient name inside a sentence: "Vitamin B12" becomes "vitamin B12". */
export const inSentence = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

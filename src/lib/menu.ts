import type { NutrientValue } from './types';

export function macroSource(nutrients: Pick<NutrientValue, 'key' | 'quality'>[]): string {
  const official = nutrients.some((n) => n.key === 'energy_kj' && n.quality === 'official');
  return official ? "Macros from the chain's official nutrition guide." : 'Macros from a 3rd-party nutrition database.';
}

export function menuSummary({ count, official }: { count: number; official: number }): string {
  const source = official === 0 ? '3rd-party' : official === count ? 'official' : `${official} official`;
  return `${count} items · ${source}`;
}

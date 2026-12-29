export const LIMIT_KEYS = ['kcal', 'protein', 'sodium'] as const;
export type LimitKey = (typeof LIMIT_KEYS)[number];

export const FAST_FOOD_SORTS = ['sodium', 'protein', 'kcal', 'density'] as const;
export type FastFoodSort = (typeof FAST_FOOD_SORTS)[number];
export const DEFAULT_SORT: FastFoodSort = 'sodium';

/** Amounts per serve: at most this much energy and sodium, at least this much protein. An unset filter is absent. */
export type FastFoodFilters = Partial<Record<LimitKey, number>> & { chain?: string; sort?: FastFoodSort };

const MAX: Record<LimitKey, number> = { kcal: 9999, protein: 999, sodium: 99999 };

export function parseLimit(key: LimitKey, input: string): number | null {
  const s = input.trim();
  return /^\d+(\.\d+)?$/.test(s) ? Math.min(MAX[key], Number(s)) : null;
}

export function parseFastFoodFilters(params: Pick<URLSearchParams, 'get'>, chains: readonly string[]): FastFoodFilters {
  const filters: FastFoodFilters = {};
  for (const key of LIMIT_KEYS) {
    const limit = parseLimit(key, params.get(key) ?? '');
    if (limit !== null) filters[key] = limit;
  }
  const chain = chains.find((c) => c === params.get('chain'));
  if (chain) filters.chain = chain;
  const sort = FAST_FOOD_SORTS.find((s) => s === params.get('sort'));
  if (sort) filters.sort = sort;
  return filters;
}

export const hasFilters = (f: FastFoodFilters) => Object.values(f).some((v) => v !== undefined);

export function fastFoodHref(f: FastFoodFilters): string {
  const params = new URLSearchParams();
  for (const key of [...LIMIT_KEYS, 'chain', 'sort'] as const) if (f[key] !== undefined) params.set(key, String(f[key]));
  const query = params.toString();
  return query ? `/chains?${query}` : '/chains';
}

/**
 * Which size of an item to show when several fit. A bigger size always has more protein, so without an
 * upper limit "most protein" would only rank whole pizzas and family boxes.
 */
export const sizeRule = ({ kcal, sodium, sort }: FastFoodFilters): 'usual' | 'largest' =>
  sort === 'protein' && (kcal !== undefined || sodium !== undefined) ? 'largest' : 'usual';

/** Each way to drop a single limit or the chain, for when nothing fits them all. */
export function relaxations(f: FastFoodFilters): { dropped: LimitKey | 'chain'; filters: FastFoodFilters }[] {
  return ([...LIMIT_KEYS, 'chain'] as const)
    .filter((key) => f[key] !== undefined)
    .map((dropped) => ({ dropped, filters: { ...f, [dropped]: undefined } }));
}

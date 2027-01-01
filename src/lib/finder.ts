import { describeCondition, formatConditions, parseConditions, SOURCE_SHARE, type Condition } from './conditions';
import type { Db } from './db';
import { referenceTarget } from './nrv';
import { isNutrientKey, type NutrientKey } from './nutrients';
import type { ProteinType } from './protein';
import { FINDER_LIMIT, findBestOverall, findHigh, type Basis, type FinderRow } from './queries';
import type { FoodKind, Region } from './types';

const BASES: Basis[] = ['100kcal', '100g', 'serve'];
const KINDS: FoodKind[] = ['ingredient', 'dish', 'fast_food'];

type Ranking = { by: 'overall'; mixed: boolean } | { by: 'nutrient'; key: NutrientKey; proteinType?: ProteinType; sort: 'amount' | 'score'; minValue: number };

export interface FinderFilters {
  ranking: Ranking;
  basis: Basis;
  kind?: FoodKind;
  region?: Region;
  conditions: Condition[];
  limit: number;
}

/** Changes to the finder's URL parameters. An empty value removes the parameter. */
export type FinderPatch = Partial<Record<'n' | 'b' | 's' | 'k' | 'r' | 'c' | 'l', string>>;

export function patchParams(params: URLSearchParams, patch: FinderPatch): URLSearchParams {
  const next = new URLSearchParams(params);
  // Any other change makes a different list, which starts at its usual length.
  next.delete('l');
  for (const [k, v] of Object.entries(patch)) {
    if (v) next.set(k, v);
    else next.delete(k);
  }
  return next;
}

function parseRanking(params: URLSearchParams): Ranking {
  const n = params.get('n') ?? '';
  const proteinType = n === 'protein_complete' ? 'complete' : n === 'protein_incomplete' ? 'incomplete' : undefined;
  const key = proteinType ? 'protein' : n;
  if (!isNutrientKey(key) || key === 'energy_kj') return { by: 'overall', mixed: params.get('s') !== 'all' };
  const sort = params.get('s') === 'score' ? 'score' : 'amount';
  return { by: 'nutrient', key, proteinType, sort, minValue: sort === 'score' ? (referenceTarget(key) ?? 0) * SOURCE_SHARE : 0 };
}

function parseLimit(l: string | null): number {
  return l && /^\d{1,5}$/.test(l) ? Math.max(FINDER_LIMIT, Number(l)) : FINDER_LIMIT;
}

export function parseFinder(params: URLSearchParams): FinderFilters {
  const kind = KINDS.find((k) => k === params.get('k'));
  const r = params.get('r');
  return {
    ranking: parseRanking(params),
    basis: BASES.find((b) => b === params.get('b')) ?? '100kcal',
    kind,
    region: kind === 'fast_food' ? 'au' : r === 'all' ? undefined : r === 'us' ? 'us' : 'au',
    conditions: parseConditions(params.get('c')),
    limit: parseLimit(params.get('l')),
  };
}

export function findFoods(db: Db, { ranking, ...filters }: FinderFilters): FinderRow[] {
  return ranking.by === 'overall' ? findBestOverall(db, ranking.mixed ? { ...filters, mixed: true, limit: FINDER_LIMIT } : filters) : findHigh(db, { ...filters, ...ranking });
}

/** The change that lists more foods, or null when the list is already complete. */
export function showMore(db: Db, filters: FinderFilters): FinderPatch | null {
  const { limit, ranking } = filters;
  if (ranking.by === 'overall' && ranking.mixed) return null;
  return findFoods(db, { ...filters, limit: limit + 1 }).length > limit ? { l: String(limit + FINDER_LIMIT) } : null;
}

export interface Loosening {
  label: string;
  patch: FinderPatch;
  /** How many foods it would list, up to the list's limit. */
  count: number;
}

/** Single changes that would fill an empty list, or clearing every condition when no single change is enough. */
export function loosenings(db: Db, params: URLSearchParams): Loosening[] {
  const { conditions, kind, region, ranking } = parseFinder(params);
  const counted = (changes: Omit<Loosening, 'count'>[]) =>
    changes.map((c) => ({ ...c, count: findFoods(db, parseFinder(patchParams(params, c.patch))).length })).filter((c) => c.count > 0);
  const single = counted([
    ...conditions.map((c) => ({ label: `Remove "${describeCondition(c)}"`, patch: { c: formatConditions(conditions.filter((x) => x !== c)) } })),
    ...(kind ? [{ label: 'Show all kinds of food', patch: { k: '' } }] : []),
    ...(region && kind !== 'fast_food' ? [{ label: region === 'au' ? 'Include US data' : 'Include Australian data', patch: { r: 'all' } }] : []),
    ...(ranking.by === 'nutrient' && ranking.minValue > 0 ? [{ label: 'Sort by amount', patch: { s: '' } }] : []),
  ]);
  if (single.length || conditions.length < 2) return single;
  return counted([{ label: 'Remove all conditions', patch: { c: '' } }]);
}

export const formatCount = (count: number) => (count >= FINDER_LIMIT ? `${FINDER_LIMIT}+ foods` : `${count} food${count === 1 ? '' : 's'}`);

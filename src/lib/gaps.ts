import type { ItemPortion } from './day';
import type { GapFoodKind } from './gap-foods';
import type { Goals } from './goals';
import { targetsFor, type Targets } from './nrv';
import { MICRO_KEYS, type NutrientKey } from './nutrients';
import { priorityWeights } from './priority';
import type { Profile } from './profile';
import { kj } from './serving';
import type { Totals } from './totals';
import type { Quality } from './types';
import { ulAmount } from './warnings';

export type Amounts = Partial<Record<NutrientKey, number>>;

export interface Gap {
  key: NutrientKey;
  /** Share of the target eaten, below 1. With `partial`, at least this much. */
  fraction: number;
  target: number;
  partial: boolean;
  quality: Quality;
  weight: number;
}

export interface Gaps {
  gaps: Gap[];
  /** Nutrients that no food today has data for, so nobody knows whether they are short. */
  unknown: NutrientKey[];
}

export interface Candidate {
  id: string;
  plainName: string;
  kind: GapFoodKind;
  portion: ItemPortion;
  /** Measured amounts in the serve. */
  amounts: Amounts;
}

export interface Fill {
  key: NutrientKey;
  from: number;
  to: number;
  partial: boolean;
  quality: Quality;
}

export interface Suggestion {
  food: Candidate;
  fills: Fill[];
}

const GAP_KEYS: NutrientKey[] = ['fibre', 'protein', ...MICRO_KEYS];
/** At 99.5% the page would already show 100%. */
const MET = 0.995;

/** `count` is the number of foods in the totals. */
export function findGaps(totals: Totals, count: number, profile: Profile, goals: Goals): Gaps {
  const targets = targetsFor(profile);
  // `priorityWeights` covers vitamins and minerals only. A protein goal says that protein matters to this person.
  const weights = { ...priorityWeights(profile), fibre: 70, protein: goals.protein === undefined ? 40 : 90 };
  const gaps: Gap[] = [];
  const unknown: NutrientKey[] = [];
  for (const key of GAP_KEYS) {
    const target = (key === 'protein' ? goals.protein : undefined) ?? targets[key]?.amount;
    const amount = totals.amounts[key];
    if (target === undefined) continue;
    if (amount === undefined) {
      unknown.push(key);
      continue;
    }
    const fraction = amount / target;
    const missing = totals.missing[key] ?? 0;
    // The fewer foods have data, the less the gap can be trusted.
    const weight = (weights[key] / 100) * (1 - missing / count);
    if (fraction < MET) gaps.push({ key, fraction, target, partial: missing > 0, quality: totals.qualities[key] ?? 'measured', weight });
  }
  return { gaps: gaps.sort((a, b) => b.weight * (1 - b.fraction) - a.weight * (1 - a.fraction)), unknown };
}

const CEILINGS: NutrientKey[] = ['sodium', 'sat_fat', 'sugars'];
/** Share of a daily limit that a serve may add once the day is over it. */
const SMALL_SHARE = 0.1;
/** What a serve may still add when a goal is used up, so a light food can fill a gap. */
export const LIGHT_SERVE_KCAL = 60;
const LIGHT_SERVE = { energy_kj: kj(LIGHT_SERVE_KCAL), carbs: 10, fat: 3 };
const REFERENCE_DAY_KJ = 8700;
/** Score lost for a serve with a whole day of energy. An average food fills about this much. */
const ENERGY_COST = 3;
const MIN_FILL = 0.05;
const MIN_SCORE = 0.02;
const SHOWN_FILLS = 3;

export interface DayContext {
  eaten: Amounts;
  gaps: Gap[];
  targets: Targets;
  goals: Goals;
}

/** Whether the serve keeps the day within its goals, daily limits and upper limits. */
export function fitsDay({ eaten, targets, goals }: Omit<DayContext, 'gaps'>, serve: Amounts): boolean {
  for (const key of ['energy_kj', 'carbs', 'fat'] as const) {
    const goal = goals[key];
    if (goal !== undefined && (serve[key] ?? 0) > Math.max(goal - (eaten[key] ?? 0), LIGHT_SERVE[key])) return false;
  }
  for (const key of CEILINGS) {
    const limit = targets[key]?.amount;
    const added = serve[key] ?? 0;
    if (limit !== undefined && (eaten[key] ?? 0) + added > limit && added > limit * SMALL_SHARE) return false;
  }
  for (const key of Object.keys(targets) as NutrientKey[]) {
    const ul = targets[key]?.ul;
    if (ul === undefined) continue;
    const before = ulAmount(key, eaten) ?? 0;
    const added = ulAmount(key, serve) ?? 0;
    if (before + added > ul && (before <= ul || added > ul * 0.02)) return false;
  }
  return true;
}

const filled = (gap: Gap, serve: Amounts) => Math.min((serve[gap.key] ?? 0) / gap.target, 1 - gap.fraction);

function scoreServe(gaps: Gap[], serve: Amounts): number {
  const fill = gaps.reduce((sum, g) => sum + g.weight * filled(g, serve), 0);
  return fill - (ENERGY_COST * (serve.energy_kj ?? 0)) / REFERENCE_DAY_KJ;
}

/** Halves the worth of what `serve` covers, so the next pick covers something else. */
const discount = (gaps: Gap[], serve: Amounts) => gaps.map((g) => ({ ...g, weight: g.weight * (1 - (0.5 * filled(g, serve)) / (1 - g.fraction)) }));

function fillsOf(gaps: Gap[], serve: Amounts): Fill[] {
  return gaps
    .filter((g) => filled(g, serve) >= Math.min(MIN_FILL, 1 - g.fraction))
    .sort((a, b) => b.weight * filled(b, serve) - a.weight * filled(a, serve))
    .slice(0, SHOWN_FILLS)
    .map((g) => ({ key: g.key, from: g.fraction, to: g.fraction + serve[g.key]! / g.target, partial: g.partial, quality: g.quality }));
}

/**
 * Picks up to `count` foods of different kinds, skipping kinds the day already has.
 * Foods in `shown` keep their place while they are still worth it, so the list does not reshuffle after each change.
 */
export function suggestFoods(day: DayContext, candidates: Candidate[], eatenIds: ReadonlySet<string>, shown: string[] = [], count = 5): Suggestion[] {
  const kinds = new Set(candidates.filter((c) => eatenIds.has(c.id)).map((c) => c.kind));
  const pool = candidates.filter(
    (c) => !kinds.has(c.kind) && fitsDay(day, c.amounts) && scoreServe(day.gaps, c.amounts) >= MIN_SCORE && fillsOf(day.gaps, c.amounts).length > 0,
  );
  const best = Math.max(0, ...pool.map((c) => scoreServe(day.gaps, c.amounts)));
  const slots: (Candidate | undefined)[] = Array.from({ length: count }, (_, i) =>
    pool.find((c) => c.id === shown[i] && scoreServe(day.gaps, c.amounts) >= best / 3),
  );
  let gaps = slots.reduce((left, c) => (c ? discount(left, c.amounts) : left), day.gaps);
  const used = new Set(slots.map((c) => c?.kind));
  for (const [i, slot] of slots.entries()) {
    if (slot) continue;
    const [next] = pool
      .filter((c) => !used.has(c.kind))
      .map((food) => ({ food, score: scoreServe(gaps, food.amounts) }))
      .sort((a, b) => b.score - a.score);
    if (!next || next.score < MIN_SCORE) continue;
    slots[i] = next.food;
    used.add(next.food.kind);
    gaps = discount(gaps, next.food.amounts);
  }
  return slots.flatMap((food) => (food ? [{ food, fills: fillsOf(day.gaps, food.amounts) }] : []));
}

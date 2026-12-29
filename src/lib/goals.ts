import type { NutrientKey } from './nutrients';
import type { LifeStage, Profile } from './profile';
import { kcal, kj } from './serving';
import { totalsFor, type TotalsEntry } from './totals';
import type { Quality } from './types';

export const GOAL_KEYS = ['energy_kj', 'protein', 'carbs', 'fat'] as const satisfies readonly NutrientKey[];
export type GoalKey = (typeof GOAL_KEYS)[number];
export type Goals = Partial<Record<GoalKey, number>>;

const MAX: Record<GoalKey, number> = { energy_kj: kj(10000), protein: 1000, carbs: 2000, fat: 1000 };

export function parseGoals(raw: unknown): Goals {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const goals: Goals = {};
  for (const key of GOAL_KEYS) {
    const v = o[key];
    if (typeof v === 'number' && v > 0 && v <= MAX[key]) goals[key] = v;
  }
  return goals;
}

/** People read and type energy in kcal; the stored amount is in kJ. */
export const shownAmount = (key: NutrientKey, stored: number) => (key === 'energy_kj' ? kcal(stored) : stored);

export function parseGoalInput(key: GoalKey, input: string): number | null {
  const s = input.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s));
  return n > 0 ? Math.min(MAX[key], Math.round(key === 'energy_kj' ? kj(n) : n)) : null;
}

/** Energy amounts are in kcal, the rest in grams. */
export type GoalProgress = { key: GoalKey; goal: number } & (
  | { kind: 'no_data' }
  | {
      kind: 'left' | 'over';
      eaten: number;
      /** How much is left or over. With `partial`, at most this much left or at least this much over. */
      amount: number;
      partial: boolean;
      fraction: number;
      quality: Quality;
    }
);

export function goalProgress(goals: Goals, entries: TotalsEntry[]): GoalProgress[] {
  const totals = totalsFor(entries);
  return GOAL_KEYS.flatMap((key): GoalProgress[] => {
    const stored = goals[key];
    if (stored === undefined) return [];
    const goal = Math.round(shownAmount(key, stored));
    const total = entries.length ? totals.amounts[key] : 0;
    if (total === undefined) return [{ kind: 'no_data', key, goal }];
    const eaten = Math.round(shownAmount(key, total));
    const left = goal - eaten;
    return [
      {
        kind: left < 0 ? 'over' : 'left',
        key,
        goal,
        eaten,
        amount: Math.abs(left),
        partial: !!totals.missing[key],
        fraction: total / stored,
        quality: totals.qualities[key] ?? 'measured',
      },
    ];
  });
}

export const ACTIVITY_FACTOR = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 } as const;
export type Activity = keyof typeof ACTIVITY_FACTOR;
export const ACTIVITIES = Object.keys(ACTIVITY_FACTOR) as Activity[];

export interface Body {
  heightCm: number;
  weightKg: number;
  activity: Activity;
}

export function parseBody(input: { height: string; weight: string; activity: string }): Body | null {
  const within = (s: string, min: number, max: number) => {
    const n = /^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : NaN;
    return n >= min && n <= max ? n : null;
  };
  const heightCm = within(input.height, 100, 250);
  const weightKg = within(input.weight, 30, 300);
  const activity = ACTIVITIES.find((a) => a === input.activity);
  return heightCm !== null && weightKg !== null && activity ? { heightCm, weightKg, activity } : null;
}

export function estimateNotOffered({ age, lifeStage }: Profile): 'under_18' | Exclude<LifeStage, 'none'> | null {
  if (age < 18) return 'under_18';
  return lifeStage === 'none' ? null : lifeStage;
}

/** Mifflin-St Jeor resting energy times an activity factor, to the nearest 10 kcal. */
export function maintenanceKcal({ age, sex }: Profile, { heightCm, weightKg, activity }: Body): number {
  const resting = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  return Math.round((resting * ACTIVITY_FACTOR[activity]) / 10) * 10;
}

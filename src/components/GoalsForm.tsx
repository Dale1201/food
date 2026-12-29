'use client';
import { useState } from 'react';
import { formatAmount } from '@/lib/format';
import {
  ACTIVITIES,
  estimateNotOffered,
  GOAL_KEYS,
  maintenanceKcal,
  parseBody,
  parseGoalInput,
  parseGoals,
  shownAmount,
  type Activity,
  type GoalKey,
} from '@/lib/goals';
import type { Profile } from '@/lib/profile';
import { kj } from '@/lib/serving';
import { useStore } from '@/lib/store';
import { toast } from './Toaster';

const field = 'mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2';

const LABEL: Record<GoalKey, string> = { energy_kj: 'Energy (kcal)', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)' };

const ACTIVITY_LABEL: Record<Activity, string> = {
  sedentary: 'Little or no exercise',
  light: 'Light exercise, 1-3 days a week',
  moderate: 'Moderate exercise, 3-5 days a week',
  active: 'Hard exercise, 6-7 days a week',
  very_active: 'Very hard exercise or a physical job',
};

const NOT_OFFERED = {
  under_18: 'The energy estimate is for adults, so it is not offered under 18.',
  pregnant: 'Energy needs change during pregnancy, so no estimate is offered.',
  breastfeeding: 'Energy needs change while breastfeeding, so no estimate is offered.',
} as const;

function GoalField({ goalKey, value, onChange }: { goalKey: GoalKey; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const goal = parseGoalInput(goalKey, draft);
    if (goal !== null) onChange(goal);
    else if (!draft.trim()) onChange(undefined);
    setDraft(null);
  };
  return (
    <label className="block">
      <span className="text-sm text-muted">{LABEL[goalKey]}</span>
      <input
        inputMode="numeric"
        autoComplete="off"
        placeholder="Not set"
        aria-label={LABEL[goalKey]}
        value={draft ?? (value === undefined ? '' : String(Math.round(shownAmount(goalKey, value))))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className={`${field} placeholder:text-muted`}
      />
      {goalKey === 'energy_kj' && value !== undefined && (
        <span className="mt-1 block text-xs tabular-nums text-muted" data-testid="energy-goal-kj">
          {formatAmount(value)} kJ
        </span>
      )}
    </label>
  );
}

function EnergyEstimate({ profile, onUse }: { profile: Profile; onUse: (kcal: number) => void }) {
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activity, setActivity] = useState('');
  const notOffered = estimateNotOffered(profile);
  if (notOffered) return <p className="text-sm text-muted">{NOT_OFFERED[notOffered]}</p>;
  const body = parseBody({ height, weight, activity });
  const estimate = body && maintenanceKcal(profile, body);
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium text-muted">Estimate your energy use</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Uses the age ({profile.age}) and sex ({profile.sex}) in your profile. Height and weight are not saved.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-[1fr_1fr_3fr]">
        <label className="block">
          <span className="text-sm text-muted">Height (cm)</span>
          <input inputMode="decimal" autoComplete="off" value={height} onChange={(e) => setHeight(e.target.value)} className={field} />
        </label>
        <label className="block">
          <span className="text-sm text-muted">Weight (kg)</span>
          <input inputMode="decimal" autoComplete="off" value={weight} onChange={(e) => setWeight(e.target.value)} className={field} />
        </label>
        <label className="col-span-2 block lg:col-span-1">
          <span className="text-sm text-muted">Activity</span>
          <select value={activity} onChange={(e) => setActivity(e.target.value)} className={field}>
            <option value="">Choose…</option>
            {ACTIVITIES.map((a) => (
              <option key={a} value={a}>
                {ACTIVITY_LABEL[a]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <output className="min-w-0 flex-1 basis-56 text-sm" data-testid="energy-estimate">
          {estimate === null ? (
            <span className="text-muted">Enter a height of 100-250 cm, a weight of 30-300 kg and your activity.</span>
          ) : (
            <>
              About <span className="font-medium tabular-nums">{formatAmount(estimate)} kcal</span>{' '}
              <span className="tabular-nums text-muted">({formatAmount(kj(estimate))} kJ)</span> a day to maintain your weight
              <span className="mt-1 block text-xs text-muted">An estimate from the Mifflin-St Jeor equation. Your needs may differ.</span>
            </>
          )}
        </output>
        {estimate !== null && (
          <button type="button" onClick={() => onUse(estimate)} className="rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent">
            Use as energy goal
          </button>
        )}
      </div>
    </div>
  );
}

export function GoalsForm({ profile }: { profile: Profile }) {
  const [goals, setGoals] = useStore('goals', parseGoals);
  return (
    <section id="daily-goals" className="scroll-mt-[calc(var(--safe-top)+5rem)]" data-testid="goals-form">
      <h2 className="text-sm font-medium text-muted">Daily goals</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">Optional. My day compares what you eat with the goals you set.</p>
      <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {GOAL_KEYS.map((key) => (
          <GoalField key={key} goalKey={key} value={goals[key]} onChange={(v) => setGoals({ ...goals, [key]: v })} />
        ))}
      </div>
      <div className="mt-6 border-t border-line pt-5">
        <EnergyEstimate
          profile={profile}
          onUse={(kcal) => {
            setGoals({ ...goals, energy_kj: Math.round(kj(kcal)) });
            toast(`Energy goal set to ${formatAmount(kcal)} kcal`);
          }}
        />
      </div>
    </section>
  );
}

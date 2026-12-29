'use client';
import { formatAmount, formatUnit } from '@/lib/format';
import { APPEARANCES, parseAppearance, type Appearance } from '@/lib/appearance';
import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import { useState } from 'react';
import { parseAgeInput, parseProfile, type Profile } from '@/lib/profile';
import { useStore } from '@/lib/store';
import { GoalsForm } from './GoalsForm';

const field = 'mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2';

const APPEARANCE_LABEL: Record<Appearance, string> = { system: 'Match device', light: 'Light', dark: 'Dark' };

export function ProfileForm() {
  const [profile, setProfile] = useStore('profile', parseProfile);
  const [appearance, setAppearance] = useStore('appearance', parseAppearance);
  const update = (patch: Partial<Profile>) => setProfile(parseProfile({ ...profile, ...patch }));
  const targets = targetsFor(profile);
  const [ageDraft, setAgeDraft] = useState<string | null>(null);
  const commitAge = () => {
    const age = ageDraft === null ? null : parseAgeInput(ageDraft);
    if (age !== null) update({ age });
    setAgeDraft(null);
  };
  return (
    <div className="grid gap-10 md:grid-cols-[18rem_1fr] md:gap-12">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <label className="block">
          <span className="text-sm text-muted">Age</span>
          <input
            type="number"
            min={14}
            max={100}
            aria-label="Age"
            value={ageDraft ?? profile.age}
            onChange={(e) => setAgeDraft(e.target.value)}
            onBlur={commitAge}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className={field}
          />
        </label>
        <label className="block">
          <span className="text-sm text-muted">Sex</span>
          <select aria-label="Sex" value={profile.sex} onChange={(e) => update({ sex: e.target.value as Profile['sex'] })} className={field}>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </label>
        {profile.sex === 'female' && (
          <label className="block">
            <span className="text-sm text-muted">Life stage</span>
            <select
              aria-label="Life stage"
              value={profile.lifeStage}
              onChange={(e) => update({ lifeStage: e.target.value as Profile['lifeStage'] })}
              className={field}
            >
              <option value="none">Not pregnant or breastfeeding</option>
              <option value="pregnant">Pregnant</option>
              <option value="breastfeeding">Breastfeeding</option>
            </select>
          </label>
        )}
        <label className="block">
          <span className="text-sm text-muted">Diet</span>
          <select aria-label="Diet" value={profile.diet} onChange={(e) => update({ diet: e.target.value as Profile['diet'] })} className={field}>
            <option value="omnivore">Eats meat</option>
            <option value="vegetarian">Vegetarian</option>
            <option value="vegan">Vegan</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-muted">Appearance</span>
          <select aria-label="Appearance" value={appearance} onChange={(e) => setAppearance(parseAppearance(e.target.value))} className={field}>
            {APPEARANCES.map((a) => (
              <option key={a} value={a}>
                {APPEARANCE_LABEL[a]}
              </option>
            ))}
          </select>
        </label>
        <p className="pt-2 text-xs leading-relaxed text-muted">
          Saved on this device only. Daily targets are the NHMRC Nutrient Reference Values for Australia and New Zealand. Order reflects how commonly people
          like you fall short.
        </p>
      </form>
      <div className="min-w-0 space-y-10">
        <GoalsForm profile={profile} />
        <section>
          <h2 className="mb-3 text-sm font-medium text-muted">Your vitamin and mineral order, with daily targets</h2>
          <ol className="gap-10 lg:columns-2 text-sm" data-testid="profile-order">
            {orderMicros(profile).map((k, i) => (
              <li key={k} className="flex break-inside-avoid justify-between gap-4 py-1">
                <span>
                  <span className="mr-2 inline-block w-5 text-right tabular-nums text-muted">{i + 1}</span>
                  {NUTRIENT_BY_KEY[k].name}
                </span>
                <span className="tabular-nums text-muted">
                  {formatAmount(targets[k]!.amount)} {formatUnit(NUTRIENT_BY_KEY[k].unit)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

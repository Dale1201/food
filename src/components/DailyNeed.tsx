'use client';
import { useMemo, useState } from 'react';
import { formatAmount, formatPct, formatUnit, inSentence } from '@/lib/format';
import { needFor, needOptions, STANDARD_DRINK_G, uncheckedLimits, type Need, type PassedLimit, type Share } from '@/lib/need';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import type { Profile } from '@/lib/profile';
import { kcal } from '@/lib/serving';
import { qualitiesOf } from '@/lib/totals';
import type { FoodDetail, Quality } from '@/lib/types';
import { visualFor } from '@/lib/visual';
import { Badge } from './Badge';
import { VisualContent } from './ServingVisual';

type Qualities = Partial<Record<NutrientKey, Quality>>;

const nameOf = (key: NutrientKey) => inSentence(NUTRIENT_BY_KEY[key].name).replace(/^vitamin /, 'vitamin\u00a0');
const list = (keys: NutrientKey[]) => new Intl.ListFormat('en-AU').format(keys.map(nameOf));
const amountOf = (key: NutrientKey, v: number) => `${formatAmount(v)}\u00a0${formatUnit(NUTRIENT_BY_KEY[key].unit)}`;
const weight = (grams: number) => (grams >= 5000 ? `${formatAmount(grams / 1000)}\u00a0kg` : `${formatAmount(grams)}\u00a0g`);
const portion = ({ label, grams }: Share) => (label === `${grams} g` ? label : `${label} (${weight(grams)})`);

function QualityBadge({ quality }: { quality: Quality | undefined }) {
  return quality && quality !== 'measured' ? (
    <>
      {' '}
      <Badge kind={quality} />
    </>
  ) : null;
}

function limitText({ key, kind, amount, max }: PassedLimit): string {
  switch (kind) {
    case 'upper':
      return `${amountOf(key, amount)}, upper limit ${amountOf(key, max)} a day`;
    case 'daily':
      return `${amountOf(key, amount)}, limit ${amountOf(key, max)} a day`;
    case 'caffeine':
      return `${amountOf(key, amount)}, recommended limit ${amountOf(key, max)} a day`;
    case 'alcohol': {
      const drinks = `${formatAmount(amount / STANDARD_DRINK_G)} standard drinks`;
      return max === 0 ? `${drinks}, the guideline for you is none` : `${drinks} a day, the guideline is at most 10 a week`;
    }
  }
}

function Energy({ need, qualities }: { need: Need; qualities: Qualities }) {
  if (!need.energy) return <>No energy data.</>;
  const share = need.energy.kj > 0 && `, ${formatPct(need.energy.fraction)} of a day's energy${need.kind === 'too_much' ? ' from one food' : ''}`;
  return (
    <>
      That is {formatAmount(kcal(need.energy.kj))} kcal
      <QualityBadge quality={qualities.energy_kj} />
      {share}.
    </>
  );
}

function limitTitle(limits: PassedLimit[]): string {
  if (limits.some((l) => l.kind === 'upper' || l.kind === 'caffeine' || l.max === 0)) return 'More than is safe in a day';
  return limits.some((l) => l.kind === 'alcohol') ? 'Too much alcohol to have every day' : "More than a day's limit";
}

function OverLimit({ need, qualities }: { need: Extract<Need, { kind: 'over_limit' }>; qualities: Qualities }) {
  const unsafe = need.limits.some((l) => l.kind !== 'daily');
  return (
    <div className={`rounded-md p-3 ${unsafe ? 'bg-danger/10' : 'bg-warn/10'}`}>
      <p className={`font-medium ${unsafe ? 'text-danger' : 'text-warn'}`}>{limitTitle(need.limits)}</p>
      <ul className="mt-1 space-y-1">
        {need.limits.map((l) => (
          <li key={l.key}>
            {NUTRIENT_BY_KEY[l.key].name}: {limitText(l)}
            <QualityBadge quality={qualities[l.key]} />
          </li>
        ))}
      </ul>
      {need.within && (
        <p className="mt-2">
          Up to about {weight(need.within.grams)} stays within {need.limits.length > 1 ? 'these limits' : 'the limit'} and has {formatPct(need.within.fraction)} of your daily {nameOf(need.key)}.
        </p>
      )}
    </div>
  );
}

function TooMuch({ need, qualities }: { need: Extract<Need, { kind: 'too_much' }>; qualities: Qualities }) {
  return (
    <div className="rounded-md bg-warn/10 p-3">
      <p className="font-medium text-warn">Too much for one day</p>
      <p className="mt-1">
        {need.reason === 'energy' && (
          <>
            <Energy need={need} qualities={qualities} />{' '}
          </>
        )}
        {need.limits.length > 0 && <>It would also pass the limit for {list(need.limits.map((l) => l.key))}. </>}
        {need.serving && (
          <>
            {portion(need.serving)} has {formatPct(need.serving.fraction)} of your daily {nameOf(need.key)}.
          </>
        )}
      </p>
    </div>
  );
}

export function DailyNeed({ food, profile, grams, onServe }: { food: FoodDetail; profile: Profile; grams: number; onServe: (grams: number) => void }) {
  const [chosen, setChosen] = useState<NutrientKey | null>(null);
  const options = useMemo(() => needOptions(food, profile), [food, profile]);
  const key = options.some((o) => o.key === chosen) ? chosen : options[0]?.key;
  const need = useMemo(() => (key ? needFor(food, key, profile) : null), [food, key, profile]);
  if (!need) return null;
  const isServing = grams === need.grams;
  const qualities = qualitiesOf(food.nutrients);
  const visual = need.kind === 'realistic' ? visualFor(food, need.grams) : null;
  const unchecked = need.kind === 'too_much' ? [] : uncheckedLimits(food, profile);
  return (
    <section aria-labelledby="daily-need" className="space-y-3 rounded-lg border border-line bg-surface p-4 text-sm sm:p-5" data-testid="daily-need">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="daily-need" className="text-base font-medium">
          How much do I need?
        </h2>
        <select
          aria-label="Daily target to reach"
          value={need.key}
          onChange={(e) => setChosen(options.find((o) => o.key === e.target.value)?.key ?? null)}
          className="min-w-0 rounded-md border border-line bg-surface px-3 py-2 max-sm:w-full"
        >
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {o.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-3" aria-live="polite">
        <p>
          <strong className="text-lg font-semibold tabular-nums">About {weight(need.grams)}</strong> of this has your daily {nameOf(need.key)}, {amountOf(need.key, need.target)}.
          <QualityBadge quality={qualities[need.key]} />
          {need.kind !== 'too_much' && (
            <span className="block text-muted">
              <Energy need={need} qualities={qualities} />
            </span>
          )}
        </p>
        {need.kind === 'over_limit' && <OverLimit need={need} qualities={qualities} />}
        {need.kind === 'too_much' && <TooMuch need={need} qualities={qualities} />}
      </div>
      {need.kind === 'realistic' && (
        <button
          type="button"
          onClick={() => onServe(need.grams)}
          className={`rounded-md border px-3 py-2 font-medium hover:border-accent hover:text-accent max-sm:min-h-11 max-sm:w-full ${isServing ? 'border-accent text-accent' : 'border-line'}`}
        >
          {isServing ? 'Serving set to' : 'Set serving to'} {weight(need.grams)}
        </button>
      )}
      {visual && !isServing && (
        <figure>
          <VisualContent visual={visual} />
        </figure>
      )}
      <p className="text-xs text-muted">
        For this food on its own, without the rest of your day.
        {unchecked.length > 0 && ` No data to check the upper limit for ${unchecked.length > 4 ? `${unchecked.length} nutrients` : list(unchecked)}.`}
      </p>
    </section>
  );
}

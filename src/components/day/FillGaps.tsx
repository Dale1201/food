'use client';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import type { Db } from '@/lib/db';
import { formatAmount, formatPct } from '@/lib/format';
import { findGaps, suggestFoods, type Fill, type Gap, type Suggestion } from '@/lib/gaps';
import type { Goals } from '@/lib/goals';
import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { parseProfile } from '@/lib/profile';
import { gapCandidates } from '@/lib/queries';
import { foodHref } from '@/lib/routes';
import { kcal } from '@/lib/serving';
import { useStore } from '@/lib/store';
import { totalsFor, type TotalsEntry } from '@/lib/totals';
import { Badge } from '../Badge';
import { NutrientBar } from '../NutrientBar';
import { addNow } from '../QuickAdd';

const SHOWN_GAPS = 6;
const DOUBLE_TAP_MS = 500;
const atLeast = (partial: boolean) => (partial ? '≥ ' : '');

function GapRow({ gap }: { gap: Gap }) {
  return (
    <li className="text-sm">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          {NUTRIENT_BY_KEY[gap.key].name}
          {gap.quality !== 'measured' && <Badge kind={gap.quality} />}
        </span>
        <span className="shrink-0 tabular-nums">
          {atLeast(gap.partial)}
          {formatPct(gap.fraction)}
        </span>
      </div>
      <NutrientBar fraction={gap.fraction} />
    </li>
  );
}

function FillChip({ fill }: { fill: Fill }) {
  return (
    <li className="text-xs">
      {NUTRIENT_BY_KEY[fill.key].name}{' '}
      <span className="mr-1 whitespace-nowrap tabular-nums text-muted">
        {atLeast(fill.partial)}
        {formatPct(fill.from)} <span aria-hidden>→</span>
        <span className="sr-only">to</span> <span className="font-medium text-accent">{fill.to > 1.005 ? '100%+' : `${atLeast(fill.partial)}${formatPct(fill.to)}`}</span>
      </span>
      {fill.quality !== 'measured' && <Badge kind={fill.quality} />}
    </li>
  );
}

function SuggestionRow({ food, fills, onAdd }: Suggestion & { onAdd: () => void }) {
  const lastAdd = useRef(-Infinity);
  const kj = food.amounts.energy_kj;
  const grams = `${Math.round(food.portion.grams)} g`;
  return (
    <li className="flex items-center gap-3 py-3" data-testid="gap-food">
      <div key={food.id} className="min-w-0 flex-1 transition-opacity duration-300 starting:opacity-0">
        <Link href={foodHref(food.id, food.portion.grams)} className="block text-sm hover:underline">
          {food.name}
        </Link>
        <p className="mt-0.5 text-xs tabular-nums text-muted">
          {food.portion.label === grams ? grams : `${food.portion.label} (${grams})`} · {kj === undefined ? '-' : formatAmount(kcal(kj))} kcal
        </p>
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
          {fills.map((f) => (
            <FillChip key={f.key} fill={f} />
          ))}
        </ul>
      </div>
      <button
        type="button"
        // Another food takes this row after a tap, so the second tap of a double tap must not add it.
        onClick={(e) => {
          if (e.timeStamp - lastAdd.current < DOUBLE_TAP_MS) return;
          lastAdd.current = e.timeStamp;
          onAdd();
        }}
        aria-label={`Add ${food.name} to My day`}
        className="shrink-0 rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent hover:text-accent"
      >
        Add
      </button>
    </li>
  );
}

export function FillGaps({ db, entries, eatenIds, goals }: { db: Db; entries: TotalsEntry[]; eatenIds: ReadonlySet<string>; goals: Goals }) {
  const [profile] = useStore('profile', parseProfile);
  const [shown, setShown] = useState<string[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const candidates = useMemo(() => gapCandidates(db, profile.diet), [db, profile.diet]);

  const totals = totalsFor(entries);
  const eaten = totals.amounts;
  const { gaps, unknown } = findGaps(totals, entries.length, profile, goals);
  if (!Object.keys(eaten).length) return null;

  const suggest = (skip: string[]) =>
    suggestFoods({ eaten, gaps, targets: targetsFor(profile), goals }, candidates.filter((c) => !skip.includes(c.id) || eatenIds.has(c.id)), eatenIds, shown);
  const fresh = suggest(skipped);
  const foods = fresh.length ? fresh : suggest([]);
  const ids = foods.map((s) => s.food.id);
  const others = suggest([...skipped, ...ids]);
  const shownGaps = gaps.slice(0, SHOWN_GAPS).sort((a, b) => a.fraction - b.fraction);
  const anyPartial = [...shownGaps, ...foods.flatMap((s) => s.fills)].some((x) => x.partial);
  const energyUsedUp = goals.energy_kj !== undefined && (eaten.energy_kj ?? 0) >= goals.energy_kj;

  return (
    <section className="rounded-lg border border-line bg-surface p-4 sm:px-5" data-testid="fill-gaps">
      <h2 className="font-medium">Fill my gaps</h2>
      {gaps.length === 0 ? (
        <p className="mt-1 text-sm text-muted">No gaps left. Every nutrient with data has reached its target.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">The gaps that matter most for you, as % of your daily target</p>
          <ul className="mt-3 grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="gap-list">
            {shownGaps.map((g) => (
              <GapRow key={g.key} gap={g} />
            ))}
          </ul>
          {foods.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No suggestions. No food on our list fills these gaps well and stays within your goals and daily limits.</p>
          ) : (
            <>
              <div className="mt-5 flex items-center justify-between gap-3">
                <h3 className="text-sm font-medium">Foods that would help</h3>
                {(others.length > 0 || skipped.length > 0) && (
                  <button
                    type="button"
                    onClick={() => setSkipped(others.length ? [...skipped, ...ids] : [])}
                    className="shrink-0 text-sm text-accent hover:underline"
                  >
                    Show others
                  </button>
                )}
              </div>
              {energyUsedUp && <p className="text-sm text-muted">Your energy goal is reached, so these are light serves.</p>}
              <ul className="mt-1 divide-y divide-line">
                {foods.map((s, i) => (
                  <SuggestionRow
                    key={i}
                    {...s}
                    onAdd={() => {
                      setShown(ids);
                      addNow(s.food, s.food.portion);
                    }}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {(unknown.length > 0 || anyPartial) && (
        <div className="mt-3 space-y-1 border-t border-line pt-3 text-xs text-muted">
          {anyPartial && <p>≥ means some foods have no data for that nutrient, so the gap may be smaller.</p>}
          {unknown.length > 0 && <p>Not counted, because today&apos;s foods have no data: {unknown.map((k) => NUTRIENT_BY_KEY[k].name).join(', ')}.</p>}
        </div>
      )}
    </section>
  );
}

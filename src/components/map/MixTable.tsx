'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { GAINS, LIMITS, MAP_NUTRIENTS, MAX_SERVES, mixTotals, rankGroups, type MapGroupSummary, type Measure, type Mix } from '@/lib/food-map';
import type { MapGroup } from '@/lib/food-map-groups';
import { formatAmount, formatPct } from '@/lib/format';
import { kcal } from '@/lib/serving';
import { goodSourceText } from './GroupDetail';
import { showMeasure, showMix, useGroupHref } from './map-url';
import { useReorder } from './motion';
import { NutrientTile } from './NutrientTile';

const EXAMPLES: [string, Mix][] = [
  ['Plants only', { greens: 1, vegetables: 2, fruit: 2, legumes: 2, nuts: 1, wholegrains: 4 }],
  ['A bit of everything', { greens: 1, vegetables: 2, fruit: 2, legumes: 1, nuts: 1, wholegrains: 4, fish: 1, eggs: 1, dairy: 1, yoghurt: 1 }],
  ['Takeaway day', { takeaway: 6, soft_drinks: 2, snacks: 2, desserts: 1, sweets: 1 }],
];

/** The same columns in every row, so a tile sits above the ones that fill it. */
const COLUMNS = 'sm:grid sm:grid-cols-[11rem_1fr_6.25rem] sm:items-center sm:gap-3';
const TILES = 'grid grid-cols-11 gap-0.5 sm:grid-cols-[repeat(22,minmax(0,1fr))]';

function Totals({ groups, mix, measure, energyTarget }: { groups: readonly MapGroupSummary[]; mix: Mix; measure: Measure; energyTarget: number }) {
  const totals = useMemo(() => mixTotals(groups, mix), [groups, mix]);
  const full = GAINS.filter((key) => totals.share[key] >= 100).length;
  const meters = [
    { name: 'Energy', percent: (totals.energyKj / energyTarget) * 100, color: 'bg-muted' },
    ...LIMITS.map((key) => ({ name: MAP_NUTRIENTS[key].short, percent: totals.share[key], color: 'bg-(--grade-e)' })),
  ];
  return (
    <div className="sticky top-[calc(var(--safe-top)+3rem)] z-20 -mx-4 border-b border-line bg-bg px-4 py-2.5 sm:top-0 sm:mx-0 sm:px-0" data-testid="mix-totals">
      <div className={COLUMNS}>
        <p className="text-sm max-sm:mb-2 max-sm:flex max-sm:items-baseline max-sm:justify-between" role="status">
          <span className="font-medium">
            {full} of {GAINS.length} full
          </span>
          <span className="text-xs text-muted sm:block">{totals.serves === 1 ? '1 serve' : `${totals.serves} serves`}, {formatAmount(kcal(totals.energyKj))} kcal</span>
        </p>
        <div className={TILES}>
          {GAINS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={measure === key}
              aria-label={`${MAP_NUTRIENTS[key].name}, ${formatPct(totals.share[key] / 100)} of a day`}
              title={`${MAP_NUTRIENTS[key].name}, ${formatPct(totals.share[key] / 100)} of a day`}
              onClick={() => showMeasure(measure === key ? 'score' : key)}
              className={`rounded text-[11px] ${measure === key ? 'outline-2 outline-ink' : 'hover:outline-2 hover:outline-line'}`}
            >
              <NutrientTile nutrient={key} percent={totals.share[key]} className="h-10" />
            </button>
          ))}
        </div>
        <span />
      </div>
      <ul className="mt-2 grid grid-cols-4 gap-3 text-[11px] leading-tight sm:mr-[7rem] sm:ml-[11.75rem] sm:text-xs">
        {meters.map(({ name, percent, color }) => (
          <li key={name}>
            <span className="flex flex-wrap justify-between gap-x-1">
              <span className="text-muted">{name}</span>
              <span className="tabular-nums">{formatPct(percent / 100)}</span>
            </span>
            <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full bg-dot-empty">
              <span className={`block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${color}`} style={{ width: `${Math.min(100, percent)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Serves({ name, serves, onChange }: { name: string; serves: number; onChange: (serves: number) => void }) {
  const button = 'grid size-10 place-items-center rounded-md text-lg leading-none hover:bg-line disabled:opacity-30 sm:size-8';
  return (
    <div role="group" aria-label={`Serves of ${name}`} className="flex shrink-0 items-center justify-between rounded-md border border-line bg-surface">
      <button type="button" aria-label={`Remove a serve of ${name}`} disabled={serves === 0} onClick={() => onChange(serves - 1)} className={button}>
        −
      </button>
      <span className={`w-5 text-center text-sm tabular-nums ${serves ? 'font-semibold' : 'text-muted'}`}>{serves}</span>
      <button type="button" aria-label={`Add a serve of ${name}`} disabled={serves === MAX_SERVES} onClick={() => onChange(serves + 1)} className={button}>
        +
      </button>
    </div>
  );
}

function Row({ group, mix, measure }: { group: MapGroupSummary; mix: Mix; measure: Measure }) {
  const serves = mix[group.key] ?? 0;
  const groupHref = useGroupHref();
  return (
    <>
      <div className="flex items-center justify-between gap-3 max-sm:mb-1.5">
        <div className="min-w-0">
          <Link href={groupHref(group.key)} className="text-sm leading-tight font-medium hover:underline">
            {group.name}
          </Link>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {Math.round(group.grams / 5) * 5} g{measure !== 'score' && `, ${formatPct(group.typical[measure] / 100)} of a day`}
          </p>
        </div>
        <div className="sm:hidden">
          <Serves name={group.name} serves={serves} onChange={(n) => showMix({ ...mix, [group.key]: n })} />
        </div>
      </div>
      <div>
        <p className="sr-only">{goodSourceText(group)}</p>
        <div aria-hidden className={`${TILES} text-[10px]`}>
          {GAINS.map((key) => (
            <span key={key} title={`${MAP_NUTRIENTS[key].name}, ${formatPct(group.typical[key] / 100)} of a day`} className={`rounded ${measure === key ? 'outline-2 outline-ink' : ''}`}>
              <NutrientTile nutrient={key} percent={group.typical[key]} className="h-7" />
            </span>
          ))}
        </div>
      </div>
      <div className="max-sm:hidden">
        <Serves name={group.name} serves={serves} onChange={(n) => showMix({ ...mix, [group.key]: n })} />
      </div>
    </>
  );
}

export function MixTable({ groups, measure, mix, energyTarget }: { groups: readonly MapGroupSummary[]; measure: Measure; mix: Mix; energyTarget: number }) {
  const ranked = useMemo(() => rankGroups(groups, measure), [groups, measure]);
  const list = useReorder<HTMLUListElement>(ranked.map((g) => g.key).join());
  const chosen = (Object.keys(mix) as MapGroup[]).some((key) => mix[key]);
  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm">
        {measure === 'score' ? "Add serves to fill the tiles. A full tile is a whole day's target. Press a tile to see which groups have the most of that nutrient." : MAP_NUTRIENTS[measure].fact}
      </p>
      <div className="flex flex-wrap gap-2 text-sm">
        {EXAMPLES.map(([name, example]) => (
          <button key={name} type="button" onClick={() => showMix(example)} className="rounded-3xl border border-line bg-surface px-3 py-1 hover:border-accent">
            {name}
          </button>
        ))}
        {chosen && (
          <button type="button" onClick={() => showMix({})} className="px-2 py-1 text-muted underline hover:text-ink">
            Clear
          </button>
        )}
      </div>
      <Totals groups={groups} mix={mix} measure={measure} energyTarget={energyTarget} />
      <ul ref={list} data-testid="mix-groups" className="relative divide-y divide-line">
        {ranked.map((g) => (
          <li key={g.key} data-key={g.key} className={`py-2.5 ${COLUMNS}`}>
            <Row group={g} mix={mix} measure={measure} />
          </li>
        ))}
      </ul>
    </div>
  );
}

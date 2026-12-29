'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { Db } from '@/lib/db';
import {
  DEFAULT_SORT,
  FAST_FOOD_SORTS,
  fastFoodHref,
  hasFilters,
  LIMIT_KEYS,
  parseFastFoodFilters,
  parseLimit,
  relaxations,
  sizeRule,
  type FastFoodFilters,
  type FastFoodSort,
  type LimitKey,
} from '@/lib/fast-food';
import { formatAmount } from '@/lib/format';
import { findFastFood, type FastFoodRow } from '@/lib/queries';
import { foodHref } from '@/lib/routes';
import { per100kcal } from '@/lib/serving';
import { Badge } from './Badge';
import { QuickAdd } from './QuickAdd';

const field = 'w-full min-w-0 rounded-md border border-line bg-surface px-3 py-2 text-sm';
const chip = 'rounded-full border border-line bg-surface px-3 py-2 text-sm hover:border-accent sm:py-1';

const LIMIT_LABEL: Record<LimitKey, string> = { kcal: 'Max kcal', protein: 'Min protein (g)', sodium: 'Max sodium (mg)' };
const UNIT: Record<LimitKey, string> = { kcal: 'kcal', protein: 'g protein', sodium: 'mg sodium' };
const NO_DATA: Record<LimitKey, string> = { kcal: 'no energy data', protein: 'no protein data', sodium: 'no sodium data' };
const SORT_LABEL: Record<FastFoodSort, string> = {
  sodium: 'Lowest sodium',
  protein: 'Most protein',
  kcal: 'Lowest energy',
  density: 'Most protein per 100 kcal',
};
const EXAMPLES: { label: string; filters: FastFoodFilters }[] = [
  { label: 'Under 600 kcal with 30 g protein', filters: { kcal: 600, protein: 30 } },
  { label: 'Most protein per 100 kcal', filters: { sort: 'density' } },
  { label: 'Lowest sodium', filters: { sort: 'sodium' } },
];
const VISIBLE = 25;
const TYPING_PAUSE_MS = 400;

function LimitField({ limit, value, onChange }: { limit: LimitKey; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const commit = (text: string) => {
    const parsed = parseLimit(limit, text);
    if (parsed !== null) onChange(parsed);
    else if (!text.trim()) onChange(undefined);
  };
  return (
    <label className="block min-w-0">
      <span className="block truncate text-xs text-muted">{LIMIT_LABEL[limit]}</span>
      <input
        inputMode="decimal"
        autoComplete="off"
        placeholder="Any"
        value={draft ?? value ?? ''}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(text), TYPING_PAUSE_MS);
        }}
        onBlur={() => {
          clearTimeout(timer.current);
          if (draft !== null) commit(draft);
          setDraft(null);
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className={`mt-1 tabular-nums placeholder:text-muted ${field}`}
      />
    </label>
  );
}

function Row({ row: { food, portion, amounts }, sort }: { row: FastFoodRow; sort: FastFoodSort }) {
  const qualities = new Set(LIMIT_KEYS.flatMap((key) => amounts[key]?.quality ?? []));
  const [shared] = qualities.size === 1 ? qualities : [];
  const density = sort === 'density' && food.proteinPer100 !== null ? per100kcal(food.proteinPer100, food.energyKjPer100 ?? undefined) : null;
  const densityText = density !== null && `${formatAmount(density)} g protein per 100 kcal`;
  return (
    <li className="flex items-center gap-1 sm:gap-3">
      <Link href={foodHref(food.id, portion.grams)} className="group flex min-w-0 flex-1 flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4 sm:py-2.5">
        <span className="min-w-0 sm:flex-1">
          <span className="line-clamp-2 group-hover:underline sm:line-clamp-1">{food.name}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted sm:mt-1">
            <Badge kind="chain" label={food.chainName ?? undefined} />
            {shared && shared !== 'measured' && <Badge kind={shared} />}
            <span data-testid="portion">{portion.label}</span>
          </span>
        </span>
        <span className="flex flex-wrap gap-x-1.5 text-sm tabular-nums text-muted sm:contents">
          {LIMIT_KEYS.map((key, i) => {
            const amount = amounts[key];
            return (
              <Fragment key={key}>
                {i > 0 && (
                  <span aria-hidden className="sm:hidden">
                    ·
                  </span>
                )}
                <span className={`sm:shrink-0 sm:text-right ${key === 'kcal' ? 'sm:w-20' : 'sm:w-32'} ${key === sort ? 'text-ink' : ''}`} data-testid={`row-${key}`}>
                  {amount ? `${formatAmount(amount.value)} ${UNIT[key]}` : NO_DATA[key]}
                  {!shared && amount && amount.quality !== 'measured' && (
                    <span className="ml-1 sm:block">
                      <Badge kind={amount.quality} />
                    </span>
                  )}
                  {key === 'protein' && densityText && <span className="hidden text-xs text-ink sm:block">{densityText.replace(' protein', '')}</span>}
                </span>
              </Fragment>
            );
          })}
          {densityText && <span className="basis-full text-ink sm:hidden">{densityText}</span>}
        </span>
      </Link>
      <QuickAdd food={food} portion={portion} />
    </li>
  );
}

function NothingFits({ db, filters, onChange }: { db: Db; filters: FastFoodFilters; onChange: (f: FastFoodFilters) => void }) {
  const options = relaxations(filters)
    .map((o) => ({ ...o, count: findFastFood(db, o.filters).length }))
    .filter((o) => o.count > 0);
  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface px-4 py-4 text-sm" data-testid="nothing-fits">
      <p>No menu item fits {relaxations(filters).length > 1 ? 'all of these limits' : 'this limit'}.</p>
      {options.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {options.map(({ dropped, filters: relaxed, count }) => (
            <button key={dropped} type="button" onClick={() => onChange(relaxed)} className={chip}>
              {dropped === 'chain' ? 'Search all chains' : `Remove ${LIMIT_LABEL[dropped].replace(/ \(.*/, '').toLowerCase()}`}{' '}
              <span className="text-muted">
                ({count} {count === 1 ? 'item' : 'items'})
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-muted">Try a higher energy or sodium limit, or less protein.</p>
      )}
    </div>
  );
}

function Results({ rows, filters }: { rows: FastFoodRow[]; filters: FastFoodFilters }) {
  const [all, setAll] = useState(false);
  const limited = LIMIT_KEYS.some((key) => filters[key] !== undefined);
  return (
    <div>
      <p className="text-xs leading-relaxed text-muted">
        {sizeRule(filters) === 'largest'
          ? 'Shown at the largest size within your limits.'
          : limited
            ? 'Shown at the usual serve, or the closest size that fits.'
            : 'Shown at the usual serve.'}
        {limited && ' Items with no published value are left out.'}
      </p>
      <ol className="mt-1 divide-y divide-line" data-testid="fast-food-results">
        {(all ? rows : rows.slice(0, VISIBLE)).map((row) => (
          <Row key={row.food.id} row={row} sort={filters.sort ?? DEFAULT_SORT} />
        ))}
      </ol>
      {!all && rows.length > VISIBLE && (
        <button type="button" onClick={() => setAll(true)} className="mt-2 text-sm text-accent hover:underline">
          Show all {rows.length} items
        </button>
      )}
    </div>
  );
}

export function FastFoodFinder({ db, chains }: { db: Db; chains: { slug: string; name: string }[] }) {
  const params = useSearchParams();
  const slugs = useMemo(() => chains.map((c) => c.slug), [chains]);
  const filters = useMemo(() => parseFastFoodFilters(params, slugs), [params, slugs]);
  const active = hasFilters(filters);
  const rows = useMemo(() => (active ? findFastFood(db, filters) : []), [db, filters, active]);
  const show = (next: FastFoodFilters) => window.history.replaceState(null, '', fastFoodHref(next));
  // Reads the address bar, because leaving a field and choosing from a list can both happen before a render.
  const patch = (change: FastFoodFilters) => show({ ...parseFastFoodFilters(new URLSearchParams(window.location.search), slugs), ...change });
  return (
    <section className="space-y-4" aria-labelledby="fast-food-finder" data-testid="fast-food-finder">
      <div>
        <h2 id="fast-food-finder" className="text-sm font-medium text-muted">
          Find an item, per serve
        </h2>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
          {LIMIT_KEYS.map((key) => (
            <LimitField key={key} limit={key} value={filters[key]} onChange={(v) => patch({ [key]: v })} />
          ))}
        </div>
      </div>
      {active ? (
        <>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <select
              aria-label="Sort by"
              className={`${field} max-sm:basis-full sm:w-auto`}
              value={filters.sort ?? DEFAULT_SORT}
              onChange={(e) => patch({ sort: FAST_FOOD_SORTS.find((s) => s === e.target.value) })}
            >
              {FAST_FOOD_SORTS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABEL[s]}
                </option>
              ))}
            </select>
            <select aria-label="Chain" className={`${field} max-sm:w-0 max-sm:flex-1 sm:w-auto`} value={filters.chain ?? ''} onChange={(e) => patch({ chain: e.target.value || undefined })}>
              <option value="">All chains</option>
              {chains.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <p role="status" className="pl-1 text-sm tabular-nums sm:ml-auto" data-testid="fast-food-count">
              {rows.length} {rows.length === 1 ? 'item' : 'items'}
            </p>
            <button type="button" onClick={() => show({})} className="-mr-2 px-2 text-sm text-accent hover:underline">
              Clear
            </button>
          </div>
          {rows.length > 0 ? <Results key={fastFoodHref(filters)} rows={rows} filters={filters} /> : <NothingFits db={db} filters={filters} onChange={show} />}
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button key={e.label} type="button" onClick={() => show(e.filters)} className={chip}>
              {e.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

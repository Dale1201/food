'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, type ReactNode } from 'react';
import { conditionBasis, shownUnit } from '@/lib/conditions';
import type { Db } from '@/lib/db';
import { findFoods, formatCount, loosenings, parseFinder, showMore, type FinderFilters } from '@/lib/finder';
import { formatAmount, inSentence } from '@/lib/format';
import { shownAmount } from '@/lib/goals';
import { referenceTarget } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import type { Basis, FinderRow } from '@/lib/queries';
import { foodHref } from '@/lib/routes';
import type { FoodSummary, Quality } from '@/lib/types';
import { Badge } from './Badge';
import { applyFinder } from './finder-url';
import { FinderForm } from './FinderForm';
import { proteinTypeText } from './ProteinType';
import { WithDb } from './WithDb';

const BASIS_LABEL: Record<Basis, string> = { '100kcal': 'per 100 kcal', '100g': 'per 100 g', serve: 'per serve' };

const basisText = (basis: Basis, food: FoodSummary) => (basis === 'serve' && food.defaultPortion ? `per ${food.defaultPortion.label}` : BASIS_LABEL[basis]);

export function FinderPage() {
  return <WithDb>{(db) => <Results db={db} />}</WithDb>;
}

/** The nutrients to show under each food. The list's own nutrient is already in the row. */
function metValues({ conditions, ranking }: FinderFilters, row: FinderRow): { key: NutrientKey; value: number; quality: Quality }[] {
  const shown = new Set<NutrientKey>(ranking.by === 'nutrient' ? [ranking.key] : []);
  return conditions.flatMap(({ key }, i) => {
    if (shown.has(key)) return [];
    shown.add(key);
    return [{ key, ...row.met[i] }];
  });
}

function MetConditions({ filters, row }: { filters: FinderFilters; row: FinderRow }) {
  const met = metValues(filters, row);
  if (!met.length) return null;
  const { basis } = filters;
  // Beside a score, nothing else in the row says what the amounts are per.
  const overall = filters.ranking.by === 'overall';
  return (
    <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" data-testid="finder-met">
      {met.map(({ key, value, quality }) => {
        const own = conditionBasis(key, basis);
        return (
          <li key={key} className="flex max-w-full items-center gap-1.5">
            <span className="min-w-0">
              {NUTRIENT_BY_KEY[key].name}{' '}
              <span className="whitespace-nowrap tabular-nums text-ink">
                {formatAmount(shownAmount(key, value))} {shownUnit(key)}
              </span>
              {(own !== basis || (overall && basis !== 'serve')) && ` ${BASIS_LABEL[own]}`}
            </span>
            {quality !== 'measured' && <Badge kind={quality} />}
          </li>
        );
      })}
      {overall && basis === 'serve' && <li className="max-w-full truncate">{basisText(basis, row.food)}</li>}
    </ul>
  );
}

function Rows({ rows, ranked = true, filters, value, proteinBadge = false }: { rows: FinderRow[]; ranked?: boolean; filters: FinderFilters; value: (row: FinderRow) => ReactNode; proteinBadge?: boolean }) {
  return (
    <ol className="divide-y divide-line" data-testid="finder-results">
      {rows.map((row, i) => (
        <li key={row.food.id} className="flex items-center gap-3 py-2.5 text-sm sm:py-2">
          {ranked && <span className="min-w-7 shrink-0 self-start text-right tabular-nums text-muted">{i + 1}</span>}
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <Link href={foodHref(row.food.id)} className="line-clamp-2 min-w-0 hover:underline sm:block sm:flex-1 sm:truncate">
                {row.food.plainName}
              </Link>
              <span className="flex flex-wrap items-center gap-2 empty:hidden">
                {row.food.chainName && <Badge kind="chain" label={row.food.chainName} />}
                {row.quality !== 'measured' && <Badge kind={row.quality} />}
                {proteinBadge && row.food.proteinBasis && row.food.proteinBasis !== 'amino_acids' && (
                  <Badge kind={row.food.proteinBasis === 'estimated' ? 'estimated' : 'reported'} label={row.food.proteinBasis === 'estimated' ? 'type est.' : 'typical type'} />
                )}
              </span>
              <span className="tabular-nums sm:min-w-60 sm:shrink-0 sm:whitespace-nowrap sm:text-right">{value(row)}</span>
            </div>
            <MetConditions filters={filters} row={row} />
          </div>
          <span className="w-6 shrink-0 text-center font-semibold text-muted" title="Health grade" data-testid="finder-grade">
            {row.food.grade ?? '-'}
          </span>
        </li>
      ))}
    </ol>
  );
}

function ShowMore({ db, filters }: { db: Db; filters: FinderFilters }) {
  const more = useMemo(() => showMore(db, filters), [db, filters]);
  if (!more) return null;
  return (
    <button type="button" onClick={() => applyFinder(more)} className="w-full rounded-md border border-line px-3 py-2.5 text-sm hover:border-accent">
      Show more
    </button>
  );
}

function Empty({ db, params, children }: { db: Db; params: URLSearchParams; children: ReactNode }) {
  const options = useMemo(() => loosenings(db, params), [db, params]);
  // Pressing a suggestion can first commit an amount that was being typed, so work it out again from the URL.
  const apply = (label: string) => {
    const now = loosenings(db, new URLSearchParams(window.location.search)).find((o) => o.label === label);
    if (now) applyFinder(now.patch);
  };
  return (
    <div className="space-y-3" data-testid="finder-empty">
      <p className="text-muted">{children}</p>
      {options.length > 0 && (
        <ul className="flex flex-col items-start gap-2">
          {options.map((o) => (
            <li key={o.label}>
              <button type="button" onClick={() => apply(o.label)} className="rounded-md border border-line px-3 py-1.5 text-left text-sm hover:border-accent">
                {o.label} <span className="whitespace-nowrap text-muted">({formatCount(o.count)})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Results({ db }: { db: Db }) {
  const search = useSearchParams().toString();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const filters = useMemo(() => parseFinder(params), [params]);
  const rows = useMemo(() => findFoods(db, filters), [db, filters]);
  const { ranking, basis, conditions } = filters;

  if (ranking.by === 'overall') {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Healthiest foods overall</h1>
        <FinderForm filters={filters} />
        <p className="text-sm text-muted">
          Each food is scored out of 100 for one usual serve. The score counts vitamins, minerals, protein, fibre, fats, sugar, sodium and the type of food.{' '}
          {ranking.mixed && 'The list has at most 8 foods of one type. '}
          <Link href="/map" className="whitespace-nowrap text-accent underline">
            See every group on the food map
          </Link>
        </p>
        <Rows rows={rows} ranked={!ranking.mixed} filters={filters} value={(row) => <span className="text-muted">score {Math.round(row.value)}</span>} />
        <ShowMore db={db} filters={filters} />
        {rows.length === 0 && (
          <Empty db={db} params={params}>
            No foods match all of these filters.
          </Empty>
        )}
      </div>
    );
  }

  const { key, proteinType, sort, minValue } = ranking;
  const name = inSentence(NUTRIENT_BY_KEY[key].name);
  const title = proteinType ? `${proteinType} protein` : name;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Foods highest in {title}</h1>
      <FinderForm filters={filters} />
      {sort === 'score' && referenceTarget(key) && rows.length > 0 && (
        <p className="text-sm text-muted">
          These foods have at least 10% of an average adult&apos;s daily {name} ({formatAmount(minValue)} {shownUnit(key)} {BASIS_LABEL[basis]}).
        </p>
      )}
      <Rows
        rows={rows}
        filters={filters}
        proteinBadge={key === 'protein'}
        value={(row) => (
          <>
            {key === 'protein' && row.food.proteinType && (
              <span className={`mr-3 inline-block text-xs ${row.food.proteinType === 'complete' ? 'text-accent' : 'text-warn'}`}>{proteinTypeText(row.food)}</span>
            )}
            {formatAmount(row.value)} {shownUnit(key)}{' '}
            <span className="inline-block max-w-48 truncate align-bottom text-xs text-muted sm:max-w-32">{basisText(basis, row.food)}</span>
          </>
        )}
      />
      <ShowMore db={db} filters={filters} />
      {rows.length === 0 && (
        <Empty db={db} params={params}>
          No foods {conditions.length ? `match all of these filters and have a measured amount of ${title}` : `have a measured amount of ${title} with these filters`}.
        </Empty>
      )}
    </div>
  );
}

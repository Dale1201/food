'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import type { Db } from '@/lib/db';
import { formatAmount, formatUnit } from '@/lib/format';
import { referenceTarget } from '@/lib/nrv';
import { isNutrientKey, NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { findBestOverall, findHigh, type Basis, type FinderRow } from '@/lib/queries';
import { foodHref } from '@/lib/routes';
import type { FoodKind, Region } from '@/lib/types';
import { Badge } from './Badge';
import { FinderForm } from './FinderForm';
import { proteinTypeText } from './ProteinType';
import { WithDb } from './WithDb';

const BASES: Basis[] = ['100kcal', '100g', 'serve'];
const KINDS: FoodKind[] = ['ingredient', 'dish', 'fast_food'];
const BASIS_LABEL: Record<Basis, string> = { '100kcal': 'per 100 kcal', '100g': 'per 100 g', serve: 'per serve' };
// Australian labelling allows a "source of" claim from 10% of the reference intake.
const SOURCE_SHARE = 0.1;

export function FinderPage() {
  return <WithDb>{(db) => <Results db={db} />}</WithDb>;
}

function Rows({ rows, value, proteinBadge = false }: { rows: FinderRow[]; value: (row: FinderRow) => React.ReactNode; proteinBadge?: boolean }) {
  return (
    <ol className="divide-y divide-line" data-testid="finder-results">
      {rows.map((row, i) => (
        <li key={row.food.id} className="flex items-center gap-3 py-2.5 text-sm sm:py-2">
          <span className="w-6 shrink-0 self-start text-right tabular-nums text-muted sm:self-auto">{i + 1}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <Link href={foodHref(row.food.id)} className="line-clamp-2 min-w-0 hover:underline sm:block sm:flex-1 sm:truncate">
              {row.food.name}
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
          <span className="w-6 shrink-0 text-center font-semibold text-muted" title="Overall nutrient density grade" data-testid="finder-grade">
            {row.food.grade ?? '-'}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Results({ db }: { db: Db }) {
  const sp = useSearchParams();
  const n = sp.get('n');
  const overall = n === 'overall';
  const proteinType = n === 'protein_complete' ? 'complete' : n === 'protein_incomplete' ? 'incomplete' : undefined;
  const key = proteinType ? 'protein' : n && isNutrientKey(n) && n !== 'energy_kj' ? n : 'iron';
  const basis = BASES.find((b) => b === sp.get('b')) ?? '100kcal';
  const sort = sp.get('s') === 'score' ? 'score' : 'amount';
  const kind = KINDS.find((k) => k === sp.get('k'));
  const r = sp.get('r');
  const region: Region | undefined = kind === 'fast_food' ? 'au' : r === 'all' ? undefined : r === 'us' ? 'us' : 'au';
  const overallRows = useMemo(() => (overall ? findBestOverall(db, { kind, region }) : []), [db, overall, kind, region]);
  const ref = referenceTarget(key);
  const minValue = sort === 'score' && ref ? ref * SOURCE_SHARE : 0;
  const nutrientRows = useMemo(
    () => (overall ? [] : findHigh(db, { key, basis, kind, region, sort, minValue, proteinType })),
    [db, overall, key, basis, kind, region, sort, minValue, proteinType],
  );
  const form = (
    <FinderForm nutrient={overall ? 'overall' : proteinType ? `protein_${proteinType}` : key} basis={basis} sort={sort} kind={kind ?? ''} region={region ?? 'all'} />
  );

  if (overall) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight">Most nutrient-dense foods</h1>
        {form}
        <p className="text-sm text-muted">Ranked by overall score (NRF9.3): nutrients you want per 100 kcal, minus saturated fat, sugar and sodium.</p>
        <Rows rows={overallRows} value={(row) => <span className="text-muted">score {formatAmount(row.value)}</span>} />
      </div>
    );
  }

  const def = NUTRIENT_BY_KEY[key];
  const title = proteinType ? `${proteinType} protein` : def.name.toLowerCase();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Foods highest in {title}</h1>
      {form}
      {sort === 'score' && (
        <p className="text-sm text-muted">
          {ref
            ? `Foods with at least 10% of an average adult's daily ${def.name.toLowerCase()} (${formatAmount(minValue)} ${formatUnit(def.unit)} ${BASIS_LABEL[basis]}), best overall grade first.`
            : `Foods containing ${title}, best overall grade first.`}
        </p>
      )}
      <Rows
        rows={nutrientRows}
        proteinBadge={key === 'protein'}
        value={(row) => (
          <>
            {key === 'protein' && (
              <span className={`mr-3 inline-block text-xs ${row.food.proteinType === 'complete' ? 'text-accent' : 'text-warn'}`}>{proteinTypeText(row.food)}</span>
            )}
            {formatAmount(row.value)} {formatUnit(def.unit)}{' '}
            <span className="inline-block max-w-48 truncate sm:max-w-32 align-bottom text-xs text-muted">
              {basis === 'serve' && row.food.defaultPortion ? `per ${row.food.defaultPortion.label}` : BASIS_LABEL[basis]}
            </span>
          </>
        )}
      />
      {nutrientRows.length === 0 && (
        <p className="text-muted">
          No foods have a measured amount of {title} with these filters.
          {region === 'au' && kind !== 'fast_food' && ' Australian data does not report every nutrient; try US data.'}
        </p>
      )}
    </div>
  );
}

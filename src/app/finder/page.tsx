import Link from 'next/link';
import { Suspense } from 'react';
import { Badge } from '@/components/Badge';
import { FinderForm } from '@/components/FinderForm';
import { proteinTypeText } from '@/components/ProteinType';
import { formatAmount, formatUnit } from '@/lib/format';
import { referenceTarget } from '@/lib/nrv';
import { isNutrientKey, NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { findBestOverall, findHigh, type Basis, type FinderRow } from '@/lib/queries';
import type { FoodKind, Region } from '@/lib/types';

const BASES: Basis[] = ['100kcal', '100g', 'serve'];
const KINDS: FoodKind[] = ['ingredient', 'dish', 'fast_food'];
const BASIS_LABEL: Record<Basis, string> = { '100kcal': 'per 100 kcal', '100g': 'per 100 g', serve: 'per serve' };
// Australian labelling allows a "source of" claim from 10% of the reference intake.
const SOURCE_SHARE = 0.1;

export default function FinderPage({ searchParams }: PageProps<'/finder'>) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<h1 className="text-2xl font-semibold tracking-tight">Foods highest in…</h1>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Rows({ rows, value, proteinBadge = false }: { rows: FinderRow[]; value: (row: FinderRow) => React.ReactNode; proteinBadge?: boolean }) {
  return (
    <ol className="divide-y divide-line" data-testid="finder-results">
      {rows.map((row, i) => (
        <li key={row.food.id} className="flex items-center gap-3 py-2 text-sm">
          <span className="w-6 text-right tabular-nums text-muted">{i + 1}</span>
          <Link href={`/food/${row.food.id}`} className="min-w-0 flex-1 truncate hover:underline">
            {row.food.name}
          </Link>
          {row.food.chainName && <Badge kind={row.food.source === 'chain' ? 'chain' : 'usda'} label={row.food.chainName} />}
          {row.quality !== 'measured' && <Badge kind={row.quality} />}
          {proteinBadge && row.food.proteinBasis && row.food.proteinBasis !== 'amino_acids' && (
            <Badge kind={row.food.proteinBasis === 'estimated' ? 'estimated' : 'reported'} label={row.food.proteinBasis === 'estimated' ? 'type est.' : 'typical type'} />
          )}
          <span className="min-w-60 shrink-0 whitespace-nowrap text-right tabular-nums">{value(row)}</span>
          <span className="w-6 shrink-0 text-center font-semibold text-muted" title="Overall nutrient density grade" data-testid="finder-grade">
            {row.food.grade ?? '-'}
          </span>
        </li>
      ))}
    </ol>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<'/finder'>['searchParams'] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const n = one(sp.n);
  const overall = n === 'overall';
  const proteinType = n === 'protein_complete' ? 'complete' : n === 'protein_incomplete' ? 'incomplete' : undefined;
  const key = proteinType ? 'protein' : n && isNutrientKey(n) && n !== 'energy_kj' ? n : 'iron';
  const basis = BASES.find((b) => b === one(sp.b)) ?? '100kcal';
  const sort = one(sp.s) === 'score' ? 'score' : 'amount';
  const kind = KINDS.find((k) => k === one(sp.k));
  const r = one(sp.r);
  const region: Region | undefined = r === 'all' ? undefined : r === 'us' ? 'us' : 'au';
  const form = (
    <FinderForm nutrient={overall ? 'overall' : proteinType ? `protein_${proteinType}` : key} basis={basis} sort={sort} kind={kind ?? ''} region={region ?? 'all'} />
  );

  if (overall) {
    const rows = findBestOverall({ kind, region });
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Most nutrient-dense foods</h1>
        {form}
        <p className="text-sm text-muted">Ranked by overall score (NRF9.3): nutrients you want per 100 kcal, minus saturated fat, sugar and sodium.</p>
        <Rows rows={rows} value={(row) => <span className="text-muted">score {formatAmount(row.value)}</span>} />
      </>
    );
  }

  const def = NUTRIENT_BY_KEY[key];
  const title = proteinType ? `${proteinType} protein` : def.name.toLowerCase();
  const ref = referenceTarget(key);
  const minValue = sort === 'score' && ref ? ref * SOURCE_SHARE : 0;
  const rows = findHigh({ key, basis, kind, region, sort, minValue, proteinType });
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Foods highest in {title}</h1>
      {form}
      {sort === 'score' && (
        <p className="text-sm text-muted">
          Foods with at least 10% of an average adult&apos;s daily {def.name.toLowerCase()} ({formatAmount(minValue)} {formatUnit(def.unit)}{' '}
          {BASIS_LABEL[basis]}), best overall grade first.
        </p>
      )}
      <Rows
        rows={rows}
        proteinBadge={key === 'protein'}
        value={(row) => (
          <>
            {key === 'protein' && (
              <span className={`mr-3 text-xs ${row.food.proteinType === 'complete' ? 'text-accent' : 'text-warn'}`}>{proteinTypeText(row.food)}</span>
            )}
            {formatAmount(row.value)} {formatUnit(def.unit)}{' '}
            <span className="inline-block max-w-32 truncate align-bottom text-xs text-muted">
              {basis === 'serve' && row.food.defaultPortion ? `per ${row.food.defaultPortion.label}` : BASIS_LABEL[basis]}
            </span>
          </>
        )}
      />
      {rows.length === 0 && (
        <p className="text-muted">
          No foods have measured {title} values with these filters.
          {region === 'au' && ' Australian data does not report every nutrient; try US data.'}
        </p>
      )}
    </>
  );
}

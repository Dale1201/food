import Link from 'next/link';
import { Suspense } from 'react';
import { Badge } from '@/components/Badge';
import { FinderForm } from '@/components/FinderForm';
import { formatAmount, formatUnit } from '@/lib/format';
import { isNutrientKey, NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { findHigh, type Basis } from '@/lib/queries';
import type { FoodKind, Region } from '@/lib/types';

const BASES: Basis[] = ['100kcal', '100g', 'serve'];
const KINDS: FoodKind[] = ['ingredient', 'dish', 'fast_food'];
const BASIS_LABEL: Record<Basis, string> = { '100kcal': 'per 100 kcal', '100g': 'per 100 g', serve: 'per serve' };

export default function FinderPage({ searchParams }: PageProps<'/finder'>) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<h1 className="text-2xl font-semibold tracking-tight">Foods highest in…</h1>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<'/finder'>['searchParams'] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const n = one(sp.n);
  const key = n && isNutrientKey(n) && n !== 'energy_kj' ? n : 'iron';
  const basis = BASES.find((b) => b === one(sp.b)) ?? '100kcal';
  const kind = KINDS.find((k) => k === one(sp.k));
  const r = one(sp.r);
  const region: Region | undefined = r === 'all' ? undefined : r === 'us' ? 'us' : 'au';
  const rows = findHigh({ key, basis, kind, region });
  const def = NUTRIENT_BY_KEY[key];
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Foods highest in {def.name.toLowerCase()}</h1>
      <FinderForm nutrient={key} basis={basis} kind={kind ?? ''} region={region ?? 'all'} />
      <ol className="divide-y divide-line" data-testid="finder-results">
        {rows.map((row, i) => (
          <li key={row.food.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="w-6 text-right tabular-nums text-muted">{i + 1}</span>
            <Link href={`/food/${row.food.id}`} className="min-w-0 flex-1 truncate hover:underline">
              {row.food.name}
            </Link>
            {row.food.chainName && <Badge kind={row.food.source === 'chain' ? 'chain' : 'usda'} label={row.food.chainName} />}
            {row.quality !== 'measured' && <Badge kind={row.quality} />}
            <span className="w-60 shrink-0 whitespace-nowrap text-right tabular-nums">
              {formatAmount(row.value)} {formatUnit(def.unit)}{' '}
              <span className="inline-block max-w-32 truncate align-bottom text-xs text-muted">
                {basis === 'serve' && row.food.defaultPortion ? `per ${row.food.defaultPortion.label}` : BASIS_LABEL[basis]}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {rows.length === 0 && (
        <p className="text-muted">
          No foods have measured {def.name.toLowerCase()} values with these filters.
          {region === 'au' && ' Australian data does not report every nutrient; try US data.'}
        </p>
      )}
    </>
  );
}

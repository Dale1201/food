'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useState } from 'react';
import { bestIndex, betterDirection } from '@/lib/compare';
import { formatAmount, formatPct, formatUnit } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import { parseProfile } from '@/lib/profile';
import { compareHref, foodHref } from '@/lib/routes';
import { amountsFor } from '@/lib/serving';
import { parseSavedList, useStore } from '@/lib/store';
import { qualitiesOf } from '@/lib/totals';
import type { FoodDetail } from '@/lib/types';
import { proteinTypeText } from './ProteinType';
import { QualityMark } from './QualityMark';

const MACROS: NutrientKey[] = ['energy_kj', 'protein', 'carbs', 'fat', 'sat_fat', 'sugars', 'fibre', 'sodium'];

export function CompareView({ foods }: { foods: FoodDetail[] }) {
  const router = useRouter();
  const [profile] = useStore('profile', parseProfile);
  const [compare, setCompare] = useStore('compare', parseSavedList);
  const [mode, setMode] = useState<'100g' | 'serve'>('100g');
  const targets = targetsFor(profile);
  const grams = foods.map((f) => (mode === 'serve' ? (f.portions.find((p) => p.isDefault)?.grams ?? 100) : 100));
  const amounts = foods.map((f, i) => amountsFor(f.nutrients, grams[i]));
  const qualities = foods.map((f) => qualitiesOf(f.nutrients));
  const keys = [...MACROS, ...orderMicros(profile)];

  const remove = (f: FoodDetail) => {
    setCompare(compare.filter((x) => x.id !== f.id));
    router.replace(compareHref(foods.filter((x) => x.id !== f.id).map((x) => x.id)));
  };

  // Phones lay each row out as a grid with the nutrient name on its own line, which drops the implicit table roles.
  const row = 'border-b max-sm:grid max-sm:grid-cols-(--foods) max-sm:gap-x-2 max-sm:py-2';
  const nameCell = 'text-left font-normal max-sm:col-span-full max-sm:text-xs max-sm:text-muted sm:py-1.5';
  const valueCell = 'text-right max-sm:min-w-0 sm:py-1.5 sm:pl-4';

  return (
    <div className="space-y-4">
      <div className="flex gap-2 text-sm">
        {(['100g', 'serve'] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-md border px-3 py-1.5 ${mode === m ? 'border-accent text-accent' : 'border-line text-muted hover:text-ink'}`}
          >
            {m === '100g' ? 'Per 100 g' : 'Per default serve'}
          </button>
        ))}
      </div>
      <table
        role="table"
        className="w-full table-fixed text-sm max-sm:block"
        style={{ '--foods': `repeat(${foods.length}, minmax(0, 1fr))` } as React.CSSProperties}
      >
        <thead role="rowgroup" className="max-sm:block">
          <tr role="row" className={`${row} border-line text-left align-bottom`}>
            <th role="columnheader" className="w-48 py-2 font-normal text-muted max-sm:sr-only">Nutrient</th>
            {foods.map((f, i) => (
              <th role="columnheader" key={f.id} className="text-right font-medium max-sm:min-w-0 sm:py-2 sm:pl-4">
                <Link href={foodHref(f.id)} className="line-clamp-3 hyphens-auto break-words hover:underline max-sm:text-[11px] sm:line-clamp-2">
                  {f.plainName}
                </Link>
                <div className="mt-1 text-xs font-normal text-muted">
                  {mode === 'serve' ? `${formatAmount(grams[i])} g` : '100 g'}
                  <span className="max-sm:hidden"> · </span>
                  <button aria-label={`Remove ${f.plainName}`} className="hover:text-danger max-sm:block max-sm:w-full max-sm:text-right" onClick={() => remove(f)}>
                    remove
                  </button>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-sm:block">
          {keys.map((k) => {
            const values = amounts.map((a) => a[k] ?? null);
            const dir = betterDirection(k);
            const top = dir ? bestIndex(values, dir) : null;
            const best = top !== null && qualities[top][k] !== 'estimated' ? top : null;
            const def = NUTRIENT_BY_KEY[k];
            const t = targets[k];
            const showPct = !!t && t.kind !== 'limit';
            return (
              <Fragment key={k}>
                <tr role="row" className={`${row} border-line/60`}>
                  <th role="rowheader" scope="row" className={nameCell}>
                    {def.name}
                  </th>
                  {values.map((v, i) => (
                    <td role="cell" key={i} className={`${valueCell} tabular-nums ${best === i ? 'font-semibold text-accent' : ''}`}>
                      <div className="flex justify-end max-sm:flex-col max-sm:items-end sm:flex-wrap sm:items-baseline">
                        {v === null ? <span className="text-muted">-</span> : <span>{`${formatAmount(v)} ${formatUnit(def.unit)}`}</span>}
                        <span className="text-xs font-normal text-muted sm:ml-2 sm:w-10">{showPct && v !== null ? formatPct(v / t!.amount) : ''}</span>
                        <QualityMark quality={qualities[i][k]} className="sm:order-first sm:mr-1.5" />
                      </div>
                    </td>
                  ))}
                </tr>
                {k === 'protein' && (
                  <tr role="row" className={`${row} border-line/60`}>
                    <th role="rowheader" scope="row" className={nameCell}>
                      Protein type
                    </th>
                    {foods.map((f) => (
                      <td
                        role="cell"
                        key={f.id}
                        className={`${valueCell} max-sm:text-xs ${f.proteinType === 'complete' ? 'text-accent' : f.proteinType ? 'text-warn' : 'text-muted'}`}
                      >
                        {proteinTypeText(f) ?? '-'}
                        {f.proteinBasis === 'estimated' && <QualityMark quality="estimated" className="ml-1.5" />}
                        <span className="ml-2 inline-block w-10 max-sm:hidden" />
                      </td>
                    ))}
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

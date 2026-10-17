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
import { amountsFor } from '@/lib/serving';
import { parseSavedList, useStore } from '@/lib/store';
import type { FoodDetail } from '@/lib/types';
import { proteinTypeText } from './ProteinType';

const MACROS: NutrientKey[] = ['energy_kj', 'protein', 'carbs', 'fat', 'sat_fat', 'sugars', 'fibre', 'sodium'];

export function CompareView({ foods }: { foods: FoodDetail[] }) {
  const router = useRouter();
  const [profile] = useStore('profile', parseProfile);
  const [compare, setCompare] = useStore('compare', parseSavedList);
  const [mode, setMode] = useState<'100g' | 'serve'>('100g');
  const targets = targetsFor(profile);
  const grams = foods.map((f) => (mode === 'serve' ? (f.portions.find((p) => p.isDefault)?.grams ?? 100) : 100));
  const amounts = foods.map((f, i) => amountsFor(f.nutrients, grams[i]));
  const keys = [...MACROS, ...orderMicros(profile)];

  const remove = (f: FoodDetail) => {
    setCompare(compare.filter((x) => x.id !== f.id));
    const rest = foods.filter((x) => x.id !== f.id).map((x) => encodeURIComponent(x.id));
    router.replace(rest.length ? `/compare?ids=${rest.join(',')}` : '/compare');
  };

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
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="border-b border-line text-left align-bottom">
            <th className="w-48 py-2 font-normal text-muted">Nutrient</th>
            {foods.map((f, i) => (
              <th key={f.id} className="py-2 pl-4 text-right font-medium">
                <Link href={`/food/${f.id}`} className="line-clamp-2 hover:underline">
                  {f.name}
                </Link>
                <div className="mt-1 text-xs font-normal text-muted">
                  {mode === 'serve' ? `${formatAmount(grams[i])} g` : '100 g'} ·{' '}
                  <button className="hover:text-danger" onClick={() => remove(f)}>
                    remove
                  </button>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const values = amounts.map((a) => a[k] ?? null);
            const dir = betterDirection(k);
            const best = dir ? bestIndex(values, dir) : null;
            const def = NUTRIENT_BY_KEY[k];
            const t = targets[k];
            const showPct = !!t && t.kind !== 'limit';
            return (
              <Fragment key={k}>
                <tr className="border-b border-line/60">
                  <td className="py-1.5">{def.name}</td>
                  {values.map((v, i) => (
                    <td key={i} className={`py-1.5 pl-4 text-right tabular-nums ${best === i ? 'font-semibold text-accent' : ''}`}>
                      {v === null ? <span className="text-muted">-</span> : `${formatAmount(v)} ${formatUnit(def.unit)}`}
                      <span className="ml-2 inline-block w-10 text-xs font-normal text-muted">
                        {showPct && v !== null ? formatPct(v / t!.amount) : ''}
                      </span>
                    </td>
                  ))}
                </tr>
                {k === 'protein' && (
                  <tr className="border-b border-line/60">
                    <td className="py-1.5">Protein type</td>
                    {foods.map((f) => (
                      <td
                        key={f.id}
                        className={`py-1.5 pl-4 text-right ${f.proteinType === 'complete' ? 'text-accent' : f.proteinType ? 'text-warn' : 'text-muted'}`}
                      >
                        {proteinTypeText(f) ?? '-'}
                        <span className="ml-2 inline-block w-10" />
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

'use client';
import { useMemo, useState } from 'react';
import { formatAmount } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { amountsFor, scale } from '@/lib/serving';
import { useStore } from '@/lib/store';
import { isNutrientKey, type NutrientKey } from '@/lib/nutrients';
import type { FoodDetail, Quality } from '@/lib/types';
import { warningsFor } from '@/lib/warnings';
import { MacroCard } from './MacroCard';
import { MicroList } from './MicroList';
import { buildMicroRows } from './micro-rows';
import { ServingPicker } from './ServingPicker';

export function FoodView({ food }: { food: FoodDetail }) {
  const [profile] = useStore('profile', parseProfile);
  const [grams, setGrams] = useState(food.portions.find((p) => p.isDefault)?.grams ?? 100);
  const amounts = useMemo(() => amountsFor(food.nutrients, grams), [food, grams]);
  const warnings = useMemo(() => warningsFor(amounts, targetsFor(profile)), [amounts, profile]);
  const rows = useMemo(() => buildMicroRows(food, grams, profile), [food, grams, profile]);
  const qualities = useMemo(() => {
    const q: Partial<Record<NutrientKey, Quality>> = {};
    for (const n of food.nutrients) if (isNutrientKey(n.key)) q[n.key] = n.quality;
    return q;
  }, [food]);
  const raw = food.nutrients.filter((n) => n.key.startsWith('raw:'));
  return (
    <div className="space-y-6">
      <ServingPicker portions={food.portions} grams={grams} onChange={setGrams} />
      <MacroCard amounts={amounts} qualities={qualities} warnings={warnings} />
      <MicroList rows={rows} />
      {raw.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Other components ({raw.length})</summary>
          <ul className="mt-3 grid grid-cols-2 gap-x-10 gap-y-1">
            {raw.map((n) => (
              <li key={n.key} className="flex justify-between gap-4">
                <span className="truncate">{n.key.slice(4)}</span>
                <span className="tabular-nums text-muted">{formatAmount(scale(n.per100, grams))}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

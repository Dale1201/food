'use client';
import { useMemo, useState } from 'react';
import { tipsFor } from '@/lib/absorption';
import { formatAmount } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { amountsFor, scale } from '@/lib/serving';
import { useStore } from '@/lib/store';
import { qualitiesOf } from '@/lib/totals';
import type { Db } from '@/lib/db';
import type { FoodDetail } from '@/lib/types';
import { warningsFor } from '@/lib/warnings';
import { AbsorptionTips } from './AbsorptionTips';
import { AddToDay } from './AddToDay';
import { DailyNeed } from './DailyNeed';
import { Ingredients } from './Ingredients';
import { MacroCard } from './MacroCard';
import { ProteinPairing } from './ProteinPairing';
import { ProteinType } from './ProteinType';
import { MicroList } from './MicroList';
import { buildMicroRows } from './micro-rows';
import { OtherNutrients } from './OtherNutrients';
import { ServingPicker, servingOf, servingOfGrams } from './ServingPicker';
import { ServingVisual } from './ServingVisual';

export function FoodView({ db, food, initialGrams }: { db: Db; food: FoodDetail; initialGrams?: number }) {
  const [profile] = useStore('profile', parseProfile);
  const [serving, setServing] = useState(() => {
    const listed = food.portions.find((p) => p.grams === initialGrams);
    // Menu items come in set sizes, so an unknown one opens at the usual serve.
    if (initialGrams && !listed && !food.chainName) return servingOfGrams(initialGrams);
    return servingOf(listed ?? food.portions.find((p) => p.isDefault) ?? { label: '100 g', grams: 100 });
  });
  const grams = serving.portion.grams * serving.qty;
  const amounts = useMemo(() => amountsFor(food.nutrients, grams), [food, grams]);
  const warnings = useMemo(() => warningsFor(amounts, targetsFor(profile)), [amounts, profile]);
  const rows = useMemo(() => buildMicroRows(food, grams, profile), [food, grams, profile]);
  const tips = useMemo(() => tipsFor(food, amounts, profile), [food, amounts, profile]);
  const qualities = useMemo(() => qualitiesOf(food.nutrients), [food]);
  const raw = food.nutrients.filter((n) => n.key.startsWith('raw:'));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ServingPicker portions={food.portions} serving={serving} onChange={setServing} />
        <AddToDay food={food} portion={serving.portion} qty={serving.qty} />
      </div>
      <ServingVisual food={food} grams={grams} />
      <DailyNeed food={food} profile={profile} grams={grams} onServe={(g) => setServing(servingOfGrams(g))} />
      <MacroCard amounts={amounts} qualities={qualities} warnings={warnings} proteinNote={<ProteinType food={food} />} />
      <Ingredients ingredients={food.ingredients} grams={grams} />
      <ProteinPairing db={db} food={food} grams={grams} diet={profile.diet} />
      <MicroList rows={rows} />
      <AbsorptionTips tips={tips} />
      <OtherNutrients amounts={amounts} qualities={qualities} missing={{}} />
      {raw.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Other components ({raw.length})</summary>
          <ul className="mt-3 grid grid-cols-1 gap-x-10 sm:grid-cols-2 gap-y-1">
            {raw.map((n) => (
              <li key={n.key} className="flex justify-between gap-4">
                <span className="min-w-0">{n.key.slice(4)}</span>
                <span className="shrink-0 tabular-nums text-muted">{formatAmount(scale(n.per100, grams))}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

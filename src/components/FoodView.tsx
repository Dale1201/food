'use client';
import { useMemo, useState } from 'react';
import { tipsFor } from '@/lib/absorption';
import { formatAmount } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { amountsFor, scale } from '@/lib/serving';
import { useStore } from '@/lib/store';
import { qualitiesOf } from '@/lib/totals';
import type { ItemPortion } from '@/lib/day';
import type { FoodDetail } from '@/lib/types';
import { warningsFor } from '@/lib/warnings';
import { AbsorptionTips } from './AbsorptionTips';
import { AddToDay } from './AddToDay';
import { MacroCard } from './MacroCard';
import { ProteinType } from './ProteinType';
import { MicroList } from './MicroList';
import { buildMicroRows } from './micro-rows';
import { OtherNutrients } from './OtherNutrients';
import { ServingPicker } from './ServingPicker';
import { ServingVisual } from './ServingVisual';

export function FoodView({ food }: { food: FoodDetail }) {
  const [profile] = useStore('profile', parseProfile);
  const [sel, setSel] = useState<{ portion: ItemPortion; qty: number }>(() => {
    const p = food.portions.find((x) => x.isDefault);
    return { portion: p ? { label: p.label, grams: p.grams } : { label: '100 g', grams: 100 }, qty: 1 };
  });
  const grams = sel.portion.grams * sel.qty;
  const amounts = useMemo(() => amountsFor(food.nutrients, grams), [food, grams]);
  const warnings = useMemo(() => warningsFor(amounts, targetsFor(profile)), [amounts, profile]);
  const rows = useMemo(() => buildMicroRows(food, grams, profile), [food, grams, profile]);
  const tips = useMemo(() => tipsFor(food, amounts, profile), [food, amounts, profile]);
  const qualities = useMemo(() => qualitiesOf(food.nutrients), [food]);
  const raw = food.nutrients.filter((n) => n.key.startsWith('raw:'));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ServingPicker portions={food.portions} grams={grams} onChange={(portion, qty) => setSel({ portion, qty })} />
        <AddToDay food={food} portion={sel.portion} qty={sel.qty} />
      </div>
      <ServingVisual food={food} grams={grams} />
      <MacroCard amounts={amounts} qualities={qualities} warnings={warnings} proteinNote={<ProteinType food={food} />} />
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

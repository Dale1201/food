'use client';
import { useMemo } from 'react';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { useStore } from '@/lib/store';
import type { Totals } from '@/lib/totals';
import { formatAmount } from '@/lib/format';
import { warningsFor } from '@/lib/warnings';
import { MacroCard } from '../MacroCard';
import { MicroList } from '../MicroList';
import { microRowsFromAmounts } from '../micro-rows';
import { OtherNutrients } from '../OtherNutrients';

export function DayTotals({ totals, protein }: { totals: Totals; protein: { complete: number; incomplete: number; unknown: number } }) {
  const [profile] = useStore('profile', parseProfile);
  const warnings = useMemo(() => warningsFor(totals.amounts, targetsFor(profile), 1), [totals, profile]);
  const rows = useMemo(() => microRowsFromAmounts(totals.amounts, totals.qualities, profile, totals.missing), [totals, profile]);
  return (
    <section className="space-y-6" data-testid="day-totals">
      <h2 className="text-lg font-semibold tracking-tight">Day total</h2>
      <MacroCard
        amounts={totals.amounts}
        qualities={totals.qualities}
        warnings={warnings}
        missing={totals.missing}
        proteinNote={
          <span data-testid="protein-split" className="block text-[11px] leading-snug text-muted" title="Protein grams by source: complete = all 9 essential amino acids">
            {(
              [
                ['Complete', protein.complete, 'text-accent'],
                ['Incomplete', protein.incomplete, 'text-warn'],
                ['Unknown', protein.unknown, ''],
              ] as const
            )
              .filter(([, g]) => g >= 0.05)
              .map(([label, g, cls]) => (
                <span key={label} className={`block ${cls}`}>
                  {label} {formatAmount(g)} g
                </span>
              ))}
          </span>
        }
      />
      <MicroList rows={rows} />
      <OtherNutrients {...totals} />
    </section>
  );
}

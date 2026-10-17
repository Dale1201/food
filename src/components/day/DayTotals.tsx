'use client';
import { useMemo } from 'react';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { useStore } from '@/lib/store';
import type { Totals } from '@/lib/totals';
import { warningsFor } from '@/lib/warnings';
import { MacroCard } from '../MacroCard';
import { MicroList } from '../MicroList';
import { microRowsFromAmounts } from '../micro-rows';

export function DayTotals({ totals }: { totals: Totals }) {
  const [profile] = useStore('profile', parseProfile);
  const warnings = useMemo(() => warningsFor(totals.amounts, targetsFor(profile), 1), [totals, profile]);
  const rows = useMemo(() => microRowsFromAmounts(totals.amounts, totals.qualities, profile, totals.missing), [totals, profile]);
  return (
    <section className="space-y-6" data-testid="day-totals">
      <h2 className="text-lg font-semibold tracking-tight">Day total</h2>
      <MacroCard amounts={totals.amounts} qualities={totals.qualities} warnings={warnings} missing={totals.missing} />
      <MicroList rows={rows} />
    </section>
  );
}

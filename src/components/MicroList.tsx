'use client';
import { useState } from 'react';
import { formatAmount, formatPct, formatUnit } from '@/lib/format';
import { Badge } from './Badge';
import type { MicroRow } from './micro-rows';
import { NutrientBar } from './NutrientBar';

const TOP = 12;

export function MicroList({ rows }: { rows: MicroRow[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, TOP);
  return (
    <section>
      <h2 className="mb-3 text-sm font-medium text-muted">Vitamins and minerals, most important for you first (% of your daily target)</h2>
      <ul className="space-y-2.5" data-testid="micros">
        {shown.map((r) => (
          <li key={r.key} className="grid grid-cols-[13rem_1fr_7rem_3.5rem] items-center gap-4 text-sm">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate">{r.name}</span>
              {r.quality && r.quality !== 'measured' && <Badge kind={r.quality} />}
            </span>
            <NutrientBar fraction={r.fraction} tone={r.overUl ? 'danger' : 'accent'} />
            <span className="text-right tabular-nums text-muted" title={r.missingCount ? `${r.missingCount} item${r.missingCount > 1 ? 's' : ''} without data` : undefined}>
              {r.amount === null ? 'no data' : `${r.missingCount ? '≥ ' : ''}${formatAmount(r.amount)} ${formatUnit(r.unit)}`}
              {r.missingCount > 0 && <span className="block text-[11px]">{r.missingCount} item{r.missingCount > 1 ? 's' : ''} no data</span>}
            </span>
            <span className={`text-right tabular-nums ${r.overUl ? 'text-danger' : ''}`}>{r.fraction === null ? '-' : formatPct(r.fraction)}</span>
          </li>
        ))}
      </ul>
      {rows.length > TOP && (
        <button onClick={() => setAll(!all)} className="mt-4 text-sm text-accent hover:underline">
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}

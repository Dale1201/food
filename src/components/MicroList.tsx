import { formatAmount, formatPct, formatUnit } from '@/lib/format';
import { Badge } from './Badge';
import { groupMicroRows, type MicroRow } from './micro-rows';
import { NutrientBar } from './NutrientBar';

const items = (n: number) => `${n} item${n > 1 ? 's' : ''}`;

function Row({ row: r }: { row: MicroRow }) {
  return (
    <li className="text-sm">
      <div className="mb-1 flex items-baseline gap-2">
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="min-w-0">{r.name}</span>
          {r.quality && r.quality !== 'measured' && <Badge kind={r.quality} />}
        </span>
        <span className="shrink-0 text-right tabular-nums text-muted" title={r.missingCount ? `${items(r.missingCount)} without data` : undefined}>
          {r.amount === null ? 'no data' : `${r.missingCount ? '≥ ' : ''}${formatAmount(r.amount)} ${formatUnit(r.unit)}`}
          {r.missingCount > 0 && <span className="block text-[11px]">{items(r.missingCount)} no data</span>}
        </span>
        <span className={`w-12 shrink-0 text-right tabular-nums ${r.overUl ? 'text-danger' : ''}`}>{r.fraction === null ? '-' : formatPct(r.fraction)}</span>
      </div>
      <NutrientBar fraction={r.fraction} tone={r.overUl ? 'danger' : 'accent'} />
    </li>
  );
}

export function MicroList({ rows }: { rows: MicroRow[] }) {
  return (
    <div>
      <p className="mb-4 text-sm text-muted">% of your daily target, most important for you first</p>
      {/* Vitamins fill the first column; minerals and omega-3 share the second. */}
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 md:grid-rows-[auto_1fr] md:*:first:row-span-2">
        {groupMicroRows(rows).map(({ group, title, rows }) => (
          <section key={group}>
            <h2 className="mb-3 font-medium">{title}</h2>
            <ul className="space-y-3" data-testid={`micros-${group}`}>
              {rows.map((r) => (
                <Row key={r.key} row={r} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

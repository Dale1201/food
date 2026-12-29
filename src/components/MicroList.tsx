import { formatPct } from '@/lib/format';
import { groupMicroRows, type MicroRow } from './micro-rows';
import { NutrientAmount } from './NutrientAmount';
import { NutrientBar } from './NutrientBar';

function Row({ row: r }: { row: MicroRow }) {
  return (
    <li className="text-sm">
      <div className="mb-1 flex items-baseline gap-2">
        <NutrientAmount row={r} />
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

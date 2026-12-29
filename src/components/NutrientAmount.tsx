import { formatAmount, formatUnit } from '@/lib/format';
import { Badge } from './Badge';
import type { AmountRow } from './micro-rows';

const items = (n: number) => `${n} item${n > 1 ? 's' : ''}`;

export function NutrientAmount({ row: r }: { row: AmountRow }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <span className="min-w-0">{r.name}</span>
        {r.quality && r.quality !== 'measured' && <Badge kind={r.quality} />}
      </span>
      <span className="shrink-0 text-right tabular-nums text-muted" title={r.missingCount ? `${items(r.missingCount)} without data` : undefined}>
        {r.amount === null ? 'no data' : `${r.missingCount ? '≥ ' : ''}${formatAmount(r.amount)} ${formatUnit(r.unit)}`}
        {r.missingCount > 0 && <span className="block text-[11px]">{items(r.missingCount)} no data</span>}
      </span>
    </>
  );
}

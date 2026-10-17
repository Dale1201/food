import Link from 'next/link';
import { formatAmount } from '@/lib/format';
import { kcal, scale } from '@/lib/serving';
import type { FoodSummary } from '@/lib/types';
import { Badge } from './Badge';

export function FoodRow({ food }: { food: FoodSummary }) {
  const p = food.defaultPortion ?? { label: '100 g', grams: 100, isDefault: true };
  const e = food.energyKjPer100;
  const pr = food.proteinPer100;
  return (
    <Link href={`/food/${food.id}`} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-surface">
      <span className="min-w-0 flex-1 truncate">{food.name}</span>
      {food.chainName ? (
        <Badge kind={food.source === 'chain' ? 'chain' : 'usda'} label={food.chainName} />
      ) : (
        <Badge kind={food.source} />
      )}
      <span className="w-52 shrink-0 text-right text-sm tabular-nums text-muted">
        {e != null ? `${formatAmount(kcal(scale(e, p.grams)))} kcal` : '-'}
        {pr != null && ` · ${formatAmount(scale(pr, p.grams))} g protein`}
        <span className="block truncate text-xs">per {p.label}</span>
      </span>
      <span className="w-6 shrink-0 text-center text-sm font-semibold text-muted" title="Nutrient density grade">
        {food.grade ?? '-'}
      </span>
    </Link>
  );
}

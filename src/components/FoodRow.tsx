import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatAmount } from '@/lib/format';
import { kcal, scale } from '@/lib/serving';
import type { FoodSummary } from '@/lib/types';
import { Badge } from './Badge';

export function FoodRow({ food, action, card = false }: { food: FoodSummary; action?: ReactNode; card?: boolean }) {
  const p = food.defaultPortion ?? { label: '100 g', grams: 100, isDefault: true };
  const e = food.energyKjPer100;
  const pr = food.proteinPer100;
  return (
    <div className={`flex items-center gap-2 ${card ? 'rounded-lg border border-line bg-surface pl-1 hover:border-accent' : 'rounded-md hover:bg-surface'}`}>
      <Link href={`/food/${food.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2">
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
      {action && <div className="pr-2">{action}</div>}
    </div>
  );
}

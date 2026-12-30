import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatAmount } from '@/lib/format';
import { photoFor } from '@/lib/photo';
import { foodHref } from '@/lib/routes';
import { kcal, scale } from '@/lib/serving';
import type { FoodSummary } from '@/lib/types';
import { Badge } from './Badge';
import { PhotoThumb } from './PhotoThumb';

interface Props {
  food: FoodSummary;
  action?: ReactNode;
  card?: boolean;
  /** Replaces the source badge where the page already names the source. */
  badge?: ReactNode;
}

export function FoodRow({ food, action, card = false, badge }: Props) {
  const p = food.defaultPortion ?? { label: '100 g', grams: 100, isDefault: true };
  const e = food.energyKjPer100;
  const pr = food.proteinPer100;
  return (
    <div className={`flex items-center gap-2 ${card ? 'rounded-lg border border-line bg-surface pl-1 hover:border-accent' : 'hover:bg-surface sm:rounded-md'}`}>
      <Link href={foodHref(food.id)} className={`flex min-w-0 flex-1 items-center gap-3 py-2 sm:px-3 ${card ? 'px-3' : ''}`}>
        <PhotoThumb photo={photoFor(food)} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <span className="line-clamp-2 min-w-0 sm:block sm:flex-1 sm:truncate">{food.name}</span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:contents">
            {badge ?? <Badge kind={food.source} label={food.chainName ?? undefined} />}
            <span className="min-w-0 text-xs tabular-nums text-muted sm:w-52 sm:shrink-0 sm:text-right sm:text-sm">
              {e != null ? `${formatAmount(kcal(scale(e, p.grams)))} kcal` : '-'}
              {pr != null && ` · ${formatAmount(scale(pr, p.grams))} g protein`}
              <span className="block truncate text-xs">per {p.label}</span>
            </span>
          </span>
        </span>
        <span className="w-6 shrink-0 text-center text-sm font-semibold text-muted" title="Nutrient density grade">
          {food.grade ?? '-'}
        </span>
      </Link>
      {action && <div className="pr-2">{action}</div>}
    </div>
  );
}

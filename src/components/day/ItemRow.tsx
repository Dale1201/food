'use client';
import Link from 'next/link';
import { useState } from 'react';
import { GRAMS_PORTION, itemGrams, MAX_QTY, parseQty, type DayItem, type ItemPortion } from '@/lib/day';
import { formatAmount } from '@/lib/format';
import { foodHref } from '@/lib/routes';
import { kcal, scale } from '@/lib/serving';
import type { FoodDetail } from '@/lib/types';

const portionKey = (p: ItemPortion) => `${p.label}|${p.grams}`;

export function ItemRow({
  item,
  food,
  onChange,
  onRemove,
}: {
  item: DayItem;
  food: FoodDetail | null | undefined;
  onChange: (patch: { qty?: number; portion?: ItemPortion }) => void;
  onRemove: () => void;
}) {
  const name = food?.plainName ?? item.name;
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const q = draft === null ? null : parseQty(draft);
    if (q !== null) onChange({ qty: q });
    setDraft(null);
  };
  const options: ItemPortion[] = [...(food?.portions ?? []).map((p) => ({ label: p.label, grams: p.grams })), { label: '100 g', grams: 100 }, GRAMS_PORTION];
  if (!options.some((o) => portionKey(o) === portionKey(item.portion))) options.unshift(item.portion);
  const unique = options.filter((o, i) => options.findIndex((x) => portionKey(x) === portionKey(o)) === i);
  const kj = food?.nutrients.find((n) => n.key === 'energy_kj')?.per100;
  const remove = (
    <button onClick={onRemove} aria-label={`Remove ${name}`} className="-mr-3 grid size-10 shrink-0 sm:mr-0 place-items-center sm:order-last sm:size-7 rounded-full text-muted hover:bg-danger/10 hover:text-danger">
      ×
    </button>
  );
  if (food === null) {
    return (
      <li className="flex items-center gap-3 py-2 text-sm">
        <span className="min-w-0 flex-1 truncate text-muted">
          {item.name} <span className="text-xs">(food not found)</span>
        </span>
        {remove}
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2 text-sm sm:flex-nowrap" data-testid="day-item">
      <Link href={foodHref(item.foodId)} className="line-clamp-2 min-w-0 flex-1 basis-3/4 hover:underline sm:block sm:basis-0 sm:truncate">
        {name}
      </Link>
      {remove}
      <input
        aria-label={`Quantity of ${name}`}
        inputMode="decimal"
        value={draft ?? String(item.qty)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-16 rounded-md border border-line bg-bg px-2 py-1 text-right tabular-nums"
      />
      <select
        aria-label={`Portion of ${name}`}
        value={portionKey(item.portion)}
        onChange={(e) => {
          const portion = unique.find((o) => portionKey(o) === e.target.value)!;
          onChange({ portion, qty: portion.label === 'g' ? Math.min(MAX_QTY, Math.max(1, Math.round(itemGrams(item)))) : 1 });
        }}
        className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 py-1 sm:w-48 sm:flex-none"
      >
        {unique.map((o) => (
          <option key={portionKey(o)} value={portionKey(o)}>
            {o.label === 'g' ? 'grams' : o.label === `${Math.round(o.grams)} g` ? o.label : `${o.label} (${Math.round(o.grams)} g)`}
          </option>
        ))}
      </select>
      <span className="w-20 shrink-0 text-right tabular-nums text-muted" data-testid="item-kcal">
        {kj === undefined ? (food === undefined ? '…' : '-') : `${formatAmount(kcal(scale(kj, itemGrams(item))))} kcal`}
      </span>
    </li>
  );
}

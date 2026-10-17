'use client';
import Link from 'next/link';
import { useState } from 'react';
import { GRAMS_PORTION, itemGrams, MAX_QTY, parseQty, type DayItem, type ItemPortion } from '@/lib/day';
import { formatAmount } from '@/lib/format';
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
    <button onClick={onRemove} aria-label={`Remove ${item.name}`} className="grid size-7 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger">
      ×
    </button>
  );
  if (food === null) {
    return (
      <li className="flex items-center gap-3 py-2 text-sm">
        <span className="min-w-0 flex-1 truncate text-muted">
          {item.name} <span className="text-xs">(food not found in the current data)</span>
        </span>
        {remove}
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 py-2 text-sm" data-testid="day-item">
      <Link href={`/food/${item.foodId}`} className="min-w-0 flex-1 truncate hover:underline">
        {item.name}
      </Link>
      <input
        aria-label={`Quantity of ${item.name}`}
        inputMode="decimal"
        value={draft ?? String(item.qty)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-16 rounded-md border border-line bg-bg px-2 py-1 text-right tabular-nums"
      />
      <select
        aria-label={`Portion of ${item.name}`}
        value={portionKey(item.portion)}
        onChange={(e) => {
          const portion = unique.find((o) => portionKey(o) === e.target.value)!;
          onChange({ portion, qty: portion.label === 'g' ? Math.min(MAX_QTY, Math.max(1, Math.round(itemGrams(item)))) : 1 });
        }}
        className="w-48 rounded-md border border-line bg-bg px-2 py-1"
      >
        {unique.map((o) => (
          <option key={portionKey(o)} value={portionKey(o)}>
            {o.label === 'g' ? 'grams' : o.label === `${Math.round(o.grams)} g` ? o.label : `${o.label} (${Math.round(o.grams)} g)`}
          </option>
        ))}
      </select>
      <span className="w-20 text-right tabular-nums text-muted" data-testid="item-kcal">
        {kj === undefined ? (food === undefined ? '…' : '-') : `${formatAmount(kcal(scale(kj, itemGrams(item))))} kcal`}
      </span>
      {remove}
    </li>
  );
}

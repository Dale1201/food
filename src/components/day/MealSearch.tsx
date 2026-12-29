'use client';
import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { searchFoods } from '@/lib/queries';
import { newFoodHref } from '@/lib/routes';
import type { FoodSummary } from '@/lib/types';
import { useDb } from '@/lib/useDb';
import { Badge } from '../Badge';

export function MealSearch({ mealName, onPick }: { mealName: string; onPick: (food: FoodSummary) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(true);
  const data = useDb();
  const query = useDeferredValue(q);
  const foods = useMemo(() => (data.status === 'ready' && query.trim() ? searchFoods(data.db, query.slice(0, 100), 8) : null), [data, query]);
  const shown = open && q.trim() ? foods : null;
  return (
    <div
      className="relative"
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => e.key === 'Escape' && setQ('')}
        placeholder={`Add food to ${mealName.toLowerCase()}…`}
        aria-label={`Add food to ${mealName}`}
        className="w-full rounded-md border border-line bg-bg px-3 py-1.5 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
      />
      {shown && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-line bg-surface shadow-lg" data-testid="meal-search-results">
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-muted">No foods match.</li>}
          {shown.map((f) => (
            <li key={f.id}>
              <button
                onClick={() => {
                  onPick(f);
                  setQ('');
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-bg max-sm:min-h-11"
              >
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                {f.source === 'custom' && <Badge kind="custom" />}
                <span className="shrink-0 text-xs text-muted">{f.chainName ?? f.defaultPortion?.label ?? '100 g'}</span>
              </button>
            </li>
          ))}
          <li className="border-t border-line">
            <Link prefetch={false} href={newFoodHref(q, mealName.toLowerCase())} className="flex items-center px-3 py-2 text-sm text-accent hover:bg-bg max-sm:min-h-11">
              Add a food from its packet label
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}

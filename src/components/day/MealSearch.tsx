'use client';
import { useEffect, useState } from 'react';
import type { FoodSummary } from '@/lib/types';

export function MealSearch({ mealName, onPick }: { mealName: string; onPick: (food: FoodSummary) => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<{ q: string; foods: FoodSummary[] } | null>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!q.trim()) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((foods: FoodSummary[]) => setResults({ q, foods: foods.slice(0, 8) }))
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);
  const shown = open && q.trim() && results?.q === q ? results.foods : null;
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
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-bg"
              >
                <span className="truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-muted">{f.chainName ?? f.defaultPortion?.label ?? '100 g'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import type { FoodSummary } from '@/lib/types';
import { FoodRow } from './FoodRow';

export function SearchBox() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<{ q: string; foods: FoodSummary[] } | null>(null);

  useEffect(() => {
    if (!q.trim()) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((foods: FoodSummary[]) => setResults({ q, foods }))
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const shown = q.trim() ? results : null;
  return (
    <div>
      <input
        autoFocus
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search ingredients, dishes or fast food, e.g. spinach, wicked wings, big mac"
        aria-label="Search foods"
        className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-lg outline-none placeholder:text-muted focus:border-accent"
      />
      {shown && (
        <div className="mt-3 divide-y divide-line" data-testid="results">
          {shown.foods.length === 0 ? (
            <p className="px-3 py-6 text-muted">No foods match &ldquo;{shown.q}&rdquo;.</p>
          ) : (
            shown.foods.map((f) => <FoodRow key={f.id} food={f} />)
          )}
        </div>
      )}
    </div>
  );
}

'use client';
import { useSearchParams } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { searchFoods } from '@/lib/queries';
import type { Db } from '@/lib/db';
import { SearchResults } from './SearchResults';
import { WithDb } from './WithDb';

const LIMIT = 120;

export function SearchBox() {
  const urlQuery = useSearchParams().get('q') ?? '';
  return <Search key={urlQuery} initial={urlQuery} />;
}

export function SearchInput({ value, onChange }: { value: string; onChange?: (q: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On a touch screen, focusing would open the keyboard over the page.
    if (matchMedia('(pointer: fine)').matches) ref.current?.focus();
  }, []);
  return (
    <input
      ref={ref}
      type="search"
      enterKeyHint="search"
      value={value}
      readOnly={!onChange}
      onChange={(e) => onChange?.(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      placeholder="Search foods, e.g. spinach or big mac"
      aria-label="Search foods"
      className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-lg outline-none placeholder:text-muted focus:border-accent"
    />
  );
}

function Search({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const shown = useDeferredValue(q);
  // Saves the search in this history entry when leaving for a food, so Back returns to the same results.
  const rememberQuery = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('a')) window.history.replaceState(null, '', `/?q=${encodeURIComponent(q)}`);
  };
  return (
    <div>
      <SearchInput value={q} onChange={setQ} />
      {shown.trim() && (
        <div className="mt-6" data-testid="results" onClickCapture={rememberQuery}>
          <WithDb>{(db) => <Results db={db} q={shown} />}</WithDb>
        </div>
      )}
    </div>
  );
}

function Results({ db, q }: { db: Db; q: string }) {
  const foods = useMemo(() => searchFoods(db, q.slice(0, 100), LIMIT), [db, q]);
  if (!foods.length) return <p className="px-3 py-6 text-muted">No foods match &ldquo;{q}&rdquo;.</p>;
  return <SearchResults foods={foods} query={q} />;
}

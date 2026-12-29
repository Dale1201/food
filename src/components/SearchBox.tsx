'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { searchFoods } from '@/lib/queries';
import type { Db } from '@/lib/db';
import { newFoodHref } from '@/lib/routes';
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
    if (q.trim() && (e.target as Element).closest('a')) window.history.replaceState(null, '', `/?q=${encodeURIComponent(q)}`);
  };
  return (
    <div onClickCapture={rememberQuery}>
      <SearchInput value={q} onChange={setQ} />
      {!shown.trim() && <AddFromLabel name="" />}
      {shown.trim() && (
        <div data-testid="results">
          <WithDb>{(db) => <Results db={db} q={shown} />}</WithDb>
        </div>
      )}
    </div>
  );
}

function AddFromLabel({ name }: { name: string }) {
  return (
    <Link prefetch={false} href={newFoodHref(name)} className="mt-1 inline-block py-2 text-sm text-muted underline hover:text-ink max-sm:py-2.5">
      Add a food from its packet label
    </Link>
  );
}

function Results({ db, q }: { db: Db; q: string }) {
  const foods = useMemo(() => searchFoods(db, q.slice(0, 100), LIMIT), [db, q]);
  if (!foods.length) {
    return (
      <div className="space-y-4 py-6">
        <p className="text-muted">No foods match &ldquo;{q}&rdquo;. Packaged brands are not in the data, but you can type one in from its label.</p>
        <Link prefetch={false} href={newFoodHref(q)} className="inline-block rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-bg hover:opacity-90">
          Add this food
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <AddFromLabel name={q} />
      <SearchResults foods={foods} query={q} />
    </div>
  );
}

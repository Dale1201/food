'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { parseCustomFoods } from '@/lib/custom-foods';
import { foodHref } from '@/lib/routes';
import { plainNamesOf } from '@/lib/queries';
import { parseSavedList, useStore, type SavedFood, type StoreKey } from '@/lib/store';
import { useDb } from '@/lib/useDb';

function List({ title, storeKey, parse = parseSavedList }: { title: string; storeKey: StoreKey; parse?: (raw: unknown) => SavedFood[] }) {
  const [items] = useStore(storeKey, parse);
  const db = useDb();
  const names = useMemo(() => (db.status === 'ready' ? plainNamesOf(db.db, items.map((f) => f.id)) : null), [db, items]);
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-sm font-medium text-muted">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((f) => (
          <li key={f.id} className="max-w-full">
            <Link href={foodHref(f.id)} className="block rounded-3xl border border-line bg-surface px-3 py-2.5 text-sm leading-5 sm:py-1 hover:border-accent">
              {names?.get(f.id) ?? f.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SavedLists() {
  return (
    <div className="mt-10 space-y-6">
      <List title="Favourites" storeKey="favourites" />
      <List title="Recent" storeKey="recents" />
      <List title="Your foods" storeKey="customFoods" parse={parseCustomFoods} />
    </div>
  );
}

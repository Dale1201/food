'use client';
import Link from 'next/link';
import { foodHref } from '@/lib/routes';
import { parseSavedList, useStore } from '@/lib/store';

function List({ title, storeKey }: { title: string; storeKey: 'favourites' | 'recents' }) {
  const [items] = useStore(storeKey, parseSavedList);
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-sm font-medium text-muted">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((f) => (
          <li key={f.id}>
            <Link href={foodHref(f.id)} className="block rounded-3xl border border-line bg-surface px-3 py-2.5 text-sm leading-5 sm:py-1 hover:border-accent">
              {f.name}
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
    </div>
  );
}

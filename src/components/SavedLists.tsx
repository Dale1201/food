'use client';
import Link from 'next/link';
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
            <Link href={`/food/${f.id}`} className="block rounded-full border border-line bg-surface px-3 py-1 text-sm hover:border-accent">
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

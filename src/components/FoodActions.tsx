'use client';
import { useEffect } from 'react';
import { parseSavedList, pushRecent, readStore, toggleSaved, useStore, writeStore } from '@/lib/store';

export function FoodActions({ id, name }: { id: string; name: string }) {
  const [favs, setFavs] = useStore('favourites', parseSavedList);
  const [compare, setCompare] = useStore('compare', parseSavedList);
  useEffect(() => {
    writeStore('recents', pushRecent(readStore('recents', parseSavedList), { id, name }));
  }, [id, name]);
  const isFav = favs.some((f) => f.id === id);
  const inCompare = compare.some((f) => f.id === id);
  const btn = 'whitespace-nowrap rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent';
  return (
    <div className="flex shrink-0 gap-2 max-sm:*:flex-1">
      <button className={btn} onClick={() => setFavs(toggleSaved(favs, { id, name }))}>
        {isFav ? '★ Favourite' : '☆ Favourite'}
      </button>
      <button className={btn} onClick={() => setCompare(toggleSaved(compare, { id, name }, 4))}>
        {inCompare ? '✓ In compare' : '+ Compare'}
      </button>
    </div>
  );
}

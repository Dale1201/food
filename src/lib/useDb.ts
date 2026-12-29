'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { parseCustomFoods, toFoodDetail } from './custom-foods';
import { openDb, type Db } from './db';
import { useStore } from './store';

export type DbState = { status: 'loading' } | { status: 'ready'; db: Db } | { status: 'failed'; retry: () => void };

const LOADING: DbState = { status: 'loading' };
const listeners = new Set<() => void>();
let state: DbState = LOADING;
let started = false;

function publish(next: DbState) {
  state = next;
  listeners.forEach((l) => l());
}

async function load() {
  started = true;
  publish(LOADING);
  try {
    const res = await fetch('/food.db');
    if (!res.ok) throw new Error(`/food.db: ${res.status}. Build it with \`npm run fetch-data\` then \`npm run import\`.`);
    publish({ status: 'ready', db: await openDb(new Uint8Array(await res.arrayBuffer())) });
  } catch (error) {
    console.error(error);
    publish({ status: 'failed', retry: load });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) load();
  return () => {
    listeners.delete(listener);
  };
}

/** The food database, loaded once per page load by the first component that needs it, with the user's own foods. */
export function useDb(): DbState {
  const loaded = useSyncExternalStore(subscribe, () => state, () => LOADING);
  const [custom] = useStore('customFoods', parseCustomFoods);
  return useMemo(
    () => (loaded.status === 'ready' ? { ...loaded, db: { ...loaded.db, custom: custom.map(toFoodDetail) } } : loaded),
    [loaded, custom],
  );
}

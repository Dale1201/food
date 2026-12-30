'use client';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

export type StoreKey = 'profile' | 'favourites' | 'recents' | 'compare' | 'day' | 'savedMeals' | 'goals' | 'customFoods' | 'appearance';
export interface SavedFood {
  id: string;
  name: string;
}

declare global {
  interface Window {
    /** Set by the Android app (DeviceStorage.java), which saves to disk immediately. */
    NutriStorage?: Pick<Storage, 'setItem' | 'removeItem'> & {
      /** Android turns a Java null into undefined. */
      getItem(key: string): string | null | undefined;
    };
  }
}

const storage = () => globalThis.window?.NutriStorage ?? localStorage;

const EVENT = 'food-store';
const storageKey = (key: StoreKey) => `food:${key}`;
const savedText = (key: StoreKey) => storage().getItem(storageKey(key)) ?? null;
const announce = () => globalThis.window?.dispatchEvent(new Event(EVENT));

function parseJson<T>(raw: string | null, parse: (raw: unknown) => T): T {
  try {
    return parse(raw === null ? undefined : JSON.parse(raw));
  } catch {
    return parse(undefined);
  }
}

function readRaw(key: StoreKey): string | null {
  try {
    return savedText(key);
  } catch {
    return null;
  }
}

export function readStore<T>(key: StoreKey, parse: (raw: unknown) => T): T {
  return parseJson(readRaw(key), parse);
}

/** Returns false when storage is unavailable or full. */
export function writeStore(key: StoreKey, value: unknown): boolean {
  let saved = true;
  try {
    storage().setItem(storageKey(key), JSON.stringify(value));
  } catch {
    saved = false;
  }
  announce();
  return saved;
}

export const hasSaved = (key: StoreKey) => readRaw(key) !== null;

/** Replaces every given key, where null clears one. If a write fails, the old data goes back, and `mixed` means that failed too. */
export function replaceStores(values: ReadonlyMap<StoreKey, unknown>): 'replaced' | 'unchanged' | 'mixed' {
  const put = (key: string, text: string | null) => (text === null ? storage().removeItem(key) : storage().setItem(key, text));
  const succeeds = (write: () => void) => {
    try {
      write();
      return true;
    } catch {
      return false;
    }
  };
  let old: [key: string, text: string | null][];
  try {
    old = [...values.keys()].map((key) => [storageKey(key), savedText(key)]);
  } catch {
    return 'unchanged';
  }
  const replaced = [...values].every(([key, value]) => succeeds(() => put(storageKey(key), value === null ? null : JSON.stringify(value))));
  if (replaced) {
    announce();
    return 'replaced';
  }
  // The old data is only sure to fit once all of the new data is gone.
  const undo = [...old.map(([key]) => () => put(key, null)), ...old.map(([key, text]) => () => put(key, text))];
  const undone = undo.map(succeeds).every(Boolean);
  announce();
  return undone ? 'unchanged' : 'mixed';
}

export function parseSavedList(raw: unknown): SavedFood[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is SavedFood => !!x && typeof x.id === 'string' && typeof x.name === 'string')
    .map(({ id, name }) => ({ id, name }));
}

export function pushRecent(list: SavedFood[], food: SavedFood): SavedFood[] {
  return [food, ...list.filter((f) => f.id !== food.id)].slice(0, 12);
}

export function toggleSaved(list: SavedFood[], food: SavedFood, max = Infinity): SavedFood[] {
  if (list.some((f) => f.id === food.id)) return list.filter((f) => f.id !== food.id);
  return [...list, food].slice(-max);
}

export function forgetFoods(ids: string[]): void {
  for (const key of ['favourites', 'recents', 'compare'] as const) {
    const saved = readStore(key, parseSavedList);
    const kept = saved.filter((f) => !ids.includes(f.id));
    if (kept.length < saved.length) writeStore(key, kept);
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

const noopSubscribe = () => () => {};

export function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function useStore<T>(key: StoreKey, parse: (raw: unknown) => T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
  const value = useMemo(() => parseJson(raw, parse), [raw, parse]);
  const set = useCallback((v: T) => writeStore(key, v), [key]);
  return [value, set];
}

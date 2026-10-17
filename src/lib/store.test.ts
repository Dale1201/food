import { beforeEach, expect, test } from 'vitest';
import { parseSavedList, pushRecent, readStore, toggleSaved, writeStore } from './store';
import { DEFAULT_PROFILE, parseProfile } from './profile';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  } as Storage;
});

test('bad JSON falls back via the parser', () => {
  mem.set('food:profile', '{not json');
  expect(readStore('profile', parseProfile)).toEqual(DEFAULT_PROFILE);
});

test('round trip', () => {
  writeStore('profile', { ...DEFAULT_PROFILE, age: 44 });
  expect(readStore('profile', parseProfile).age).toBe(44);
});

test('parseSavedList drops malformed entries', () => {
  expect(parseSavedList([{ id: 'a', name: 'A' }, { id: 3 }, 'x', null])).toEqual([{ id: 'a', name: 'A' }]);
  expect(parseSavedList('nope')).toEqual([]);
});

test('recents dedupe, newest first, max 12', () => {
  let list = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, name: `F${i}` }));
  list = pushRecent(list, { id: 'f5', name: 'F5' });
  expect(list[0].id).toBe('f5');
  expect(list).toHaveLength(12);
  list = pushRecent(list, { id: 'new', name: 'New' });
  expect(list).toHaveLength(12);
  expect(list[0].id).toBe('new');
});

test('toggleSaved adds then removes, respecting max', () => {
  const a = toggleSaved([], { id: 'a', name: 'A' });
  expect(a).toEqual([{ id: 'a', name: 'A' }]);
  expect(toggleSaved(a, { id: 'a', name: 'A' })).toEqual([]);
  const full = [1, 2, 3, 4].map((i) => ({ id: `${i}`, name: `${i}` }));
  expect(toggleSaved(full, { id: '5', name: '5' }, 4).map((f) => f.id)).toEqual(['2', '3', '4', '5']);
});

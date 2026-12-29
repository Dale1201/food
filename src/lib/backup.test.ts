import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { backupFileName, describeData, labelsMissingFrom, parseBackup, readSavedData, serialiseBackup, type Backup } from './backup';
import { DEFAULT_PROFILE } from './profile';
import { readStore, replaceStores, writeStore, type StoreKey } from './store';

const mem = new Map<string, string>();
let failOn: (key: string, value: string) => boolean;
beforeEach(() => {
  mem.clear();
  failOn = () => false;
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failOn(k, v)) throw new Error('full');
      mem.set(k, v);
    },
    removeItem: (k: string) => void mem.delete(k),
  } as Storage;
});

afterEach(() => vi.unstubAllGlobals());

const food = (id: string) => ({ id, name: `Food ${id}` });
const item = (uid: string) => ({ uid, foodId: 'a', name: 'A', qty: 1.5, portion: { label: '1 cup', grams: 250 } });
const EVERYTHING: Record<StoreKey, unknown> = {
  profile: { age: 44, sex: 'female', lifeStage: 'breastfeeding', diet: 'vegan' },
  goals: { energy_kj: 8368, protein: 120 },
  favourites: [food('a'), food('b')],
  savedMeals: [{ id: 'm', name: 'Usual "breakfast" 🥣', items: [item('1')] }],
  customFoods: [{ id: 'custom-1', name: 'Muesli bar', serving: { amount: 40, unit: 'g' }, basis: '100', energy: { amount: 1700, unit: 'kJ' }, nutrients: { protein: 8, sugars: 0 } }],
  day: { breakfast: [item('2'), item('3')], lunch: [], dinner: [], snacks: [item('4')] },
  compare: [food('c')],
  recents: [food('d'), food('e')],
  appearance: 'dark',
};
const saveEverything = () => Object.entries(EVERYTHING).forEach(([k, v]) => writeStore(k as StoreKey, v));

const now = new Date('2026-12-30T03:15:00Z');
const backupOf = (data: unknown, rest: object = {}) => JSON.stringify({ format: 'nutri-backup', version: 1, savedAt: now.toISOString(), data, ...rest });
const opened = (text: string): Backup => {
  const backup = parseBackup(text);
  if (typeof backup === 'string') throw new Error(backup);
  return backup;
};

test('a backup of everything restores exactly on an empty device', () => {
  saveEverything();
  const before = new Map(mem);
  const backup = opened(serialiseBackup(readSavedData(), now));
  expect(backup).toMatchObject({ savedAt: now, complete: true });
  expect(labelsMissingFrom(backup.data)).toEqual([]);
  mem.clear();
  expect(replaceStores(backup.data)).toBe('replaced');
  expect(mem).toEqual(before);
});

test('it says what is inside in plain words', () => {
  saveEverything();
  expect(describeData(readSavedData())).toEqual([
    'profile',
    '2 daily goals',
    '2 favourites',
    '1 saved meal',
    '1 food of your own',
    '3 foods in My day',
    '1 food to compare',
    '2 recent foods',
    'appearance setting',
  ]);
});

test('things never saved are cleared by a restore, and default values are not made up for them', () => {
  writeStore('favourites', [food('a')]);
  const backup = opened(serialiseBackup(readSavedData(), now));
  expect(describeData(backup.data)).toEqual(['1 favourite']);
  mem.clear();
  writeStore('profile', { ...DEFAULT_PROFILE, age: 60 });
  replaceStores(backup.data);
  expect([...mem.keys()]).toEqual(['food:favourites']);
});

test('a key that an older file does not have is left as it is', () => {
  writeStore('goals', { protein: 90 });
  const backup = opened(backupOf({ favourites: [food('a')] }));
  expect(labelsMissingFrom(backup.data)).toContain('daily goals');
  replaceStores(backup.data);
  expect(mem.get('food:goals')).toBe('{"protein":90}');
});

test.each([
  ['', 'not_backup'],
  ['{"format":"nutri-backup","version":1,"da', 'not_backup'],
  ['null', 'not_backup'],
  ['[]', 'not_backup'],
  ['{"name":"other app","version":1}', 'not_backup'],
  [backupOf({ favourites: [food('a')] }, { version: 2 }), 'newer'],
  [backupOf({ favourites: [food('a')] }, { version: '1' }), 'damaged'],
  [backupOf({ favourites: [food('a')] }, { version: 0 }), 'damaged'],
  [backupOf([]), 'damaged'],
  [backupOf(undefined), 'damaged'],
  [backupOf({ favourites: 'x', profile: DEFAULT_PROFILE }), 'damaged'],
  [backupOf({ day: [], profile: DEFAULT_PROFILE }), 'damaged'],
  [backupOf({ appearance: 1, profile: DEFAULT_PROFILE }), 'damaged'],
  [backupOf({}), 'empty'],
  [backupOf({ favourites: [], day: {}, profile: null }), 'empty'],
  [backupOf({ favourites: [{ id: 1 }] }), 'empty'],
])('rejects %s as %s', (text, problem) => {
  expect(parseBackup(text)).toBe(problem);
});

test('hostile and unknown values never get past the parsers, and the file is marked incomplete', () => {
  const text = backupOf({
    favourites: [food('a'), { id: 5, name: 'x' }, null],
    goals: { energy_kj: -1, protein: 1e9, carbs: 200 },
    day: { breakfast: [{ ...item('1'), qty: 1e308 }, item('2')], midnight: [item('3')] },
    profile: { age: 900, sex: 'male', lifeStage: 'pregnant', diet: 'x' },
    extra: { evil: true },
  }).replace('"favourites"', '"__proto__":{"polluted":1},"favourites"');
  const { data, complete } = opened(text);
  expect(complete).toBe(false);
  expect(Object.fromEntries(data)).toEqual({
    favourites: [food('a')],
    goals: { carbs: 200 },
    day: { breakfast: [item('2')], lunch: [], dinner: [], snacks: [] },
    profile: { age: 100, sex: 'male', lifeStage: 'none', diet: 'omnivore' },
  });
  expect({}).not.toHaveProperty('polluted');
});

test('a value from before a field existed counts as complete', () => {
  expect(opened(backupOf({ profile: { age: 44, sex: 'female' } })).complete).toBe(true);
});

test('an unreadable date does not stop a restore', () => {
  expect(opened(backupOf({ favourites: [food('a')] }, { savedAt: 'soon' })).savedAt).toBeNull();
});

test('corrupt data on the device is backed up as its parser reads it', () => {
  mem.set('food:favourites', '{not json');
  mem.set('food:goals', '{"protein":90,"fat":"lots"}');
  expect(Object.fromEntries(opened(serialiseBackup(readSavedData(), now)).data)).toMatchObject({ favourites: [], goals: { protein: 90 } });
});

test('when a write fails, everything goes back and nothing new stays', () => {
  writeStore('favourites', [food('old')]);
  writeStore('day', { breakfast: [item('old')] });
  const before = new Map(mem);
  failOn = (k, v) => k === 'food:day' && v.includes('"2"');
  expect(replaceStores(new Map(Object.entries(EVERYTHING) as [StoreKey, unknown][]))).toBe('unchanged');
  expect(mem).toEqual(before);
});

test('when the old data cannot be put back either, it says so and keeps what it can', () => {
  writeStore('favourites', [food('old')]);
  writeStore('goals', { fat: 50 });
  failOn = (k) => k === 'food:goals';
  expect(replaceStores(new Map<StoreKey, unknown>([['favourites', []], ['goals', { fat: 60 }]]))).toBe('mixed');
  expect(readStore('favourites', (x) => x)).toEqual([food('old')]);
});

test('the file is named by the local date', () => {
  expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('nutri-backup-2026-01-05.json');
});

test('in the Android app, a key that was never saved stays that way through a backup, a restore and a failed restore', () => {
  let full = false;
  const NutriStorage = {
    getItem: (k: string) => mem.get(k),
    setItem: (k: string, v: string) => {
      if (full && v.includes('new')) throw new Error('Java exception was raised during method invocation');
      mem.set(k, String(v));
    },
    removeItem: (k: string) => void mem.delete(k),
  };
  vi.stubGlobal('window', { NutriStorage, dispatchEvent: () => true });
  expect(describeData(readSavedData())).toEqual([]);
  writeStore('favourites', [food('a')]);
  expect(describeData(readSavedData())).toEqual(['1 favourite']);
  expect(replaceStores(readSavedData())).toBe('replaced');
  full = true;
  expect(replaceStores(new Map<StoreKey, unknown>([['profile', DEFAULT_PROFILE], ['recents', [food('new')]]]))).toBe('unchanged');
  expect([...mem.keys()]).toEqual(['food:favourites']);
});

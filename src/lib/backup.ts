import { parseAppearance } from './appearance';
import { parseCustomFoods } from './custom-foods';
import { dayItemCount, parseDay, parseSavedMeals } from './day';
import { parseGoals } from './goals';
import { parseProfile } from './profile';
import { hasSaved, parseSavedList, readStore, type StoreKey } from './store';

const FORMAT = 'nutri-backup';
/** Raise this only when an older app would misread a newer file. A new store key does not need it. */
const VERSION = 1;
export const MAX_BACKUP_BYTES = 10_000_000;

interface StoreEntry {
  label: string;
  parse: (raw: unknown) => unknown;
  /** What the value holds in plain words, or null when it holds nothing. */
  describe: (value: unknown) => string | null;
}

const entry = <T>(label: string, parse: (raw: unknown) => T, describe: (value: T) => string | null): StoreEntry => ({
  label,
  parse,
  describe: (value) => describe(parse(value)),
});

const count = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : null);

/** Everything the app saves, in the order people read it. */
const STORES: Record<StoreKey, StoreEntry> = {
  profile: entry('profile', parseProfile, () => 'profile'),
  goals: entry('daily goals', parseGoals, (g) => count(Object.keys(g).length, 'daily goal', 'daily goals')),
  favourites: entry('favourites', parseSavedList, (l) => count(l.length, 'favourite', 'favourites')),
  savedMeals: entry('saved meals', parseSavedMeals, (l) => count(l.length, 'saved meal', 'saved meals')),
  customFoods: entry('own foods', parseCustomFoods, (l) => count(l.length, 'food of your own', 'foods of your own')),
  day: entry('My day', parseDay, (d) => count(dayItemCount(d), 'food in My day', 'foods in My day')),
  compare: entry('compare list', parseSavedList, (l) => count(l.length, 'food to compare', 'foods to compare')),
  recents: entry('recent foods', parseSavedList, (l) => count(l.length, 'recent food', 'recent foods')),
  appearance: entry('appearance', parseAppearance, () => 'appearance setting'),
};
const STORE_KEYS = Object.keys(STORES) as StoreKey[];

/** A key maps to null when nothing was ever saved for it. */
export type SavedData = ReadonlyMap<StoreKey, unknown>;

export interface Backup {
  savedAt: Date | null;
  data: SavedData;
  /** False when the file holds something this version of the app cannot read. */
  complete: boolean;
}

export type BackupProblem = 'not_backup' | 'newer' | 'damaged' | 'empty';

export function readSavedData(keys: Iterable<StoreKey> = STORE_KEYS): SavedData {
  return new Map([...keys].map((key) => [key, hasSaved(key) ? readStore(key, STORES[key].parse) : null]));
}

export const describeData = (data: SavedData): string[] =>
  STORE_KEYS.flatMap((key) => {
    const value = data.get(key) ?? null;
    return (value === null ? null : STORES[key].describe(value)) ?? [];
  });

export const allLabels = () => STORE_KEYS.map((key) => STORES[key].label);

export const labelsMissingFrom = (data: SavedData) => STORE_KEYS.filter((key) => !data.has(key)).map((key) => STORES[key].label);

export const serialiseBackup = (data: SavedData, savedAt: Date): string =>
  JSON.stringify({ format: FORMAT, version: VERSION, savedAt: savedAt.toISOString(), data: Object.fromEntries(data) }, null, 1);

export function backupFileName(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `nutri-backup-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.json`;
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const jsonType = (x: unknown) => (Array.isArray(x) ? 'array' : x === null ? 'null' : typeof x);

/** Whether everything in the file survived its parser. Defaults that the parser added are fine. */
function keepsAll(raw: unknown, parsed: unknown): boolean {
  if (Array.isArray(raw)) return Array.isArray(parsed) && raw.length === parsed.length && raw.every((x, i) => keepsAll(x, parsed[i]));
  if (isObject(raw)) return isObject(parsed) && Object.keys(raw).every((key) => Object.hasOwn(parsed, key) && keepsAll(raw[key], parsed[key]));
  return raw === parsed;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function parseBackup(text: string): Backup | BackupProblem {
  const file = parseJson(text);
  if (!isObject(file) || file.format !== FORMAT) return 'not_backup';
  const { version, savedAt } = file;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return 'damaged';
  if (version > VERSION) return 'newer';
  if (!isObject(file.data)) return 'damaged';

  const data = new Map<StoreKey, unknown>();
  let complete = Object.keys(file.data).every((key) => Object.hasOwn(STORES, key));
  for (const key of STORE_KEYS) {
    if (!Object.hasOwn(file.data, key)) continue;
    const raw = file.data[key];
    const { parse } = STORES[key];
    // A parser turns the wrong type into an empty value, which would wipe what is on the device.
    if (raw !== null && jsonType(raw) !== jsonType(parse(undefined))) return 'damaged';
    const value = raw === null ? null : parse(raw);
    complete &&= keepsAll(raw, value);
    data.set(key, value);
  }
  if (!describeData(data).length) return 'empty';
  const date = new Date(typeof savedAt === 'string' ? savedAt : NaN);
  return { savedAt: Number.isNaN(date.getTime()) ? null : date, data, complete };
}

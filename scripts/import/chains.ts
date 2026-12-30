import type Database from 'better-sqlite3';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isNutrientKey } from '@/lib/nutrients';
import { statements } from './schema';

interface ChainItem {
  slug: string;
  name: string;
  category: string;
  serve: { label: string; grams: number };
  extra_portions: { label: string; grams: number; default?: boolean }[];
  per_serve: Record<string, number>;
  values_source: 'official' | 'third_party';
  source_url: string;
  estimate_from: string | null;
  serve_grams_estimated: boolean;
}

export interface ChainFile {
  slug: string;
  name: string;
  aliases: string[];
  items: ChainItem[];
}

export function validateChainFile(json: unknown, file: string): ChainFile {
  const fail = (msg: string): never => {
    throw new Error(`${file}: ${msg}`);
  };
  const c = json as ChainFile;
  if (!c || typeof c.slug !== 'string' || !c.slug.endsWith('-au') || typeof c.name !== 'string' || !Array.isArray(c.aliases) || !Array.isArray(c.items)) {
    fail('bad chain header');
  }
  const slugs = new Set<string>();
  for (const it of c.items) {
    const where = `item ${it?.slug}`;
    if (slugs.has(it.slug)) fail(`duplicate slug ${it.slug}`);
    slugs.add(it.slug);
    if (!/^[a-z0-9-]+$/.test(it.slug) || !it.name || !it.category) fail(`${where}: slug/name/category`);
    for (const p of [it.serve, ...(it.extra_portions ?? [])]) if (!p?.label || !(p.grams > 0)) fail(`${where}: portion grams must be > 0`);
    for (const [k, v] of Object.entries(it.per_serve ?? {})) {
      if (!isNutrientKey(k)) fail(`${where}: unknown nutrient ${k}`);
      if (typeof v !== 'number' || v < 0) fail(`${where}: bad value for ${k}`);
    }
    if (!(it.per_serve?.energy_kj > 0)) fail(`${where}: energy_kj required`);
    if (!['official', 'third_party'].includes(it.values_source)) fail(`${where}: values_source`);
    if (!it.source_url?.startsWith('https://')) fail(`${where}: source_url required`);
    if (it.values_source === 'official' && /calorieking/i.test(it.source_url)) fail(`${where}: CalorieKing values are 'third_party', not 'official'`);
    if (typeof it.serve_grams_estimated !== 'boolean') fail(`${where}: serve_grams_estimated must be true or false`);
  }
  return c;
}

const NOT_BORROWED = new Set(['energy_kj', 'trans_fat']);
const MAX_DENSITY_RATIO = 2;

// Borrowed values are scaled per unit of energy, so a lighter item does not inherit a denser food's nutrients.
// Water has no energy: scaling the rest of the food leaves more or less room for it.
export function estimateFromRef(ref: { key: string; per_100g: number }[], item: Record<string, number>): { key: string; per100: number }[] {
  const refKj = ref.find((r) => r.key === 'energy_kj')?.per_100g;
  if (!refKj) throw new Error('reference food has no energy value');
  const ratio = item.energy_kj / refKj;
  if (ratio > MAX_DENSITY_RATIO || ratio < 1 / MAX_DENSITY_RATIO) {
    throw new Error(`reference energy density differs too much (ratio ${ratio.toFixed(2)})`);
  }
  const estimate = (r: { key: string; per_100g: number }) => {
    if (r.key === 'water') return Math.max(0, 100 - (100 - r.per_100g) * ratio);
    // Added sugars are part of the sugars the menu states, so they cannot be more.
    if (r.key === 'added_sugars') return Math.min(r.per_100g * ratio, item.sugars ?? Infinity);
    return r.per_100g * ratio;
  };
  return ref.filter((r) => !NOT_BORROWED.has(r.key) && !(r.key in item)).map((r) => ({ key: r.key, per100: estimate(r) }));
}

export function importChains(db: Database.Database, chainsDir: string): number {
  const { insertFood, insertNutrient, insertPortion } = statements(db);
  const insertChain = db.prepare('INSERT INTO chains (slug, name, aliases) VALUES (?, ?, ?)');
  const refValues = db.prepare("SELECT key, per_100g FROM food_nutrients WHERE food_id = ? AND key NOT LIKE 'raw:%'");
  const refExists = db.prepare('SELECT 1 FROM foods WHERE id = ?');
  let n = 0;
  for (const f of readdirSync(chainsDir).filter((x) => x.endsWith('.json')).sort()) {
    const chain = validateChainFile(JSON.parse(readFileSync(path.join(chainsDir, f), 'utf8')), f);
    insertChain.run(chain.slug, chain.name, chain.aliases.join(' '));
    for (const it of chain.items) {
      if (it.estimate_from && !refExists.get(it.estimate_from)) throw new Error(`${f}: ${it.slug} estimate_from ${it.estimate_from} not found`);
      const id = `${chain.slug}-${it.slug}`;
      insertFood({
        id,
        source: 'chain',
        name: it.name,
        kind: 'fast_food',
        category: it.category,
        chain: chain.slug,
        region: 'au',
        estimate_ref: it.estimate_from,
        source_url: it.source_url,
        description: null,
      });
      const quality = it.values_source === 'official' ? 'official' : 'reported';
      const per100 = Object.fromEntries(Object.entries(it.per_serve).map(([k, v]) => [k, (v / it.serve.grams) * 100]));
      for (const [k, v] of Object.entries(per100)) insertNutrient(id, k, v, quality);
      if (it.estimate_from) {
        try {
          const ref = refValues.all(it.estimate_from) as { key: string; per_100g: number }[];
          for (const e of estimateFromRef(ref, per100)) insertNutrient(id, e.key, e.per100, 'estimated');
        } catch (e) {
          throw new Error(`${f}: ${it.slug} estimate_from ${it.estimate_from}: ${(e as Error).message}`);
        }
      }
      const extraDefault = it.extra_portions.findIndex((p) => p.default);
      [it.serve, ...it.extra_portions].forEach((p, i) => insertPortion(id, p.label, p.grams, i === extraDefault + 1, i));
      n++;
    }
  }
  return n;
}

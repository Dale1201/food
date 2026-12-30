import type Database from 'better-sqlite3';
import path from 'node:path';
import type { NutrientKey } from '@/lib/nutrients';
import { fsanzKind } from './kind';
import { agreedDensity, defaultMeasureIndex, isLiquidCategory } from './measures';
import { AFCD_MAP, AUSNUT_MAP, fsanzProfile, mapFsanzRow, normalizeHeader, toNum } from './maps';
import { per100gFinished, readRecipes } from './recipes';
import { statements } from './schema';
import { headerRow, readSheet } from './xlsx';

interface Entry {
  name: string;
  description: string | null;
  derivation: string;
  classification: string | null;
  source: 'afcd' | 'ausnut';
  values: Partial<Record<NutrientKey, number>>;
  raw: Record<string, number>;
}

const cleanDescription = (v: unknown) => normalizeHeader(v) || null;

// AFCD and AUSNUT share the Public Food Key; AFCD values win, AUSNUT fills gaps and adds its own foods.
export function importFsanz(db: Database.Database, rawDir: string): number {
  const file = (f: string) => path.join(rawDir, f);
  const { insertFood, insertNutrient, insertPortion, insertIngredient, setAminoProfile, setDensity } = statements(db);

  const ausDetails = readSheet(file('ausnut/details.xlsx'), 'Food details');
  const categoryByCode = new Map<string, string>();
  const classificationByKey = new Map<string, string>();
  const ausDescriptions = new Map<string, string | null>();
  for (const r of ausDetails.slice(headerRow(ausDetails, 'Survey ID') + 2)) {
    if (r[13] != null && r[14] != null) categoryByCode.set(String(r[13]), String(r[14]).trim());
    if (r[2] != null) ausDescriptions.set(String(r[2]), cleanDescription(r[5]));
    if (r[2] != null && r[13] != null) classificationByKey.set(String(r[2]), String(r[13]));
  }

  const afcdDetails = readSheet(file('afcd/details.xlsx'), 'Food details');
  const afcdDescriptions = new Map(afcdDetails.slice(headerRow(afcdDetails, 'Public Food Key') + 1).map((r) => [String(r[0]), cleanDescription(r[4])]));

  const entries = new Map<string, Entry>();

  const afcd = readSheet(file('afcd/Nutrient_profiles.xlsx'), 'per 100 g');
  const afcdHead = headerRow(afcd, 'Public Food Key');
  const afcdHeaders = afcd[afcdHead].map(normalizeHeader);
  for (const r of afcd.slice(afcdHead + 1)) {
    if (!r[0]) continue;
    const { mapped, raw } = mapFsanzRow(afcdHeaders, r, AFCD_MAP, 4);
    const key = String(r[0]);
    entries.set(key, {
      name: String(r[3]).trim(),
      description: afcdDescriptions.get(key) ?? null,
      derivation: String(r[2] ?? ''),
      classification: r[1] == null ? null : String(r[1]),
      source: 'afcd',
      values: mapped,
      raw,
    });
  }

  const aus = readSheet(file('ausnut/profiles.xlsx'), 'Food nutrient');
  const ausHead = headerRow(aus, 'Survey ID');
  const ausHeaders = aus[ausHead].map(normalizeHeader);
  for (const r of aus.slice(ausHead + 1)) {
    if (!r[1]) continue;
    const key = String(r[1]);
    const { mapped } = mapFsanzRow(ausHeaders, r, AUSNUT_MAP, 4);
    const existing = entries.get(key);
    if (existing) {
      existing.values = { ...mapped, ...existing.values };
    } else {
      entries.set(key, {
        name: String(r[3]).trim(),
        description: ausDescriptions.get(key) ?? null,
        derivation: String(r[2] ?? ''),
        classification: classificationByKey.get(key) ?? null,
        source: 'ausnut',
        values: mapped,
        raw: {},
      });
    }
  }

  for (const [key, e] of entries) {
    const id = `fsanz-${key}`;
    const category = e.classification ? (categoryByCode.get(e.classification) ?? null) : null;
    insertFood({
      id,
      source: e.source,
      name: e.name,
      kind: fsanzKind(category, e.derivation),
      category,
      chain: null,
      region: 'au',
      estimate_ref: null,
      source_url: null,
      description: e.description,
    });
    for (const [k, v] of Object.entries(e.values)) insertNutrient(id, k, v, 'measured');
    for (const [h, v] of Object.entries(e.raw)) insertNutrient(id, `raw:${h}`, v, 'measured');
    setAminoProfile(id, fsanzProfile(e.raw, e.values.protein ?? 0));
  }

  const recipes = {
    afcd: readRecipes(readSheet(file('afcd/recipes.xlsx'), 'AFCD'), 'Public Food Key'),
    ausnut: readRecipes(readSheet(file('ausnut/recipes.xlsx'), 'Food nutrient recipes'), 'Survey ID'),
  };
  for (const [key, e] of entries) {
    const recipe = recipes[e.source].get(key);
    if (!recipe) continue;
    for (const i of per100gFinished(recipe)) insertIngredient(`fsanz-${key}`, `fsanz-${i.key}`, i.per100);
  }

  const measures = readSheet(file('ausnut/measures.xlsx'), 'AUSNUT');
  const byFood = new Map<string, { label: string; grams: number; d1: string }[]>();
  const densities = new Map<string, number[]>();
  for (const r of measures.slice(headerRow(measures, 'Survey ID') + 1)) {
    const key = String(r[1] ?? '');
    const grams = toNum(r[9]);
    const d1 = String(r[5] ?? '').trim();
    if (!entries.has(key) || grams === null || grams <= 0) continue;
    if (d1 === 'density') {
      densities.set(key, [...(densities.get(key) ?? []), grams]);
      continue;
    }
    const label = [r[4], r[5], r[6], r[7]]
      .filter((x) => x != null && String(x).trim() !== '')
      .map((x) => String(x).trim())
      .join(' ');
    const list = byFood.get(key) ?? [];
    list.push({ label, grams, d1 });
    byFood.set(key, list);
  }
  for (const [key, list] of byFood) {
    const e = entries.get(key)!;
    const category = e.classification ? (categoryByCode.get(e.classification) ?? null) : null;
    const preferred = defaultMeasureIndex(list, isLiquidCategory(category));
    list.forEach((m, i) => insertPortion(`fsanz-${key}`, m.label, m.grams, i === preferred, i));
  }
  for (const [key, list] of densities) setDensity(`fsanz-${key}`, agreedDensity(list));
  return entries.size;
}

import type Database from 'better-sqlite3';
import { parse } from 'csv-parse/sync';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { mapUsdaNutrients, toNum, usdaProfile } from './maps';
import { usDensity } from './measures';
import { statements } from './schema';

const read = (dir: string, f: string): Record<string, string>[] => parse(readFileSync(path.join(dir, f)), { columns: true });

export function importUsda(db: Database.Database, rawDir: string): number {
  const dir = path.join(rawDir, 'usda');
  const { insertFood, insertNutrient, insertPortion, setAminoProfile, setDensity } = statements(db);

  const categories = new Map(read(dir, 'food_category.csv').map((c) => [c.id, c.description]));
  const units = new Map(read(dir, 'measure_unit.csv').map((u) => [u.id, u.name]));

  // ~644k rows: keep only fdc_id, nutrient_id, amount to stay light on memory.
  const nutrientRows = parse(readFileSync(path.join(dir, 'food_nutrient.csv')), {
    from_line: 2,
    on_record: (r: string[]) => [r[1], r[2], r[3]],
  }) as [string, string, string][];
  const nutrientsByFood = new Map<string, Map<number, number>>();
  for (const [fdcId, nutrientId, amount] of nutrientRows) {
    const v = toNum(amount);
    if (v === null) continue;
    const m = nutrientsByFood.get(fdcId) ?? new Map<number, number>();
    m.set(Number(nutrientId), v);
    nutrientsByFood.set(fdcId, m);
  }

  const foods = read(dir, 'food.csv');
  for (const f of foods) {
    const id = `usda-${f.fdc_id}`;
    const category = categories.get(f.food_category_id) ?? null;
    const kind = category === 'Fast Foods' ? 'fast_food' : category && /Restaurant|Meals/.test(category) ? 'dish' : 'ingredient';
    insertFood({
      id,
      source: 'usda',
      name: f.description,
      kind,
      category,
      chain: null,
      region: 'us',
      estimate_ref: null,
      source_url: `https://fdc.nal.usda.gov/food-details/${f.fdc_id}/nutrients`,
      description: null,
    });
    const raw = nutrientsByFood.get(f.fdc_id) ?? new Map<number, number>();
    const mapped = mapUsdaNutrients(raw);
    for (const [k, v] of Object.entries(mapped)) insertNutrient(id, k, v, 'measured');
    setAminoProfile(id, usdaProfile(raw, mapped.protein ?? 0));
  }

  const portions = read(dir, 'food_portion.csv').sort((a, b) => Number(a.seq_num) - Number(b.seq_num));
  const seen = new Map<string, number>();
  const measured = new Map<string, { amount: number; desc: string; grams: number }[]>();
  for (const p of portions) {
    const grams = toNum(p.gram_weight);
    if (grams === null || grams <= 0) continue;
    const unit = units.get(p.measure_unit_id);
    const desc = p.portion_description || [unit && unit !== 'undetermined' ? unit : '', p.modifier].filter(Boolean).join(' ');
    const amount = toNum(p.amount) ?? 1;
    const label = `${amount} ${desc}`.trim();
    measured.set(p.fdc_id, [...(measured.get(p.fdc_id) ?? []), { amount, desc, grams }]);
    const n = seen.get(p.fdc_id) ?? 0;
    insertPortion(`usda-${p.fdc_id}`, label, grams, n === 0, n);
    seen.set(p.fdc_id, n + 1);
  }
  for (const [fdcId, list] of measured) setDensity(`usda-${fdcId}`, usDensity(list));
  return foods.length;
}

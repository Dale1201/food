import type Database from 'better-sqlite3';
import { parse } from 'csv-parse/sync';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { mapUsdaNutrients, toNum, usdaProfile } from './maps';
import { statements } from './schema';

const US_CHAINS: [slug: string, name: string, prefix: RegExp, aliases: string][] = [
  ['mcdonalds-us', "McDonald's (US)", /^McDONALD'S,/i, 'mcdonalds maccas mcd'],
  ['kfc-us', 'KFC (US)', /^KFC,/i, 'kfc kentucky'],
  ['burger-king-us', 'Burger King (US)', /^BURGER KING,/i, 'burger king hungry jacks'],
  ['wendys-us', "Wendy's (US)", /^WENDY'S,/i, 'wendys'],
  ['subway-us', 'Subway (US)', /^SUBWAY,/i, 'subway'],
  ['dominos-us', "Domino's (US)", /^DOMINO'S/i, 'dominos'],
  ['pizza-hut-us', 'Pizza Hut (US)', /^PIZZA HUT/i, 'pizza hut'],
  ['taco-bell-us', 'Taco Bell (US)', /^TACO BELL/i, 'taco bell'],
  ['popeyes-us', 'Popeyes (US)', /^POPEYES/i, 'popeyes'],
  ['papa-johns-us', "Papa John's (US)", /^PAPA JOHN'S/i, 'papa johns'],
  ['little-caesars-us', 'Little Caesars (US)', /^LITTLE CAESARS/i, 'little caesars'],
];

const read = (dir: string, f: string): Record<string, string>[] => parse(readFileSync(path.join(dir, f)), { columns: true });

export function importUsda(db: Database.Database, rawDir: string): number {
  const dir = path.join(rawDir, 'usda');
  const { insertFood, insertNutrient, insertPortion, setAminoProfile } = statements(db);
  const insertChain = db.prepare('INSERT INTO chains (slug, name, region, aliases) VALUES (?, ?, ?, ?)');
  for (const [slug, name, , aliases] of US_CHAINS) insertChain.run(slug, name, 'us', aliases);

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
    const chain = kind === 'fast_food' ? (US_CHAINS.find(([, , re]) => re.test(f.description))?.[0] ?? null) : null;
    insertFood({
      id,
      source: 'usda',
      name: f.description,
      kind,
      category,
      chain,
      region: 'us',
      estimate_ref: null,
      source_url: `https://fdc.nal.usda.gov/food-details/${f.fdc_id}/nutrients`,
    });
    const raw = nutrientsByFood.get(f.fdc_id) ?? new Map<number, number>();
    const mapped = mapUsdaNutrients(raw);
    for (const [k, v] of Object.entries(mapped)) insertNutrient(id, k, v, 'measured');
    setAminoProfile(id, usdaProfile(raw, mapped.protein ?? 0));
  }

  const portions = read(dir, 'food_portion.csv').sort((a, b) => Number(a.seq_num) - Number(b.seq_num));
  const seen = new Map<string, number>();
  for (const p of portions) {
    const grams = toNum(p.gram_weight);
    if (grams === null || grams <= 0) continue;
    const unit = units.get(p.measure_unit_id);
    const desc = p.portion_description || [unit && unit !== 'undetermined' ? unit : '', p.modifier].filter(Boolean).join(' ');
    const label = `${toNum(p.amount) ?? 1} ${desc}`.trim();
    const n = seen.get(p.fdc_id) ?? 0;
    insertPortion(`usda-${p.fdc_id}`, label, grams, n === 0, n);
    seen.set(p.fdc_id, n + 1);
  }
  return foods.length;
}

import type Database from 'better-sqlite3';
import type { NutrientKey } from '@/lib/nutrients';
import { gradeCutoffs, gradeFor, nrf93 } from '@/lib/score';

export function finalize(db: Database.Database): number {
  const values = new Map<string, Partial<Record<NutrientKey, number>>>();
  const rows = db.prepare("SELECT food_id, key, per_100g FROM food_nutrients WHERE key NOT LIKE 'raw:%'").all() as {
    food_id: string;
    key: NutrientKey;
    per_100g: number;
  }[];
  for (const r of rows) {
    const v = values.get(r.food_id) ?? {};
    v[r.key] = r.per_100g;
    values.set(r.food_id, v);
  }
  const scores = new Map<string, number | null>();
  for (const id of db.prepare('SELECT id FROM foods').pluck().all() as string[]) scores.set(id, nrf93(values.get(id) ?? {}));
  const cutoffs = gradeCutoffs([...scores.values()].filter((s): s is number => s !== null));
  const upd = db.prepare('UPDATE foods SET nrf = ?, grade = ? WHERE id = ?');
  for (const [id, s] of scores) upd.run(s, gradeFor(s, cutoffs), id);

  // Apostrophes are stripped so "McDONALD'S" indexes as "mcdonalds", matching normalizeQuery.
  db.exec(`
    INSERT INTO foods_fts (food_id, name, category, terms)
    SELECT f.id, replace(replace(f.name, '''', ''), '’', ''), coalesce(f.category, ''),
      trim(replace(coalesce(c.name, ''), '''', '') || ' ' || coalesce(c.aliases, '') ||
        CASE WHEN f.kind = 'fast_food' THEN ' fast food takeaway' ELSE '' END)
    FROM foods f LEFT JOIN chains c ON c.slug = f.chain;
    INSERT INTO foods_fts (foods_fts) VALUES ('optimize');
  `);
  return scores.size;
}

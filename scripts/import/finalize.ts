import type Database from 'better-sqlite3';
import { foodGroup, isFortified } from '@/lib/food-group';
import { listName } from '@/lib/list-name';
import type { NutrientKey } from '@/lib/nutrients';
import { plainNames } from '@/lib/plain-name';
import { BY_HAND } from '@/lib/plain-names-by-hand';
import { MIN_PROTEIN_FOR_TYPE, typicalProteinType, type ProteinType } from '@/lib/protein';
import { gradeFor, healthScore } from '@/lib/score';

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
  classifyProtein(db);

  const setScore = db.prepare('UPDATE foods SET score = ?, grade = ?, food_group = ?, list_name = ? WHERE id = ?');
  const foods = db.prepare('SELECT id, name, category, source, protein_type AS proteinType FROM foods').all() as {
    id: string;
    name: string;
    category: string | null;
    source: string;
    proteinType: ProteinType | null;
  }[];
  const freeSugars = new Map(db.prepare("SELECT food_id, per_100g FROM food_nutrients WHERE key = 'raw:Free sugars (g)'").raw().all() as [string, number][]);
  for (const f of foods) {
    // A chain's categories are menu headings, so "Chicken" there is a burger and not a cut of meat.
    const category = f.source === 'chain' ? null : f.category;
    const group = foodGroup(category, f.name);
    const score = healthScore({
      name: f.name,
      category,
      freeSugars: freeSugars.get(f.id),
      per100: values.get(f.id) ?? {},
      group,
      proteinType: f.proteinType,
      fortified: isFortified(category, f.name),
    });
    setScore.run(score, gradeFor(score), group, listName(f.category, f.name, group), f.id);
  }

  const setPlainName = db.prepare('UPDATE foods SET plain_name = ? WHERE id = ?');
  const australian = foods.filter((f) => f.source === 'afcd' || f.source === 'ausnut');
  for (const [id, plain] of plainNames(australian, BY_HAND)) setPlainName.run(plain, id);

  dropUsFastFood(db);

  // Apostrophes are stripped so "McDONALD'S" indexes as "mcdonalds", matching normalizeQuery.
  db.exec(`
    INSERT INTO foods_fts (food_id, name, category, terms, plain_name)
    SELECT f.id, replace(replace(f.name, '''', ''), '’', ''), coalesce(f.category, ''),
      trim(replace(coalesce(c.name, ''), '''', '') || ' ' || coalesce(c.aliases, '') ||
        CASE WHEN f.kind = 'fast_food' THEN ' fast food takeaway' ELSE '' END),
      replace(replace(coalesce(f.plain_name, f.name), '''', ''), '’', '')
    FROM foods f LEFT JOIN chains c ON c.slug = f.chain;
    INSERT INTO foods_fts (foods_fts) VALUES ('optimize');
  `);
  return db.prepare('SELECT count(*) FROM foods').pluck().get() as number;
}

// US fast food is only a reference for the Australian menus' estimates, so it goes once those are filled in.
function dropUsFastFood(db: Database.Database) {
  const US_FAST_FOOD = "SELECT id FROM foods WHERE kind = 'fast_food' AND region = 'us'";
  db.exec(`
    UPDATE foods SET (estimate_name, estimate_url) = (SELECT r.name, r.source_url FROM foods r WHERE r.id = foods.estimate_ref)
    WHERE estimate_ref IS NOT NULL;
    DELETE FROM food_nutrients WHERE food_id IN (${US_FAST_FOOD});
    DELETE FROM portions WHERE food_id IN (${US_FAST_FOOD});
    DELETE FROM foods WHERE kind = 'fast_food' AND region = 'us';
    UPDATE foods SET estimate_ref = NULL WHERE estimate_ref NOT IN (SELECT id FROM foods);
  `);
}

function classifyProtein(db: Database.Database) {
  const setTypical = db.prepare("UPDATE foods SET protein_type = ?, protein_basis = 'food_type' WHERE id = ?");
  const untyped = db.prepare("SELECT id, name, category FROM foods WHERE protein_type IS NULL AND source != 'chain'").all() as {
    id: string;
    name: string;
    category: string | null;
  }[];
  for (const f of untyped) {
    const type = typicalProteinType(f.category, f.name);
    if (type) setTypical.run(type, f.id);
  }
  db.exec(`
    UPDATE foods SET (protein_type, weakest_aa, amino_score, protein_basis) = (
      SELECT r.protein_type, r.weakest_aa, r.amino_score, CASE WHEN r.protein_type IS NULL THEN NULL ELSE 'estimated' END
      FROM foods r WHERE r.id = foods.estimate_ref
    ) WHERE source = 'chain' AND estimate_ref IS NOT NULL;
    UPDATE foods SET protein_type = NULL, protein_basis = NULL, weakest_aa = NULL, amino_score = NULL, amino_profile = NULL
    WHERE coalesce((SELECT per_100g FROM food_nutrients WHERE food_id = foods.id AND key = 'protein'), 0) < ${MIN_PROTEIN_FOR_TYPE};
  `);
}

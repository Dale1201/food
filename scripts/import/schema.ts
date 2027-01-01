import type Database from 'better-sqlite3';
import { aminoScore, formatEaaProfile, type EaaProfile } from '@/lib/protein';
import type { FoodKind, FoodSource, Quality, Region } from '@/lib/types';

export function createSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE chains (slug TEXT PRIMARY KEY, name TEXT NOT NULL, aliases TEXT NOT NULL);
    CREATE TABLE foods (
      id TEXT PRIMARY KEY, source TEXT NOT NULL, name TEXT NOT NULL, plain_name TEXT, kind TEXT NOT NULL,
      category TEXT, chain TEXT REFERENCES chains(slug), region TEXT NOT NULL,
      estimate_ref TEXT, estimate_name TEXT, estimate_url TEXT, source_url TEXT, score REAL, grade TEXT, food_group TEXT, list_name TEXT,
      protein_type TEXT, protein_basis TEXT, weakest_aa TEXT, amino_score REAL, amino_profile TEXT, density REAL, description TEXT
    );
    CREATE TABLE food_nutrients (
      food_id TEXT NOT NULL REFERENCES foods(id), key TEXT NOT NULL, per_100g REAL NOT NULL, quality TEXT NOT NULL,
      PRIMARY KEY (food_id, key)
    ) WITHOUT ROWID;
    CREATE INDEX food_nutrients_key ON food_nutrients(key, per_100g);
    CREATE TABLE portions (
      food_id TEXT NOT NULL REFERENCES foods(id), label TEXT NOT NULL, grams REAL NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL
    );
    CREATE INDEX portions_food ON portions(food_id);
    CREATE TABLE ingredients (
      food_id TEXT NOT NULL REFERENCES foods(id), ingredient_id TEXT NOT NULL REFERENCES foods(id), per_100g REAL NOT NULL,
      PRIMARY KEY (food_id, ingredient_id)
    ) WITHOUT ROWID;
    CREATE VIRTUAL TABLE foods_fts USING fts5(
      food_id UNINDEXED, name, category, terms, plain_name, tokenize = 'porter unicode61 remove_diacritics 2', prefix = '2 3'
    );
  `);
}

export interface FoodRow {
  id: string;
  source: FoodSource;
  name: string;
  kind: FoodKind;
  category: string | null;
  chain: string | null;
  region: Region;
  estimate_ref: string | null;
  source_url: string | null;
  description: string | null;
}

export function statements(db: Database.Database) {
  const food = db.prepare(`INSERT INTO foods (id, source, name, kind, category, chain, region, estimate_ref, source_url, description)
    VALUES (@id, @source, @name, @kind, @category, @chain, @region, @estimate_ref, @source_url, @description)`);
  const nutrient = db.prepare('INSERT INTO food_nutrients (food_id, key, per_100g, quality) VALUES (?, ?, ?, ?)');
  const portion = db.prepare('INSERT INTO portions (food_id, label, grams, is_default, sort) VALUES (?, ?, ?, ?, ?)');
  const ingredient = db.prepare('INSERT INTO ingredients (food_id, ingredient_id, per_100g) VALUES (?, ?, ?)');
  const protein = db.prepare("UPDATE foods SET protein_type = ?, protein_basis = 'amino_acids', weakest_aa = ?, amino_score = ?, amino_profile = ? WHERE id = ?");
  const density = db.prepare('UPDATE foods SET density = ? WHERE id = ?');
  return {
    insertFood: (f: FoodRow) => food.run(f),
    insertNutrient: (foodId: string, key: string, per100: number, quality: Quality) => nutrient.run(foodId, key, per100, quality),
    insertPortion: (foodId: string, label: string, grams: number, isDefault: boolean, sort: number) =>
      portion.run(foodId, label, grams, isDefault ? 1 : 0, sort),
    insertIngredient: (foodId: string, ingredientId: string, per100: number) => ingredient.run(foodId, ingredientId, per100),
    setDensity: (foodId: string, gramsPerMl: number | null) => density.run(gramsPerMl, foodId),
    setAminoProfile: (foodId: string, profile: EaaProfile | null) => {
      if (!profile) return;
      const s = aminoScore(profile);
      protein.run(s.complete ? 'complete' : 'incomplete', s.weakest, s.score, formatEaaProfile(profile), foodId);
    },
  };
}

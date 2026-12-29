import Database from 'better-sqlite3';
import path from 'node:path';

let db: Database.Database | undefined;

export function getDb(): Database.Database {
  if (db) return db;
  const file = process.env.FOOD_DB ?? path.join(process.cwd(), 'data', 'food.db');
  try {
    db = new Database(file, { readonly: true, fileMustExist: true });
  } catch (cause) {
    throw new Error(`Cannot open ${file}: run \`npm run fetch-data\` then \`npm run import\` (${(cause as Error).message})`, { cause });
  }
  return db;
}

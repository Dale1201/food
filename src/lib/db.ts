import Database from 'better-sqlite3';
import path from 'node:path';

let db: Database.Database | undefined;

export function getDb(): Database.Database {
  db ??= new Database(process.env.FOOD_DB ?? path.join(process.cwd(), 'data', 'food.db'), { readonly: true, fileMustExist: true });
  return db;
}

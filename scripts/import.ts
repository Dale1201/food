import Database from 'better-sqlite3';
import { existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { importChains } from './import/chains';
import { finalize } from './import/finalize';
import { importFsanz } from './import/fsanz';
import { createSchema } from './import/schema';
import { importUsda } from './import/usda';

const DATA = path.join(process.cwd(), 'data');
const RAW = path.join(DATA, 'raw');
const TMP = path.join(process.cwd(), 'public', 'food.db.tmp');
const OUT = path.join(process.cwd(), 'public', 'food.db');

if (!existsSync(path.join(RAW, 'usda', 'food.csv'))) throw new Error('Raw data missing: run `npm run fetch-data` first');
mkdirSync(path.dirname(OUT), { recursive: true });
rmSync(TMP, { force: true });
const db = new Database(TMP);
db.pragma('journal_mode = OFF');
db.pragma('foreign_keys = ON');
createSchema(db);

const steps: [string, () => number][] = [
  ['fsanz', () => importFsanz(db, RAW)],
  ['usda', () => importUsda(db, RAW)],
  ['chains', () => importChains(db, path.join(DATA, 'chains'))],
  ['finalize', () => finalize(db)],
];
for (const [name, run] of steps) {
  const n = db.transaction(run)();
  console.log(`${name}: ${n}`);
}
db.close();
renameSync(TMP, OUT);
console.log('wrote', OUT);

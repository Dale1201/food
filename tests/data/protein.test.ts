import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('public/food.db', { readonly: true, fileMustExist: true });
const p = (id: string) =>
  db.prepare('SELECT protein_type type, protein_basis basis, weakest_aa weakest, amino_score score FROM foods WHERE id = ?').get(id) as {
    type: string | null;
    basis: string | null;
    weakest: string | null;
    score: number | null;
  };

test.each([
  ['usda-171287', 'complete', 'amino_acids'],
  ['usda-172421', 'complete', 'amino_acids'],
  ['fsanz-F000678', 'complete', 'food_type'],
])('%s is %s from %s', (id, type, basis) => {
  expect(p(id)).toMatchObject({ type, basis });
});

test('lentils (USDA) are weakest in methionine', () => {
  expect(p('usda-172421').weakest).toBe('saa');
});

test('white rice is incomplete, weakest in lysine, with a score', () => {
  const rice = db
    .prepare("SELECT protein_type type, weakest_aa weakest, amino_score score FROM foods WHERE id = 'usda-168935'")
    .get() as { type: string; weakest: string; score: number };
  expect(rice).toMatchObject({ type: 'incomplete', weakest: 'lys' });
  expect(rice.score).toBeLessThan(0.9);
});

test('AFCD foods with measured amino acids use them', () => {
  const n = db.prepare("SELECT count(*) FROM foods WHERE source = 'afcd' AND protein_basis = 'amino_acids'").pluck().get() as number;
  expect(n).toBeGreaterThan(100);
});

test('chain items borrow the type from their reference, marked estimated', () => {
  expect(p('kfc-au-wicked-wings')).toMatchObject({ type: 'complete', basis: 'estimated' });
});

test('foods with under 1 g protein per 100 g get no type', () => {
  const bad = db
    .prepare("SELECT count(*) FROM foods f JOIN food_nutrients n ON n.food_id = f.id AND n.key = 'protein' WHERE n.per_100g < 1 AND f.protein_type IS NOT NULL")
    .pluck()
    .get();
  expect(bad).toBe(0);
});

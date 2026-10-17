import 'server-only';
import { getDb } from './db';
import type { NutrientKey } from './nutrients';
import type { ProteinType } from './protein';
import { normalizeQuery, toFtsQuery } from './search';
import { MIN_KJ_FOR_DENSITY } from './serving';
import type { FoodDetail, FoodKind, FoodSummary, NutrientValue, Portion, Quality, Region } from './types';

const SUMMARY_COLS = `
  f.id, f.name, f.source, f.kind, f.region, f.chain, c.name AS chainName, f.grade, f.nrf,
  f.protein_type AS proteinType, f.protein_basis AS proteinBasis, f.weakest_aa AS weakestAa, f.amino_score AS aminoScore,
  p.label AS pLabel, p.grams AS pGrams,
  (SELECT per_100g FROM food_nutrients WHERE food_id = f.id AND key = 'energy_kj') AS energyKjPer100,
  (SELECT per_100g FROM food_nutrients WHERE food_id = f.id AND key = 'protein') AS proteinPer100`;
const SUMMARY_JOINS = `
  LEFT JOIN chains c ON c.slug = f.chain
  LEFT JOIN portions p ON p.food_id = f.id AND p.is_default = 1`;

type SummaryRow = Omit<FoodSummary, 'defaultPortion'> & { pLabel: string | null; pGrams: number | null };

function toSummary(r: SummaryRow): FoodSummary {
  const { pLabel, pGrams, ...rest } = r;
  return { ...rest, defaultPortion: pLabel && pGrams ? { label: pLabel, grams: pGrams, isDefault: true } : null };
}

export function searchFoods(q: string, limit = 30): FoodSummary[] {
  const fts = toFtsQuery(q);
  if (!fts) return [];
  const norm = normalizeQuery(q);
  const rows = getDb()
    .prepare(
      `SELECT ${SUMMARY_COLS}
      FROM foods_fts JOIN foods f ON f.id = foods_fts.food_id ${SUMMARY_JOINS}
      WHERE foods_fts MATCH @fts
      ORDER BY
        CASE WHEN lower(foods_fts.name) = @norm THEN 0 WHEN lower(foods_fts.name) LIKE @prefix THEN 1 ELSE 2 END,
        bm25(foods_fts, 0, 10.0, 2.0, 6.0) + CASE f.region WHEN 'au' THEN 0 ELSE 3 END
      LIMIT @limit`,
    )
    .all({ fts, norm, prefix: `${norm}%`, limit }) as SummaryRow[];
  return rows.map(toSummary);
}

export function getFood(id: string): FoodDetail | null {
  const db = getDb();
  const r = db
    .prepare(
      `SELECT ${SUMMARY_COLS}, f.category, f.source_url AS sourceUrl, f.estimate_ref AS estimateRefId,
        (SELECT name FROM foods WHERE id = f.estimate_ref) AS estimateRefName
      FROM foods f ${SUMMARY_JOINS} WHERE f.id = ?`,
    )
    .get(id) as
    | (SummaryRow & { category: string | null; sourceUrl: string | null; estimateRefId: string | null; estimateRefName: string | null })
    | undefined;
  if (!r) return null;
  const { category, sourceUrl, estimateRefId, estimateRefName, ...summary } = r;
  const nutrients = db.prepare('SELECT key, per_100g AS per100, quality FROM food_nutrients WHERE food_id = ?').all(id) as NutrientValue[];
  const portions = (
    db.prepare('SELECT label, grams, is_default AS isDefault FROM portions WHERE food_id = ? ORDER BY sort').all(id) as (Omit<Portion, 'isDefault'> & {
      isDefault: number;
    })[]
  ).map((p) => ({ ...p, isDefault: p.isDefault === 1 }));
  return {
    ...toSummary(summary),
    category,
    sourceUrl,
    nutrients,
    portions,
    estimateRef: estimateRefId ? { id: estimateRefId, name: estimateRefName ?? estimateRefId } : null,
  };
}

export function getFoods(ids: string[]): FoodDetail[] {
  return ids.map(getFood).filter((f): f is FoodDetail => f !== null);
}

export function listChains() {
  return getDb()
    .prepare(
      `SELECT c.slug, c.name, c.region, count(f.id) AS count FROM chains c JOIN foods f ON f.chain = c.slug
      GROUP BY c.slug ORDER BY c.region, c.name`,
    )
    .all() as { slug: string; name: string; region: Region; count: number }[];
}

export function getChain(slug: string) {
  const db = getDb();
  const c = db.prepare('SELECT slug, name, region FROM chains WHERE slug = ?').get(slug) as { slug: string; name: string; region: Region } | undefined;
  if (!c) return null;
  const items = (
    db.prepare(`SELECT ${SUMMARY_COLS}, f.category FROM foods f ${SUMMARY_JOINS} WHERE f.chain = ? ORDER BY f.category, f.name`).all(slug) as (SummaryRow & {
      category: string | null;
    })[]
  ).map(({ category, ...r }) => ({ ...toSummary(r), category }));
  return { ...c, items };
}

export type Basis = '100g' | 'serve' | '100kcal';
export interface FindOptions {
  key: NutrientKey;
  basis: Basis;
  kind?: FoodKind;
  region?: Region;
  limit?: number;
  sort?: 'amount' | 'score';
  minValue?: number;
  proteinType?: ProteinType;
}
export interface FinderRow {
  food: FoodSummary;
  value: number;
  quality: Quality;
}

export function findHigh(o: FindOptions): FinderRow[] {
  const value = {
    '100g': 'n.per_100g',
    serve: 'n.per_100g * p.grams / 100',
    '100kcal': `CASE WHEN e.per_100g >= ${MIN_KJ_FOR_DENSITY} THEN n.per_100g / (e.per_100g / 4.184) * 100 END`,
  }[o.basis];
  const rows = getDb()
    .prepare(
      `SELECT ${SUMMARY_COLS}, ${value} AS value, n.quality AS quality
      FROM food_nutrients n JOIN foods f ON f.id = n.food_id ${SUMMARY_JOINS}
      LEFT JOIN food_nutrients e ON e.food_id = f.id AND e.key = 'energy_kj'
      WHERE n.key = @key AND n.quality != 'estimated' AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region)
        AND (@ptype IS NULL OR f.protein_type = @ptype)
        AND value IS NOT NULL AND value >= @min ${o.sort === 'score' ? 'AND f.nrf IS NOT NULL' : ''}
      ORDER BY ${o.sort === 'score' ? 'f.nrf DESC, value DESC' : 'value DESC'} LIMIT @limit`,
    )
    .all({ key: o.key, kind: o.kind ?? null, region: o.region ?? null, limit: o.limit ?? 50, min: o.minValue ?? 0, ptype: o.proteinType ?? null }) as (SummaryRow & { value: number; quality: Quality })[];
  return rows.map(({ value, quality, ...r }) => ({ food: toSummary(r), value, quality }));
}

export function findBestOverall(o: { kind?: FoodKind; region?: Region; limit?: number }): FinderRow[] {
  const rows = getDb()
    .prepare(
      `SELECT ${SUMMARY_COLS} FROM foods f ${SUMMARY_JOINS}
      WHERE f.nrf IS NOT NULL AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region)
      ORDER BY f.nrf DESC LIMIT @limit`,
    )
    .all({ kind: o.kind ?? null, region: o.region ?? null, limit: o.limit ?? 50 }) as SummaryRow[];
  return rows.map((r) => ({ food: toSummary(r), value: r.nrf!, quality: 'measured' }));
}

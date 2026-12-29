import type { Db } from './db';
import { suitsDiet } from './diet';
import { GAP_FOODS } from './gap-foods';
import type { Amounts, Candidate } from './gaps';
import type { NutrientKey } from './nutrients';
import type { Diet } from './profile';
import type { ProteinType } from './protein';
import { normalizeQuery, toFtsQuery } from './search';
import { MIN_KJ_FOR_DENSITY, scale } from './serving';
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

export function searchFoods(db: Db, q: string, limit = 30): FoodSummary[] {
  const fts = toFtsQuery(q);
  if (!fts) return [];
  const norm = normalizeQuery(q);
  const rows = db.all<SummaryRow>(
    `SELECT ${SUMMARY_COLS}
      FROM foods_fts JOIN foods f ON f.id = foods_fts.food_id ${SUMMARY_JOINS}
      WHERE foods_fts MATCH @fts
      ORDER BY
        CASE WHEN lower(foods_fts.name) = @norm THEN 0 WHEN lower(foods_fts.name) LIKE @prefix THEN 1 ELSE 2 END,
        bm25(foods_fts, 0, 10.0, 2.0, 6.0) + CASE f.region WHEN 'au' THEN 0 ELSE 3 END
      LIMIT @limit`,
    { fts, norm, prefix: `${norm}%`, limit },
  );
  return rows.map(toSummary);
}

export function getFood(db: Db, id: string): FoodDetail | null {
  const [r] = db.all<SummaryRow & { category: string | null; density: number | null; sourceUrl: string | null; estimateRefId: string | null; estimateName: string | null; estimateUrl: string | null }>(
    `SELECT ${SUMMARY_COLS}, f.category, f.density, f.source_url AS sourceUrl, f.estimate_ref AS estimateRefId,
        f.estimate_name AS estimateName, f.estimate_url AS estimateUrl
      FROM foods f ${SUMMARY_JOINS} WHERE f.id = ?`,
    [id],
  );
  if (!r) return null;
  const { category, density, sourceUrl, estimateRefId, estimateName, estimateUrl, ...summary } = r;
  const nutrients = db.all<NutrientValue>('SELECT key, per_100g AS per100, quality FROM food_nutrients WHERE food_id = ?', [id]);
  const portions = db
    .all<Omit<Portion, 'isDefault'> & { isDefault: number }>('SELECT label, grams, is_default AS isDefault FROM portions WHERE food_id = ? ORDER BY sort', [id])
    .map((p) => ({ ...p, isDefault: p.isDefault === 1 }));
  return {
    ...toSummary(summary),
    category,
    density,
    sourceUrl,
    nutrients,
    portions,
    estimateRef: estimateName ? { id: estimateRefId, name: estimateName, url: estimateUrl } : null,
  };
}

export function getFoods(db: Db, ids: string[]): FoodDetail[] {
  return ids.map((id) => getFood(db, id)).filter((f): f is FoodDetail => f !== null);
}

export function listChains(db: Db) {
  return db.all<{ slug: string; name: string; count: number }>(
    `SELECT c.slug, c.name, count(f.id) AS count FROM chains c JOIN foods f ON f.chain = c.slug
      GROUP BY c.slug ORDER BY c.name`,
  );
}

export function getChain(db: Db, slug: string) {
  const [c] = db.all<{ slug: string; name: string }>('SELECT slug, name FROM chains WHERE slug = ?', [slug]);
  if (!c) return null;
  const items = db
    .all<SummaryRow & { category: string | null }>(`SELECT ${SUMMARY_COLS}, f.category FROM foods f ${SUMMARY_JOINS} WHERE f.chain = ? ORDER BY f.category, f.name`, [slug])
    .map(({ category, ...r }) => ({ ...toSummary(r), category }));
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

export function findHigh(db: Db, o: FindOptions): FinderRow[] {
  const value = {
    '100g': 'n.per_100g',
    serve: 'n.per_100g * p.grams / 100',
    '100kcal': `CASE WHEN e.per_100g >= ${MIN_KJ_FOR_DENSITY} THEN n.per_100g / (e.per_100g / 4.184) * 100 END`,
  }[o.basis];
  const rows = db.all<SummaryRow & { value: number; quality: Quality }>(
    `SELECT ${SUMMARY_COLS}, ${value} AS value, n.quality AS quality
      FROM food_nutrients n JOIN foods f ON f.id = n.food_id ${SUMMARY_JOINS}
      LEFT JOIN food_nutrients e ON e.food_id = f.id AND e.key = 'energy_kj'
      WHERE n.key = @key AND n.quality != 'estimated' AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region)
        AND (@ptype IS NULL OR f.protein_type = @ptype)
        AND value > 0 AND value >= @min ${o.sort === 'score' ? 'AND f.nrf IS NOT NULL' : ''}
      ORDER BY ${o.sort === 'score' ? 'f.nrf DESC, value DESC' : 'value DESC'} LIMIT @limit`,
    { key: o.key, kind: o.kind ?? null, region: o.region ?? null, limit: o.limit ?? 50, min: o.minValue ?? 0, ptype: o.proteinType ?? null },
  );
  return rows.map(({ value, quality, ...r }) => ({ food: toSummary(r), value, quality }));
}

export function findBestOverall(db: Db, o: { kind?: FoodKind; region?: Region; limit?: number }): FinderRow[] {
  const rows = db.all<SummaryRow>(
    `SELECT ${SUMMARY_COLS} FROM foods f ${SUMMARY_JOINS}
      WHERE f.nrf IS NOT NULL AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region)
      ORDER BY f.nrf DESC LIMIT @limit`,
    { kind: o.kind ?? null, region: o.region ?? null, limit: o.limit ?? 50 },
  );
  return rows.map((r) => ({ food: toSummary(r), value: r.nrf!, quality: 'measured' }));
}

/** The curated foods that suit the diet, with measured amounts in one serve. */
export function gapCandidates(db: Db, diet: Diet): Candidate[] {
  const rows = db.all<{ id: string; name: string; category: string | null; per100: string }>(
    `SELECT f.id, f.name, f.category, json_group_object(n.key, n.per_100g) AS per100
      FROM foods f JOIN food_nutrients n ON n.food_id = f.id AND n.quality = 'measured' AND n.key NOT LIKE 'raw:%'
      WHERE f.region = 'au' AND f.kind != 'fast_food' AND f.name IN (SELECT value FROM json_each(?))
      GROUP BY f.id`,
    [JSON.stringify(GAP_FOODS.map((f) => f.name))],
  );
  const byName = new Map(rows.map((r) => [r.name, r]));
  return GAP_FOODS.flatMap(({ name, kind, portion }) => {
    const row = byName.get(name);
    if (!row) return [];
    const per100: Amounts = JSON.parse(row.per100);
    if (!suitsDiet(diet, { ...row, cholesterol: per100.cholesterol })) return [];
    const amounts = Object.fromEntries(Object.entries(per100).map(([key, v]) => [key, scale(v, portion.grams)]));
    return [{ id: row.id, name, kind, portion, amounts }];
  });
}

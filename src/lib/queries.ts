import { conditionBasis, type Condition } from './conditions';
import { mergeResults, searchCustomFoods } from './custom-foods';
import type { Db } from './db';
import { suitsDiet } from './diet';
import { GAP_FOODS } from './gap-foods';
import type { Amounts, Candidate } from './gaps';
import { DEFAULT_SORT, sizeRule, type FastFoodFilters, type FastFoodSort, type LimitKey } from './fast-food';
import type { NutrientKey } from './nutrients';
import { PAIRING_PARTNERS, type PairingPartner } from './pairing';
import type { Diet } from './profile';
import { parseEaaProfile, type ProteinType } from './protein';
import { normalizeQuery, toFtsQuery } from './search';
import { MIN_KJ_FOR_DENSITY, scale } from './serving';
import type { FoodDetail, FoodKind, FoodSummary, Ingredient, NutrientValue, Portion, Quality, Region } from './types';

const PLAIN_NAME = 'coalesce(f.plain_name, f.name)';
const SUMMARY_COLS = `
  f.id, f.name, ${PLAIN_NAME} AS plainName, f.category, f.source, f.kind, f.region, f.chain, c.name AS chainName, f.grade, f.score,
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
        CASE WHEN @norm IN (lower(foods_fts.name), lower(foods_fts.plain_name)) THEN 0
          WHEN replace(lower(foods_fts.name), ',', '') || ' ' LIKE @prefix
            OR (@norm LIKE '% %' AND replace(lower(foods_fts.plain_name), ',', '') || ' ' LIKE @prefix) THEN 1 ELSE 2 END,
        bm25(foods_fts, 0, 5.0, 2.0, 6.0, 5.0) + CASE f.region WHEN 'au' THEN 0 ELSE 3 END
      LIMIT @limit`,
    { fts, norm, prefix: `${norm} %`, limit },
  );
  return mergeResults<FoodSummary>(searchCustomFoods(db.custom ?? [], q), rows.map(toSummary), limit);
}

export function getFood(db: Db, id: string): FoodDetail | null {
  const custom = db.custom?.find((f) => f.id === id);
  if (custom) return custom;
  const [r] = db.all<SummaryRow & { description: string | null; aminoProfile: string | null; density: number | null; sourceUrl: string | null; estimateRefId: string | null; estimateName: string | null; estimateUrl: string | null }>(
    `SELECT ${SUMMARY_COLS}, f.description, f.amino_profile AS aminoProfile, f.density, f.source_url AS sourceUrl, f.estimate_ref AS estimateRefId,
        f.estimate_name AS estimateName, f.estimate_url AS estimateUrl
      FROM foods f ${SUMMARY_JOINS} WHERE f.id = ?`,
    [id],
  );
  if (!r) return null;
  const { description, aminoProfile, density, sourceUrl, estimateRefId, estimateName, estimateUrl, ...summary } = r;
  const nutrients = db.all<NutrientValue>('SELECT key, per_100g AS per100, quality FROM food_nutrients WHERE food_id = ?', [id]);
  const portions = db
    .all<Omit<Portion, 'isDefault'> & { isDefault: number }>('SELECT label, grams, is_default AS isDefault FROM portions WHERE food_id = ? ORDER BY sort', [id])
    .map((p) => ({ ...p, isDefault: p.isDefault === 1 }));
  const ingredients = db.all<Ingredient>(
    `SELECT f.id, ${PLAIN_NAME} AS plainName, i.per_100g AS per100 FROM ingredients i JOIN foods f ON f.id = i.ingredient_id
      WHERE i.food_id = ? ORDER BY i.per_100g DESC, plainName`,
    [id],
  );
  return {
    ...toSummary(summary),
    description,
    ingredients,
    aminoProfile: parseEaaProfile(aminoProfile),
    density,
    sourceUrl,
    nutrients,
    portions,
    estimateRef: estimateName ? { id: estimateRefId, name: estimateName, url: estimateUrl } : null,
  };
}

/** Saved lists keep a copy of the name, which can be older than the data. */
export function plainNamesOf(db: Db, ids: string[]): Map<string, string> {
  const rows = db.all<{ id: string; plainName: string }>(`SELECT f.id, ${PLAIN_NAME} AS plainName FROM foods f WHERE f.id IN (SELECT value FROM json_each(?))`, [JSON.stringify(ids)]);
  return new Map(rows.map((r) => [r.id, r.plainName]));
}

export function getFoods(db: Db, ids: string[]): FoodDetail[] {
  return ids.map((id) => getFood(db, id)).filter((f): f is FoodDetail => f !== null);
}

export function getPairingPartners(db: Db): PairingPartner[] {
  const ids = PAIRING_PARTNERS.map((p) => p.id);
  const rows = db.all<{ id: string; stored: string | null; proteinPer100: number }>(
    `SELECT f.id, f.amino_profile AS stored, n.per_100g AS proteinPer100
      FROM foods f JOIN food_nutrients n ON n.food_id = f.id AND n.key = 'protein'
      WHERE f.id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  const found = new Map(rows.map((r) => [r.id, r]));
  return PAIRING_PARTNERS.flatMap((p) => {
    const row = found.get(p.id);
    const profile = parseEaaProfile(row?.stored ?? null);
    return row && profile ? [{ ...p, profile, proteinPer100: row.proteinPer100 }] : [];
  });
}

export function listChains(db: Db) {
  return db.all<{ slug: string; name: string; count: number; official: number }>(
    `SELECT c.slug, c.name, count(f.id) AS count, sum(e.quality = 'official') AS official
      FROM chains c JOIN foods f ON f.chain = c.slug JOIN food_nutrients e ON e.food_id = f.id AND e.key = 'energy_kj'
      GROUP BY c.slug ORDER BY c.name`,
  );
}

export function getChain(db: Db, slug: string) {
  const [c] = db.all<{ slug: string; name: string }>('SELECT slug, name FROM chains WHERE slug = ?', [slug]);
  if (!c) return null;
  const items = db
    .all<SummaryRow & { quality: Quality }>(
      `SELECT ${SUMMARY_COLS}, e.quality FROM foods f ${SUMMARY_JOINS}
        JOIN food_nutrients e ON e.food_id = f.id AND e.key = 'energy_kj' WHERE f.chain = ? ORDER BY f.category, f.name`,
      [slug],
    )
    .map(({ quality, ...r }) => ({ ...toSummary(r), quality }));
  return { ...c, items };
}

export type Basis = '100g' | 'serve' | '100kcal';
export const FINDER_LIMIT = 50;
interface FilterOptions {
  kind?: FoodKind;
  region?: Region;
  limit?: number;
  conditions?: readonly Condition[];
}
export interface FindOptions extends FilterOptions {
  key: NutrientKey;
  basis: Basis;
  sort?: 'amount' | 'score';
  minValue?: number;
  proteinType?: ProteinType;
}
export interface FinderRow {
  food: FoodSummary;
  value: number;
  quality: Quality;
  /** One entry per condition, in the same order. */
  met: { value: number; quality: Quality }[];
}

const ENERGY_JOIN = "LEFT JOIN food_nutrients e ON e.food_id = f.id AND e.key = 'energy_kj'";

const basisValue = (n: string, basis: Basis) =>
  ({
    '100g': `${n}.per_100g`,
    serve: `${n}.per_100g * p.grams / 100`,
    '100kcal': `CASE WHEN e.per_100g >= ${MIN_KJ_FOR_DENSITY} THEN ${n}.per_100g / (e.per_100g / 4.184) * 100 END`,
  })[basis];

// Label values are stored per 100 g, so "3 g per serve" can come back as 2.9999999999999996.
const bound = ({ op, amount }: Condition) => amount * (op === 'min' ? 1 - 1e-9 : 1 + 1e-9);

// The inner joins drop foods with no value for a conditioned nutrient: missing is not zero.
function conditionsSql(conditions: readonly Condition[], basis: Basis) {
  const parts = conditions.map((c, i) => ({ ...c, n: `c${i}`, value: basisValue(`c${i}`, conditionBasis(c.key, basis)) }));
  return {
    col: `json_array(${parts.map(({ n, value }) => `json_object('value', ${value}, 'quality', ${n}.quality)`).join(', ')}) AS met`,
    joins: parts.map(({ n }) => `JOIN food_nutrients ${n} ON ${n}.food_id = f.id AND ${n}.key = @${n}key`).join(' '),
    where: parts.map(({ n, op, value }) => `AND ${value} ${op === 'min' ? '>=' : '<='} @${n}amount`).join(' '),
    params: Object.fromEntries(parts.flatMap((c) => [[`${c.n}key`, c.key], [`${c.n}amount`, bound(c)]])),
  };
}

export function findHigh(db: Db, o: FindOptions): FinderRow[] {
  const c = conditionsSql(o.conditions ?? [], o.basis);
  const rows = db.all<SummaryRow & { value: number; quality: Quality; met: string }>(
    `SELECT ${SUMMARY_COLS}, ${basisValue('n', o.basis)} AS value, n.quality AS quality, ${c.col}
      FROM food_nutrients n JOIN foods f ON f.id = n.food_id ${SUMMARY_JOINS} ${ENERGY_JOIN} ${c.joins}
      WHERE n.key = @key AND n.quality != 'estimated' AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region)
        AND (@ptype IS NULL OR f.protein_type = @ptype)
        AND value > 0 AND value >= @min ${o.sort === 'score' ? 'AND f.score IS NOT NULL' : ''} ${c.where}
      ORDER BY ${o.sort === 'score' ? 'f.score DESC, value DESC' : 'value DESC'}, f.id LIMIT @limit`,
    { key: o.key, kind: o.kind ?? null, region: o.region ?? null, limit: o.limit ?? FINDER_LIMIT, min: o.minValue ?? 0, ptype: o.proteinType ?? null, ...c.params },
  );
  return rows.map(({ value, quality, met, ...r }) => ({ food: toSummary(r), value, quality, met: JSON.parse(met) }));
}

/** At most this many foods in the varied list come from one food group, unless the filters leave too little else. */
const GROUP_MAX = 8;

/** The best of every group in the order given, so that fish and beans do not take every place. */
function varied<T extends { foodGroup: string | null }>(foods: T[], limit: number): T[] {
  const taken = new Map<string | null, number>();
  const [first, rest]: [T[], T[]] = [[], []];
  for (const food of foods) {
    const n = taken.get(food.foodGroup) ?? 0;
    taken.set(food.foodGroup, n + 1);
    (n < GROUP_MAX ? first : rest).push(food);
  }
  const picked = new Set([...first, ...rest].slice(0, limit));
  return foods.filter((food) => picked.has(food));
}

/** Foods by health score, one row for each name. `mixed` limits how many come from one food group. */
export function findBestOverall(db: Db, o: FilterOptions & { basis?: Basis; mixed?: boolean }): FinderRow[] {
  const c = conditionsSql(o.conditions ?? [], o.basis ?? '100kcal');
  const limit = o.limit ?? FINDER_LIMIT;
  const best = db.all<SummaryRow & { met: string; foodGroup: string | null }>(
    `SELECT * FROM (
      SELECT ${SUMMARY_COLS}, f.food_group AS foodGroup, ${c.col}, row_number() OVER (PARTITION BY f.list_name ORDER BY f.score DESC, f.id) AS variant
      FROM foods f ${SUMMARY_JOINS} ${ENERGY_JOIN} ${c.joins}
      WHERE f.score IS NOT NULL AND f.list_name IS NOT NULL AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region) ${c.where}
    ) WHERE variant = 1 ORDER BY score DESC, id LIMIT @limit`,
    { kind: o.kind ?? null, region: o.region ?? null, limit: o.mixed ? 1000 : limit, ...c.params },
  );
  return (o.mixed ? varied(best, limit) : best).map((row) => ({ food: toSummary(row), value: row.score!, quality: 'measured', met: JSON.parse(row.met) }));
}

export interface FastFoodRow {
  food: FoodSummary;
  portion: Portion;
  /** For the whole portion. Null where the menu item has no value. */
  amounts: Record<LimitKey, { value: number; quality: Quality } | null>;
}

// An estimate borrowed from another food cannot show that an item is within a limit, or rank it.
const known = (key: LimitKey) => `CASE WHEN ${key}Quality != 'estimated' THEN ${key} END`;
// Rounds as formatAmount does, so an item shown as 30 g meets a limit of 30 g.
const shown = (key: LimitKey) => `round(${known(key)}, CASE WHEN ${key} < 1 THEN 2 WHEN ${key} < 10 THEN 1 ELSE 0 END)`;
const FAST_FOOD_ORDER: Record<FastFoodSort, string> = {
  sodium: `${known('sodium')} ASC NULLS LAST`,
  protein: `${known('protein')} DESC NULLS LAST`,
  kcal: `${known('kcal')} ASC NULLS LAST`,
  density: `CASE WHEN energyKjPer100 >= ${MIN_KJ_FOR_DENSITY} THEN ${known('protein')} / kcal END DESC NULLS LAST`,
};

/** Every fast food item with a size that fits the filters, once each, at the size `sizeRule` picks. */
export function findFastFood(db: Db, f: FastFoodFilters): FastFoodRow[] {
  type AmountCols = Record<LimitKey, number | null> & Record<`${LimitKey}Quality`, Quality | null>;
  const rows = db.all<SummaryRow & AmountCols & { label: string; grams: number; isDefault: number }>(
    `WITH serves AS (
        SELECT s.food_id, s.label, s.grams, s.is_default AS isDefault, abs(s.grams - usual.grams) AS gap,
          e.per_100g * s.grams / 418.4 AS kcal, e.quality AS kcalQuality,
          pr.per_100g * s.grams / 100 AS protein, pr.quality AS proteinQuality,
          na.per_100g * s.grams / 100 AS sodium, na.quality AS sodiumQuality
        FROM foods JOIN portions s ON s.food_id = foods.id
        JOIN portions usual ON usual.food_id = foods.id AND usual.is_default = 1
        LEFT JOIN food_nutrients e ON e.food_id = foods.id AND e.key = 'energy_kj'
        LEFT JOIN food_nutrients pr ON pr.food_id = foods.id AND pr.key = 'protein'
        LEFT JOIN food_nutrients na ON na.food_id = foods.id AND na.key = 'sodium'
        WHERE foods.kind = 'fast_food' AND (@chain IS NULL OR foods.chain = @chain)
      ), fits AS (
        SELECT *, row_number() OVER (PARTITION BY food_id ORDER BY CASE @size WHEN 'largest' THEN -grams ELSE gap END, grams) AS pick
        FROM serves
        WHERE (@kcal IS NULL OR ${shown('kcal')} <= @kcal)
          AND (@protein IS NULL OR ${shown('protein')} >= @protein)
          AND (@sodium IS NULL OR ${shown('sodium')} <= @sodium)
      )
      SELECT ${SUMMARY_COLS}, fits.label, fits.grams, isDefault, kcal, kcalQuality, protein, proteinQuality, sodium, sodiumQuality
      FROM fits JOIN foods f ON f.id = fits.food_id ${SUMMARY_JOINS}
      WHERE pick = 1
      ORDER BY ${FAST_FOOD_ORDER[f.sort ?? DEFAULT_SORT]}, ${known('protein')} DESC NULLS LAST, f.name, f.id`,
    { kcal: f.kcal ?? null, protein: f.protein ?? null, sodium: f.sodium ?? null, chain: f.chain ?? null, size: sizeRule(f) },
  );
  const amount = (value: number | null, quality: Quality | null) => (value !== null && quality ? { value, quality } : null);
  return rows.map(({ label, grams, isDefault, kcal, kcalQuality, protein, proteinQuality, sodium, sodiumQuality, ...r }) => ({
    food: toSummary(r),
    portion: { label, grams, isDefault: isDefault === 1 },
    amounts: { kcal: amount(kcal, kcalQuality), protein: amount(protein, proteinQuality), sodium: amount(sodium, sodiumQuality) },
  }));
}

/** The curated foods that suit the diet, with measured amounts in one serve. */
export function gapCandidates(db: Db, diet: Diet): Candidate[] {
  const rows = db.all<{ id: string; name: string; plainName: string; category: string | null; per100: string }>(
    `SELECT f.id, f.name, ${PLAIN_NAME} AS plainName, f.category, json_group_object(n.key, n.per_100g) AS per100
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
    return [{ id: row.id, plainName: row.plainName, kind, portion, amounts }];
  });
}

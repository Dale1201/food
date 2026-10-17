# Food Nutrient Lookup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local desktop web app to look up macros and profile-ranked vitamins/minerals for Australian ingredients, dishes and fast-food items.

**Architecture:** Import scripts turn FSANZ (AFCD Release 3 + AUSNUT 2023), USDA SR Legacy and hand-curated chain menus into one SQLite file with canonical nutrient keys and an FTS5 index.
A Next.js App Router app reads that file server-side; per-user state (profile, favourites, recents, compare list) lives in browser localStorage and all profile-dependent maths (targets, ordering, warnings) runs client-side from pure functions in `src/lib`.

**Tech Stack:** Next.js 16 (App Router, TypeScript, Tailwind CSS 4), better-sqlite3 13, SheetJS xlsx 0.20.3 (CDN tarball), csv-parse 7, tsx, Vitest 5, Playwright 1.64.

**Spec:** `docs/superpowers/specs/2026-10-17-food-nutrient-lookup-design.md`

## Global Constraints

- Local only: `npm run dev` on macOS, Node 22; no auth, no hosting, no network calls at runtime.
- Never run `git commit` without the user's explicit permission. Where a task says "Checkpoint", stop and ask the user whether to commit.
- Never use the em dash character in code, copy or docs; use "-".
- Comments rare and short; only what code cannot say.
- Nutrient values are stored per 100 g; serve amounts are always derived (`per100 * grams / 100`).
- Missing data is not zero: absent nutrient rows render as "-" and are excluded from "best" highlighting and sums.
- Every non-measured value is badged in the UI: `official` (chain), `reported` (3rd-party source), `estimated` (borrowed from a reference food).
- Raw downloads live in `data/raw/` and the built DB at `data/food.db`; both gitignored.
- Profile ages are clamped to 14-100 (NRV tables below 14 are out of scope).

## Review Focus

1. Foods with ~zero energy (water, salt, diet soft drink): per-100 kcal finder and NRF9.3 must not divide by ~0; expect score `null`, grade "-", and exclusion from per-100 kcal rankings. Tests in Task 4 and Task 8.
2. Missing vs zero: a nutrient absent for a food must show "-" not "0%", and must not win or lose "best" in compare. Tests in Task 4 (`bestIndex`) and Task 10 (render).
3. Search input with punctuation, apostrophes, FTS operators or nothing usable (`macca's`, `"`, `AND`, `c++`, spaces) must never throw an FTS5 syntax error. Tests in Task 8.
4. Custom grams input invalid (empty, 0, negative, `abc`, 1e9) must be ignored without NaN on screen. Tests in Task 4 (`parseGrams`) and Task 15 (E2E).
5. Corrupt or stale localStorage (bad JSON, missing fields, age 5, pregnant male) must fall back to sane defaults, not crash. Tests in Task 3 (`parseProfile`) and Task 9 (`readStore`).

---

## File Structure

```
package.json, next.config.ts, tsconfig.json, vitest.config.ts, playwright.config.ts, eslint.config.mjs, .gitignore
data/chains/kfc-au.json, mcdonalds-au.json, hungry-jacks-au.json, subway-au.json, guzman-au.json, dominos-au.json
scripts/fetch-data.ts            download + unzip raw sources into data/raw
scripts/import.ts                orchestrator: build data/food.db.tmp, then rename
scripts/import/xlsx.ts           readSheet / headerIndex helpers
scripts/import/maps.ts           FSANZ header -> key maps, USDA id -> key mapping
scripts/import/schema.ts         CREATE TABLE statements
scripts/import/fsanz.ts          AFCD + AUSNUT merge by public food key, measures
scripts/import/usda.ts           SR Legacy foods, nutrients, portions, US chains
scripts/import/chains.ts         curated chain JSON + estimation
scripts/import/finalize.ts       NRF9.3 + grades + FTS index
src/lib/nutrients.ts             canonical registry, NutrientKey type
src/lib/types.ts                 Quality, Portion, NutrientValue, FoodSummary, FoodDetail
src/lib/profile.ts               Profile type, defaults, parseProfile
src/lib/nrv.ts                   ANZ NRV tables, targetsFor
src/lib/priority.ts              orderMicros(profile)
src/lib/serving.ts               parseGrams, scale, kcal helpers, amountsFor
src/lib/score.ts                 nrf93, quintile cutoffs, grade
src/lib/warnings.ts              warningsFor
src/lib/compare.ts               bestIndex
src/lib/format.ts                formatAmount, formatPct
src/lib/search.ts                toFtsQuery (pure)
src/lib/db.ts                    read-only better-sqlite3 handle
src/lib/queries.ts               searchFoods, getFood, getFoods, listChains, getChain, findHigh
src/lib/store.ts                 readStore/writeStore + useStore hook (localStorage)
src/components/*.tsx             UI pieces
src/app/**                       pages + /api/search route
tests/data/*.test.ts             spot checks against built DB
e2e/*.spec.ts                    Playwright
```

---

### Task 1: Scaffold and tooling

**Files:**
- Create: whole Next.js skeleton, `vitest.config.ts`, `playwright.config.ts`, `.gitignore` additions, `src/lib/smoke.test.ts`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `lint`, `test`, `test:data`, `test:e2e`, `fetch-data`, `import`.

- [ ] **Step 1: Scaffold in the existing repo**

The repo already holds `docs/`; scaffold into a temp dir and move files in.

```bash
cd /Users/d.beniga/Documents/Repos/food
npx create-next-app@16.4.2 scaffold-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --disable-git --yes
rsync -a scaffold-tmp/ ./ && rm -rf scaffold-tmp
npm pkg set name=food
npm i better-sqlite3@13.0.3 csv-parse@7.0.3 https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
npm i -D @types/better-sqlite3@9.6.0 tsx@4.23.15 vitest@5.0.5 @playwright/test@1.64.1
npx playwright install chromium
```

- [ ] **Step 2: Configure**

`next.config.ts`:
```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3'],
};

export default nextConfig;
```

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: {
    environment: 'node',
    include: process.env.DATA_TESTS ? ['tests/data/**/*.test.ts'] : ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
```

`playwright.config.ts`:
```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:3123' },
  webServer: { command: 'npm run build && npx next start -p 3123', url: 'http://localhost:3123', timeout: 240_000, reuseExistingServer: false },
});
```

Add to `package.json` scripts:
```json
"test": "vitest run",
"test:data": "DATA_TESTS=1 vitest run",
"test:e2e": "playwright test",
"fetch-data": "tsx scripts/fetch-data.ts",
"import": "tsx scripts/import.ts",
"lint": "eslint ."
```

Append to `.gitignore`:
```
/data/raw/
/data/food.db
/data/food.db.tmp
/test-results/
/playwright-report/
```

- [ ] **Step 3: Smoke test**

`src/lib/smoke.test.ts`:
```ts
import { expect, test } from 'vitest';

test('vitest runs', () => {
  expect(1 + 1).toBe(2);
});
```

Run: `npm test` - Expected: 1 passed. Run `npm run lint` - Expected: no errors. Then delete `src/lib/smoke.test.ts`.

- [ ] **Step 4: Checkpoint** - ask the user whether to commit "chore: scaffold Next.js app".

---

### Task 2: Canonical nutrient registry and source maps

**Files:**
- Create: `src/lib/nutrients.ts`, `src/lib/types.ts`, `scripts/import/maps.ts`
- Test: `scripts/import/maps.test.ts`

**Interfaces:**
- Produces:
  - `NUTRIENTS: readonly NutrientDef[]`, `type NutrientKey`, `NUTRIENT_BY_KEY: Record<NutrientKey, NutrientDef>`, `MICRO_KEYS: NutrientKey[]`, `isNutrientKey(k: string): k is NutrientKey`
  - `type Quality = 'measured' | 'official' | 'reported' | 'estimated'`
  - `normalizeHeader(h: unknown): string`
  - `AFCD_MAP`, `AUSNUT_MAP: Record<string, { key: NutrientKey; factor?: number }>`
  - `mapFsanzRow(headers: string[], row: unknown[], map, firstDataCol: number): { mapped: Partial<Record<NutrientKey, number>>; raw: Record<string, number> }`
  - `mapUsdaNutrients(raw: Map<number, number>): Partial<Record<NutrientKey, number>>`
  - `toNum(v: unknown): number | null`

- [ ] **Step 1: Write the failing tests**

`scripts/import/maps.test.ts`:
```ts
import { describe, expect, test } from 'vitest';
import { AFCD_MAP, AUSNUT_MAP, mapFsanzRow, mapUsdaNutrients, normalizeHeader, toNum } from './maps';
import { NUTRIENTS } from '@/lib/nutrients';

describe('normalizeHeader', () => {
  test('collapses CRLF and whitespace', () => {
    expect(normalizeHeader('Energy with dietary fibre, equated \r\n(kJ)')).toBe('Energy with dietary fibre, equated (kJ)');
  });
});

describe('toNum', () => {
  test.each([[3, 3], ['2.5', 2.5], [null, null], ['', null], ['n/a', null], [Number.NaN, null]])('%s', (v, want) => {
    expect(toNum(v)).toBe(want);
  });
});

describe('maps', () => {
  test('every mapped key is a registry key', () => {
    const keys = new Set(NUTRIENTS.map((n) => n.key));
    for (const m of [AFCD_MAP, AUSNUT_MAP]) for (const v of Object.values(m)) expect(keys.has(v.key)).toBe(true);
  });

  test('mapFsanzRow maps known columns, converts trans fat mg to g, keeps raw extras, skips %T and mg/gN', () => {
    const headers = ['Public Food Key', 'Classification', 'Derivation', 'Food Name', 'Iron (Fe) (mg)', 'Total trans fatty acids, imputed (mg)', 'Lutein (ug)', 'C4 (%T)', 'Alanine (mg/gN)', 'Calcium (Ca) (mg)'];
    const row = ['F1', 1, 'Analysed', 'Thing', 3.2, 500, 12, 1, 2, null];
    const { mapped, raw } = mapFsanzRow(headers, row, AFCD_MAP, 4);
    expect(mapped).toEqual({ iron: 3.2, trans_fat: 0.5 });
    expect(raw).toEqual({ 'Lutein (ug)': 12 });
  });
});

describe('mapUsdaNutrients', () => {
  test('derives available carbs, energy kJ fallback, omega-3 sum in mg', () => {
    const raw = new Map<number, number>([
      [1008, 100], [1005, 20], [1079, 5], [1278, 0.1], [1272, 0.2], [1280, 0.05], [1270, 0.4], [1093, 300],
    ]);
    const out = mapUsdaNutrients(raw);
    expect(out.energy_kj).toBeCloseTo(418.4);
    expect(out.carbs).toBe(15);
    expect(out.lc_omega3).toBeCloseTo(350);
    expect(out.ala).toBe(0.4);
    expect(out.sodium).toBe(300);
  });

  test('prefers measured kJ and ALA c,c,c; carbs never negative', () => {
    const out = mapUsdaNutrients(new Map([[1062, 1100], [1008, 263], [1404, 0.3], [1270, 0.9], [1005, 1], [1079, 3]]));
    expect(out.energy_kj).toBe(1100);
    expect(out.ala).toBe(0.3);
    expect(out.carbs).toBe(0);
  });

  test('omits omega-3 when no component present', () => {
    expect(mapUsdaNutrients(new Map([[1003, 10]])).lc_omega3).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run scripts/import/maps.test.ts` - Expected: FAIL, cannot resolve `./maps`.

- [ ] **Step 3: Implement**

`src/lib/types.ts`:
```ts
import type { NutrientKey } from './nutrients';

export type Quality = 'measured' | 'official' | 'reported' | 'estimated';
export type FoodKind = 'ingredient' | 'dish' | 'fast_food';
export type Region = 'au' | 'us';

export interface Portion {
  label: string;
  grams: number;
  isDefault: boolean;
}

export interface NutrientValue {
  key: NutrientKey | `raw:${string}`;
  per100: number;
  quality: Quality;
}

export interface FoodSummary {
  id: string;
  name: string;
  source: 'afcd' | 'ausnut' | 'usda' | 'chain';
  kind: FoodKind;
  region: Region;
  chain: string | null;
  chainName: string | null;
  grade: string | null;
  defaultPortion: Portion | null;
  energyKjPer100: number | null;
  proteinPer100: number | null;
}

export interface FoodDetail extends FoodSummary {
  category: string | null;
  sourceUrl: string | null;
  estimateRef: { id: string; name: string } | null;
  nrf: number | null;
  nutrients: NutrientValue[];
  portions: Portion[];
}
```

`src/lib/nutrients.ts`:
```ts
export type Unit = 'kJ' | 'g' | 'mg' | 'ug';
export type NutrientGroup = 'energy' | 'macro' | 'vitamin' | 'mineral' | 'fatty_acid' | 'other';

export interface NutrientDef {
  key: string;
  name: string;
  unit: Unit;
  group: NutrientGroup;
}

export const NUTRIENTS = [
  { key: 'energy_kj', name: 'Energy', unit: 'kJ', group: 'energy' },
  { key: 'protein', name: 'Protein', unit: 'g', group: 'macro' },
  { key: 'fat', name: 'Fat', unit: 'g', group: 'macro' },
  { key: 'sat_fat', name: 'Saturated fat', unit: 'g', group: 'macro' },
  { key: 'trans_fat', name: 'Trans fat', unit: 'g', group: 'macro' },
  { key: 'carbs', name: 'Carbohydrate', unit: 'g', group: 'macro' },
  { key: 'sugars', name: 'Sugars', unit: 'g', group: 'macro' },
  { key: 'added_sugars', name: 'Added sugars', unit: 'g', group: 'macro' },
  { key: 'fibre', name: 'Fibre', unit: 'g', group: 'macro' },
  { key: 'sodium', name: 'Sodium', unit: 'mg', group: 'macro' },
  { key: 'vit_a', name: 'Vitamin A', unit: 'ug', group: 'vitamin' },
  { key: 'thiamin', name: 'Thiamin (B1)', unit: 'mg', group: 'vitamin' },
  { key: 'riboflavin', name: 'Riboflavin (B2)', unit: 'mg', group: 'vitamin' },
  { key: 'niacin', name: 'Niacin (B3)', unit: 'mg', group: 'vitamin' },
  { key: 'pantothenic', name: 'Pantothenic acid (B5)', unit: 'mg', group: 'vitamin' },
  { key: 'vit_b6', name: 'Vitamin B6', unit: 'mg', group: 'vitamin' },
  { key: 'biotin', name: 'Biotin (B7)', unit: 'ug', group: 'vitamin' },
  { key: 'folate', name: 'Folate (B9)', unit: 'ug', group: 'vitamin' },
  { key: 'vit_b12', name: 'Vitamin B12', unit: 'ug', group: 'vitamin' },
  { key: 'vit_c', name: 'Vitamin C', unit: 'mg', group: 'vitamin' },
  { key: 'vit_d', name: 'Vitamin D', unit: 'ug', group: 'vitamin' },
  { key: 'vit_e', name: 'Vitamin E', unit: 'mg', group: 'vitamin' },
  { key: 'vit_k', name: 'Vitamin K', unit: 'ug', group: 'vitamin' },
  { key: 'calcium', name: 'Calcium', unit: 'mg', group: 'mineral' },
  { key: 'iron', name: 'Iron', unit: 'mg', group: 'mineral' },
  { key: 'magnesium', name: 'Magnesium', unit: 'mg', group: 'mineral' },
  { key: 'phosphorus', name: 'Phosphorus', unit: 'mg', group: 'mineral' },
  { key: 'potassium', name: 'Potassium', unit: 'mg', group: 'mineral' },
  { key: 'zinc', name: 'Zinc', unit: 'mg', group: 'mineral' },
  { key: 'iodine', name: 'Iodine', unit: 'ug', group: 'mineral' },
  { key: 'selenium', name: 'Selenium', unit: 'ug', group: 'mineral' },
  { key: 'copper', name: 'Copper', unit: 'mg', group: 'mineral' },
  { key: 'manganese', name: 'Manganese', unit: 'mg', group: 'mineral' },
  { key: 'chromium', name: 'Chromium', unit: 'ug', group: 'mineral' },
  { key: 'molybdenum', name: 'Molybdenum', unit: 'ug', group: 'mineral' },
  { key: 'ala', name: 'Omega-3 ALA', unit: 'g', group: 'fatty_acid' },
  { key: 'lc_omega3', name: 'Omega-3 EPA+DHA+DPA', unit: 'mg', group: 'fatty_acid' },
  { key: 'cholesterol', name: 'Cholesterol', unit: 'mg', group: 'other' },
  { key: 'caffeine', name: 'Caffeine', unit: 'mg', group: 'other' },
] as const satisfies readonly NutrientDef[];

export type NutrientKey = (typeof NUTRIENTS)[number]['key'];

export const NUTRIENT_BY_KEY = Object.fromEntries(NUTRIENTS.map((n) => [n.key, n])) as Record<NutrientKey, NutrientDef>;

export const MICRO_KEYS: NutrientKey[] = NUTRIENTS.filter((n) => n.group === 'vitamin' || n.group === 'mineral' || n.group === 'fatty_acid').map((n) => n.key);

export function isNutrientKey(k: string): k is NutrientKey {
  return k in NUTRIENT_BY_KEY;
}
```

`scripts/import/maps.ts`:
```ts
import type { NutrientKey } from '@/lib/nutrients';

type FieldMap = Record<string, { key: NutrientKey; factor?: number }>;

export function normalizeHeader(h: unknown): string {
  return String(h ?? '').replace(/\s+/g, ' ').trim();
}

export function toNum(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const SHARED: FieldMap = {
  'Protein (g)': { key: 'protein' },
  'Available carbohydrate, with sugar alcohols (g)': { key: 'carbs' },
  'Total sugars (g)': { key: 'sugars' },
  'Added sugars (g)': { key: 'added_sugars' },
  'Sodium (Na) (mg)': { key: 'sodium' },
  'Cholesterol (mg)': { key: 'cholesterol' },
  'Caffeine (mg)': { key: 'caffeine' },
  'Vitamin A retinol equivalents (ug)': { key: 'vit_a' },
  'Thiamin (B1) (mg)': { key: 'thiamin' },
  'Riboflavin (B2) (mg)': { key: 'riboflavin' },
  'Niacin derived equivalents (mg)': { key: 'niacin' },
  'Pyridoxine (B6) (mg)': { key: 'vit_b6' },
  'Cobalamin (B12) (ug)': { key: 'vit_b12' },
  'Dietary folate equivalents (ug)': { key: 'folate' },
  'Vitamin C (mg)': { key: 'vit_c' },
  'Vitamin D3 equivalents (ug)': { key: 'vit_d' },
  'Vitamin E (mg)': { key: 'vit_e' },
  'Calcium (Ca) (mg)': { key: 'calcium' },
  'Iron (Fe) (mg)': { key: 'iron' },
  'Magnesium (Mg) (mg)': { key: 'magnesium' },
  'Phosphorus (P) (mg)': { key: 'phosphorus' },
  'Potassium (K) (mg)': { key: 'potassium' },
  'Zinc (Zn) (mg)': { key: 'zinc' },
  'Iodine (I) (ug)': { key: 'iodine' },
  'Selenium (Se) (ug)': { key: 'selenium' },
};

export const AFCD_MAP: FieldMap = {
  ...SHARED,
  'Energy with dietary fibre, equated (kJ)': { key: 'energy_kj' },
  'Fat, total (g)': { key: 'fat' },
  'Total saturated fatty acids, equated (g)': { key: 'sat_fat' },
  'Total trans fatty acids, imputed (mg)': { key: 'trans_fat', factor: 0.001 },
  'Total dietary fibre (g)': { key: 'fibre' },
  'Pantothenic acid (B5) (mg)': { key: 'pantothenic' },
  'Biotin (B7) (ug)': { key: 'biotin' },
  'Copper (Cu) (mg)': { key: 'copper' },
  'Manganese (Mn) (mg)': { key: 'manganese' },
  'Chromium (Cr) (ug)': { key: 'chromium' },
  'Molybdenum (Mo) (ug)': { key: 'molybdenum' },
  'C18:3w3 (g)': { key: 'ala' },
  'Total long chain omega 3 fatty acids, equated (mg)': { key: 'lc_omega3' },
};

export const AUSNUT_MAP: FieldMap = {
  ...SHARED,
  'Energy with dietary fibre (kJ)': { key: 'energy_kj' },
  'Total fat (g)': { key: 'fat' },
  'Total saturated fat (g)': { key: 'sat_fat' },
  'Total trans fatty acids (mg)': { key: 'trans_fat', factor: 0.001 },
  'Dietary fibre (g)': { key: 'fibre' },
  'Alpha linolenic acid (g)': { key: 'ala' },
  'Total long chain omega 3 fatty acids (mg)': { key: 'lc_omega3' },
};

export function mapFsanzRow(headers: string[], row: unknown[], map: FieldMap, firstDataCol: number) {
  const mapped: Partial<Record<NutrientKey, number>> = {};
  const raw: Record<string, number> = {};
  for (let i = firstDataCol; i < headers.length; i++) {
    const v = toNum(row[i]);
    if (v === null) continue;
    const h = headers[i];
    const m = map[h];
    if (m) mapped[m.key] = v * (m.factor ?? 1);
    else if (!h.endsWith('(%T)') && !h.endsWith('(mg/gN)')) raw[h] = v;
  }
  return { mapped, raw };
}

const USDA_DIRECT: Record<number, NutrientKey> = {
  1003: 'protein', 1004: 'fat', 1258: 'sat_fat', 1257: 'trans_fat', 2000: 'sugars', 1235: 'added_sugars',
  1079: 'fibre', 1093: 'sodium', 1253: 'cholesterol', 1057: 'caffeine', 1106: 'vit_a', 1165: 'thiamin',
  1166: 'riboflavin', 1167: 'niacin', 1170: 'pantothenic', 1175: 'vit_b6', 1176: 'biotin', 1178: 'vit_b12',
  1190: 'folate', 1162: 'vit_c', 1114: 'vit_d', 1109: 'vit_e', 1185: 'vit_k', 1087: 'calcium', 1089: 'iron',
  1090: 'magnesium', 1091: 'phosphorus', 1092: 'potassium', 1095: 'zinc', 1100: 'iodine', 1103: 'selenium',
  1098: 'copper', 1101: 'manganese', 1096: 'chromium', 1102: 'molybdenum',
};

export function mapUsdaNutrients(raw: Map<number, number>): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  for (const [id, key] of Object.entries(USDA_DIRECT)) {
    const v = raw.get(Number(id));
    if (v !== undefined) out[key] = v;
  }
  const kj = raw.get(1062) ?? (raw.has(1008) ? raw.get(1008)! * 4.184 : undefined);
  if (kj !== undefined) out.energy_kj = kj;
  // USDA carbohydrate is "by difference" and includes fibre; AU uses available carbohydrate.
  const carbDiff = raw.get(1005);
  if (carbDiff !== undefined) out.carbs = Math.max(0, carbDiff - (raw.get(1079) ?? 0));
  const ala = raw.get(1404) ?? raw.get(1270);
  if (ala !== undefined) out.ala = ala;
  const lc = [1278, 1272, 1280].map((id) => raw.get(id)).filter((v): v is number => v !== undefined);
  if (lc.length) out.lc_omega3 = lc.reduce((a, b) => a + b, 0) * 1000;
  return out;
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run scripts/import/maps.test.ts` - Expected: all PASS.

- [ ] **Step 5: Checkpoint** - ask the user whether to commit "feat: canonical nutrient registry and source maps".

---

### Task 3: Profile, NRV targets and priority ordering

**Files:**
- Create: `src/lib/profile.ts`, `src/lib/nrv.ts`, `src/lib/priority.ts`
- Test: `src/lib/profile.test.ts`, `src/lib/nrv.test.ts`, `src/lib/priority.test.ts`

**Interfaces:**
- Consumes: `NutrientKey`, `MICRO_KEYS` (Task 2)
- Produces:
  - `type Profile = { age: number; sex: 'male' | 'female'; lifeStage: 'none' | 'pregnant' | 'breastfeeding'; diet: 'omnivore' | 'vegetarian' | 'vegan' }`, `DEFAULT_PROFILE`, `parseProfile(raw: unknown): Profile`, `isDefaultProfile(p: Profile): boolean`
  - `type Target = { amount: number; kind: 'rdi' | 'ai' | 'limit'; ul?: number }`, `type Targets = Partial<Record<NutrientKey, Target>>`, `targetsFor(p: Profile): Targets`
  - `orderMicros(p: Profile): NutrientKey[]`, `priorityWeights(p: Profile): Record<NutrientKey, number>`

NRV values are the NHMRC/MoH Nutrient Reference Values for Australia and New Zealand (2006, sodium SDT updated 2017).
Verification step below checks a sample against eatforhealth.gov.au before marking the task done.
Limit references (energy, fat, sat fat, carbs, sugars, sodium) are the FSANZ %DI reference values used on Australian labels.

- [ ] **Step 1: Write the failing tests**

`src/lib/profile.test.ts`:
```ts
import { expect, test } from 'vitest';
import { DEFAULT_PROFILE, parseProfile } from './profile';

test('garbage falls back to default', () => {
  expect(parseProfile('nope')).toEqual(DEFAULT_PROFILE);
  expect(parseProfile(null)).toEqual(DEFAULT_PROFILE);
});

test('keeps valid fields, fills missing ones', () => {
  expect(parseProfile({ age: 42, sex: 'female' })).toEqual({ ...DEFAULT_PROFILE, age: 42, sex: 'female' });
});

test('clamps age to 14-100 and rounds', () => {
  expect(parseProfile({ age: 5 }).age).toBe(14);
  expect(parseProfile({ age: 230 }).age).toBe(100);
  expect(parseProfile({ age: 30.7 }).age).toBe(31);
  expect(parseProfile({ age: 'x' }).age).toBe(DEFAULT_PROFILE.age);
});

test('males cannot be pregnant or breastfeeding', () => {
  expect(parseProfile({ sex: 'male', lifeStage: 'pregnant' }).lifeStage).toBe('none');
});
```

`src/lib/nrv.test.ts`:
```ts
import { expect, test } from 'vitest';
import { targetsFor } from './nrv';
import { DEFAULT_PROFILE, type Profile } from './profile';

const p = (o: Partial<Profile>): Profile => ({ ...DEFAULT_PROFILE, ...o });

test('iron: women 19-50 need 18 mg, men 8 mg, pregnancy 27 mg', () => {
  expect(targetsFor(p({ sex: 'female', age: 30 })).iron?.amount).toBe(18);
  expect(targetsFor(p({ sex: 'male', age: 30 })).iron?.amount).toBe(8);
  expect(targetsFor(p({ sex: 'female', age: 30, lifeStage: 'pregnant' })).iron?.amount).toBe(27);
  expect(targetsFor(p({ sex: 'female', age: 55 })).iron?.amount).toBe(8);
});

test('age bands: calcium 1300 for teens and women 51+, vit D rises with age', () => {
  expect(targetsFor(p({ age: 16 })).calcium?.amount).toBe(1300);
  expect(targetsFor(p({ sex: 'female', age: 52 })).calcium?.amount).toBe(1300);
  expect(targetsFor(p({ sex: 'male', age: 52 })).calcium?.amount).toBe(1000);
  expect(targetsFor(p({ age: 40 })).vit_d?.amount).toBe(5);
  expect(targetsFor(p({ age: 60 })).vit_d?.amount).toBe(10);
  expect(targetsFor(p({ age: 75 })).vit_d?.amount).toBe(15);
});

test('upper limits and label limits', () => {
  const t = targetsFor(p({ age: 30 }));
  expect(t.vit_a?.ul).toBe(3000);
  expect(t.zinc?.ul).toBe(40);
  expect(targetsFor(p({ age: 16 })).zinc?.ul).toBe(35);
  expect(t.sodium).toEqual({ amount: 2000, kind: 'limit' });
  expect(t.sat_fat).toEqual({ amount: 24, kind: 'limit' });
  expect(t.energy_kj).toEqual({ amount: 8700, kind: 'limit' });
});

test('every micro has a target', async () => {
  const { MICRO_KEYS } = await import('./nutrients');
  const t = targetsFor(DEFAULT_PROFILE);
  for (const k of MICRO_KEYS) expect(t[k]?.amount, k).toBeGreaterThan(0);
});
```

`src/lib/priority.test.ts`:
```ts
import { expect, test } from 'vitest';
import { orderMicros } from './priority';
import { DEFAULT_PROFILE, type Profile } from './profile';
import { MICRO_KEYS } from './nutrients';

const p = (o: Partial<Profile>): Profile => ({ ...DEFAULT_PROFILE, ...o });
const rank = (o: Partial<Profile>, k: string) => orderMicros(p(o)).indexOf(k as never);

test('returns every micro exactly once', () => {
  const order = orderMicros(DEFAULT_PROFILE);
  expect([...order].sort()).toEqual([...MICRO_KEYS].sort());
});

test('iron is first for a 30 year old woman', () => {
  expect(orderMicros(p({ sex: 'female', age: 30 }))[0]).toBe('iron');
});

test('B12 is first for vegans', () => {
  expect(orderMicros(p({ diet: 'vegan' }))[0]).toBe('vit_b12');
});

test('pregnancy puts folate and iodine in the top 3', () => {
  const top = orderMicros(p({ sex: 'female', lifeStage: 'pregnant' })).slice(0, 3);
  expect(top).toEqual(expect.arrayContaining(['folate', 'iodine']));
});

test('trace minerals sit at the bottom for a default adult', () => {
  expect(rank({}, 'molybdenum')).toBeGreaterThan(rank({}, 'calcium'));
  expect(rank({}, 'chromium')).toBeGreaterThan(MICRO_KEYS.length - 5);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/profile.test.ts src/lib/nrv.test.ts src/lib/priority.test.ts` - Expected: FAIL, modules missing.

- [ ] **Step 3: Implement**

`src/lib/profile.ts`:
```ts
export type Sex = 'male' | 'female';
export type LifeStage = 'none' | 'pregnant' | 'breastfeeding';
export type Diet = 'omnivore' | 'vegetarian' | 'vegan';

export interface Profile {
  age: number;
  sex: Sex;
  lifeStage: LifeStage;
  diet: Diet;
}

export const DEFAULT_PROFILE: Profile = { age: 30, sex: 'male', lifeStage: 'none', diet: 'omnivore' };

const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(v as T) ? (v as T) : fallback;

export function parseProfile(raw: unknown): Profile {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const age = typeof o.age === 'number' && Number.isFinite(o.age) ? Math.min(100, Math.max(14, Math.round(o.age))) : DEFAULT_PROFILE.age;
  const sex = pick(o.sex, ['male', 'female'] as const, DEFAULT_PROFILE.sex);
  const lifeStage = sex === 'male' ? 'none' : pick(o.lifeStage, ['none', 'pregnant', 'breastfeeding'] as const, 'none');
  const diet = pick(o.diet, ['omnivore', 'vegetarian', 'vegan'] as const, DEFAULT_PROFILE.diet);
  return { age, sex, lifeStage, diet };
}

export function isDefaultProfile(p: Profile): boolean {
  return JSON.stringify(p) === JSON.stringify(DEFAULT_PROFILE);
}
```

`src/lib/nrv.ts`:
```ts
import type { NutrientKey } from './nutrients';
import type { Profile } from './profile';

export interface Target {
  amount: number;
  kind: 'rdi' | 'ai' | 'limit';
  ul?: number;
}
export type Targets = Partial<Record<NutrientKey, Target>>;

type Bands = [number, number, number, number, number]; // 14-18, 19-30, 31-50, 51-70, 71+
interface Row {
  kind: 'rdi' | 'ai';
  m: Bands | number;
  f: Bands | number;
  preg: number;
  lact: number;
  ul?: [teen: number, adult: number];
}

const NRV: Partial<Record<NutrientKey, Row>> = {
  protein: { kind: 'rdi', m: [65, 64, 64, 64, 81], f: [45, 46, 46, 46, 57], preg: 60, lact: 67 },
  fibre: { kind: 'ai', m: [28, 30, 30, 30, 30], f: [22, 25, 25, 25, 25], preg: 28, lact: 30 },
  vit_a: { kind: 'rdi', m: 900, f: 700, preg: 800, lact: 1100, ul: [2800, 3000] },
  thiamin: { kind: 'rdi', m: 1.2, f: 1.1, preg: 1.4, lact: 1.4 },
  riboflavin: { kind: 'rdi', m: [1.3, 1.3, 1.3, 1.3, 1.6], f: [1.1, 1.1, 1.1, 1.1, 1.3], preg: 1.4, lact: 1.6 },
  niacin: { kind: 'rdi', m: 16, f: 14, preg: 18, lact: 17 },
  pantothenic: { kind: 'ai', m: 6, f: 4, preg: 5, lact: 6 },
  vit_b6: { kind: 'rdi', m: [1.3, 1.3, 1.3, 1.7, 1.7], f: [1.2, 1.3, 1.3, 1.5, 1.5], preg: 1.9, lact: 2.0, ul: [40, 50] },
  biotin: { kind: 'ai', m: 30, f: 25, preg: 30, lact: 35 },
  folate: { kind: 'rdi', m: 400, f: 400, preg: 600, lact: 500 },
  vit_b12: { kind: 'rdi', m: 2.4, f: 2.4, preg: 2.6, lact: 2.8 },
  vit_c: { kind: 'rdi', m: [40, 45, 45, 45, 45], f: [40, 45, 45, 45, 45], preg: 60, lact: 85 },
  vit_d: { kind: 'ai', m: [5, 5, 5, 10, 15], f: [5, 5, 5, 10, 15], preg: 5, lact: 5, ul: [80, 80] },
  vit_e: { kind: 'ai', m: 10, f: [8, 7, 7, 7, 7], preg: 7, lact: 11, ul: [250, 300] },
  vit_k: { kind: 'ai', m: [55, 70, 70, 70, 70], f: [55, 60, 60, 60, 60], preg: 60, lact: 60 },
  calcium: { kind: 'rdi', m: [1300, 1000, 1000, 1000, 1300], f: [1300, 1000, 1000, 1300, 1300], preg: 1000, lact: 1000, ul: [2500, 2500] },
  iron: { kind: 'rdi', m: [11, 8, 8, 8, 8], f: [15, 18, 18, 8, 8], preg: 27, lact: 9, ul: [45, 45] },
  magnesium: { kind: 'rdi', m: [410, 400, 420, 420, 420], f: [360, 310, 320, 320, 320], preg: 350, lact: 310 },
  phosphorus: { kind: 'rdi', m: [1250, 1000, 1000, 1000, 1000], f: [1250, 1000, 1000, 1000, 1000], preg: 1000, lact: 1000, ul: [4000, 4000] },
  potassium: { kind: 'ai', m: [3600, 3800, 3800, 3800, 3800], f: [2600, 2800, 2800, 2800, 2800], preg: 2800, lact: 3200 },
  zinc: { kind: 'rdi', m: [13, 14, 14, 14, 14], f: [7, 8, 8, 8, 8], preg: 11, lact: 12, ul: [35, 40] },
  iodine: { kind: 'rdi', m: 150, f: 150, preg: 220, lact: 270, ul: [900, 1100] },
  selenium: { kind: 'rdi', m: 70, f: 60, preg: 65, lact: 75, ul: [400, 400] },
  copper: { kind: 'ai', m: [1.5, 1.7, 1.7, 1.7, 1.7], f: [1.1, 1.2, 1.2, 1.2, 1.2], preg: 1.3, lact: 1.5, ul: [8, 10] },
  manganese: { kind: 'ai', m: [3.5, 5.5, 5.5, 5.5, 5.5], f: [3, 5, 5, 5, 5], preg: 5, lact: 5 },
  chromium: { kind: 'ai', m: 35, f: [24, 25, 25, 25, 25], preg: 30, lact: 45 },
  molybdenum: { kind: 'rdi', m: [43, 45, 45, 45, 45], f: [43, 45, 45, 45, 45], preg: 50, lact: 50, ul: [1700, 2000] },
  ala: { kind: 'ai', m: [1.2, 1.3, 1.3, 1.3, 1.3], f: [0.8, 0.8, 0.8, 0.8, 0.8], preg: 1.0, lact: 1.2 },
  lc_omega3: { kind: 'ai', m: [125, 160, 160, 160, 160], f: [85, 90, 90, 90, 90], preg: 115, lact: 145 },
};

const LIMITS: Partial<Record<NutrientKey, number>> = {
  energy_kj: 8700, fat: 70, sat_fat: 24, carbs: 310, sugars: 90, sodium: 2000,
};

function band(age: number): number {
  if (age <= 18) return 0;
  if (age <= 30) return 1;
  if (age <= 50) return 2;
  if (age <= 70) return 3;
  return 4;
}

export function targetsFor(p: Profile): Targets {
  const b = band(p.age);
  const out: Targets = {};
  for (const [key, row] of Object.entries(NRV) as [NutrientKey, Row][]) {
    const bySex = p.sex === 'male' ? row.m : row.f;
    let amount = typeof bySex === 'number' ? bySex : bySex[b];
    if (p.lifeStage === 'pregnant') amount = row.preg;
    if (p.lifeStage === 'breastfeeding') amount = row.lact;
    const t: Target = { amount, kind: row.kind };
    if (row.ul) t.ul = b === 0 ? row.ul[0] : row.ul[1];
    out[key] = t;
  }
  for (const [key, amount] of Object.entries(LIMITS) as [NutrientKey, number][]) out[key] = { amount, kind: 'limit' };
  return out;
}
```

`src/lib/priority.ts`:
```ts
import { MICRO_KEYS, type NutrientKey } from './nutrients';
import type { Profile } from './profile';

// Base weights follow Australian Health Survey 2011-12 inadequate-intake prevalence for adults.
const BASE: Record<string, number> = {
  calcium: 90, vit_d: 85, magnesium: 75, zinc: 60, vit_b6: 55, iron: 55, iodine: 55, folate: 50,
  lc_omega3: 50, potassium: 50, vit_a: 45, vit_b12: 40, vit_e: 35, selenium: 35, riboflavin: 30,
  vit_c: 30, thiamin: 25, niacin: 20, vit_k: 20, ala: 20, phosphorus: 15, pantothenic: 10, biotin: 10,
  copper: 10, manganese: 8, chromium: 5, molybdenum: 5,
};

export function priorityWeights(p: Profile): Record<NutrientKey, number> {
  const w = { ...BASE } as Record<string, number>;
  const set = (k: string, v: number) => (w[k] = Math.max(w[k], v));
  const add = (k: string, v: number) => (w[k] = Math.min(100, w[k] + v));

  if (p.sex === 'female' && p.age <= 50) { set('iron', 96); set('folate', 70); }
  if (p.sex === 'female' && p.age > 50) { set('calcium', 99); set('vit_d', 95); }
  if (p.sex === 'male') { set('zinc', 75); set('magnesium', 80); }
  if (p.age <= 18) set('calcium', 99);
  if (p.age > 50) { set('vit_b12', 60); set('vit_b6', 65); add('vit_d', 10); }
  if (p.lifeStage === 'pregnant') { set('folate', 100); set('iodine', 99); set('iron', 98); set('vit_b12', 70); set('lc_omega3', 70); }
  if (p.lifeStage === 'breastfeeding') { set('iodine', 99); set('vit_b12', 70); set('lc_omega3', 70); set('vit_a', 60); }
  if (p.diet === 'vegetarian') { set('vit_b12', 90); add('iron', 15); add('zinc', 15); add('lc_omega3', 15); }
  if (p.diet === 'vegan') { set('vit_b12', 100); add('calcium', 10); add('iodine', 15); add('vit_d', 10); add('iron', 20); add('zinc', 20); add('lc_omega3', 20); }
  return w as Record<NutrientKey, number>;
}

export function orderMicros(p: Profile): NutrientKey[] {
  const w = priorityWeights(p);
  return [...MICRO_KEYS].sort((a, b) => w[b] - w[a] || MICRO_KEYS.indexOf(a) - MICRO_KEYS.indexOf(b));
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/profile.test.ts src/lib/nrv.test.ts src/lib/priority.test.ts` - Expected: all PASS.

- [ ] **Step 5: Verify NRVs against the source**

WebFetch `https://www.eatforhealth.gov.au/nutrient-reference-values/nutrients/iron`, `.../zinc`, `.../calcium`, `.../vitamin-d` and `.../iodine`; confirm the adult, 14-18, pregnancy and lactation values and ULs match `NRV`. Fix any mismatch and re-run the tests.

- [ ] **Step 6: Checkpoint** - ask the user whether to commit "feat: profile, NRV targets and priority ordering".

---

### Task 4: Serving maths, density score, warnings, compare, formatting

**Files:**
- Create: `src/lib/serving.ts`, `src/lib/score.ts`, `src/lib/warnings.ts`, `src/lib/compare.ts`, `src/lib/format.ts`
- Test: `src/lib/serving.test.ts`, `src/lib/score.test.ts`, `src/lib/warnings.test.ts`, `src/lib/compare.test.ts`, `src/lib/format.test.ts`

**Interfaces:**
- Consumes: `NutrientKey`, `Targets`, `targetsFor`, `NutrientValue`
- Produces:
  - `parseGrams(input: string): number | null`, `scale(per100: number, grams: number): number`, `kcal(kj: number): number`, `MIN_KJ_FOR_DENSITY = 40`, `per100kcal(per100: number, kjPer100: number | undefined): number | null`, `amountsFor(nutrients: NutrientValue[], grams: number): Partial<Record<NutrientKey, number>>`
  - `nrf93(per100: Partial<Record<NutrientKey, number>>): number | null`, `gradeCutoffs(scores: number[]): number[]`, `gradeFor(score: number | null, cutoffs: number[]): 'A' | 'B' | 'C' | 'D' | 'E' | null`
  - `type Warning = { key: NutrientKey; level: 'high' | 'over_ul' }`, `warningsFor(amounts, targets): Warning[]`
  - `bestIndex(values: (number | null)[], better: 'higher' | 'lower'): number | null`, `LOWER_IS_BETTER: Set<NutrientKey>`
  - `formatAmount(v: number): string`, `formatPct(fraction: number): string`

- [ ] **Step 1: Write the failing tests**

`src/lib/serving.test.ts`:
```ts
import { expect, test } from 'vitest';
import { amountsFor, kcal, parseGrams, per100kcal, scale } from './serving';

test.each([
  ['150', 150], [' 12.5 ', 12.5], ['', null], ['0', null], ['-3', null], ['abc', null], ['1e9', null], ['5000', 5000], ['5001', null],
])('parseGrams(%j)', (s, want) => {
  expect(parseGrams(s)).toBe(want);
});

test('scale and kcal', () => {
  expect(scale(10, 38)).toBeCloseTo(3.8);
  expect(kcal(418.4)).toBeCloseTo(100);
});

test('per100kcal guards near-zero energy', () => {
  expect(per100kcal(3, 418.4)).toBeCloseTo(3);
  expect(per100kcal(3, 39)).toBeNull();
  expect(per100kcal(3, undefined)).toBeNull();
});

test('amountsFor ignores raw keys and scales', () => {
  const out = amountsFor([
    { key: 'iron', per100: 2, quality: 'measured' },
    { key: 'raw:Lutein (ug)', per100: 5, quality: 'measured' },
  ], 50);
  expect(out).toEqual({ iron: 1 });
});
```

`src/lib/score.test.ts`:
```ts
import { expect, test } from 'vitest';
import { gradeCutoffs, gradeFor, nrf93 } from './score';

test('null for near-zero energy', () => {
  expect(nrf93({ energy_kj: 10, sodium: 5 })).toBeNull();
  expect(nrf93({ sodium: 5 })).toBeNull();
});

test('nutrient-dense food beats salty sugary food', () => {
  const spinach = nrf93({ energy_kj: 82, protein: 2.5, fibre: 2.6, vit_a: 400, vit_c: 25, vit_e: 2, calcium: 90, iron: 3.2, magnesium: 70, potassium: 500, sodium: 60 });
  const lolly = nrf93({ energy_kj: 1600, sugars: 70, added_sugars: 70, sodium: 200, sat_fat: 5 });
  expect(spinach!).toBeGreaterThan(100);
  expect(lolly!).toBeLessThan(0);
});

test('positive contributions are capped at 100% each', () => {
  const huge = nrf93({ energy_kj: 418.4, vit_c: 10000 })!;
  expect(huge).toBeCloseTo(100, 0);
});

test('grades split into quintiles; null score has no grade', () => {
  const cutoffs = gradeCutoffs([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(gradeFor(10, cutoffs)).toBe('A');
  expect(gradeFor(1, cutoffs)).toBe('E');
  expect(gradeFor(5.5, cutoffs)).toBe('C');
  expect(gradeFor(null, cutoffs)).toBeNull();
});
```

`src/lib/warnings.test.ts`:
```ts
import { expect, test } from 'vitest';
import { warningsFor } from './warnings';
import { targetsFor } from './nrv';
import { DEFAULT_PROFILE } from './profile';

const t = targetsFor(DEFAULT_PROFILE);

test('high when a serve exceeds a third of the daily limit', () => {
  expect(warningsFor({ sodium: 700 }, t)).toEqual([{ key: 'sodium', level: 'high' }]);
  expect(warningsFor({ sodium: 600 }, t)).toEqual([]);
});

test('over_ul when above the upper limit', () => {
  expect(warningsFor({ vit_a: 3500 }, t)).toEqual([{ key: 'vit_a', level: 'over_ul' }]);
});

test('energy and protein never warn', () => {
  expect(warningsFor({ energy_kj: 8000, protein: 200 }, t)).toEqual([]);
});
```

`src/lib/compare.test.ts`:
```ts
import { expect, test } from 'vitest';
import { bestIndex } from './compare';

test('ignores missing values', () => {
  expect(bestIndex([null, 3, 5], 'higher')).toBe(2);
  expect(bestIndex([null, 3, 5], 'lower')).toBe(1);
});

test('no winner with fewer than two values or a tie at the top', () => {
  expect(bestIndex([null, 3, null], 'higher')).toBeNull();
  expect(bestIndex([4, 4, 1], 'higher')).toBeNull();
});
```

`src/lib/format.test.ts`:
```ts
import { expect, test } from 'vitest';
import { formatAmount, formatPct } from './format';

test.each([[0, '0'], [0.0234, '0.023'], [0.5, '0.5'], [3.456, '3.5'], [12.6, '13'], [1234, '1,234']])('formatAmount(%s)', (v, s) => {
  expect(formatAmount(v)).toBe(s);
});

test('formatPct', () => {
  expect(formatPct(0.004)).toBe('<1%');
  expect(formatPct(0.456)).toBe('46%');
  expect(formatPct(2.5)).toBe('250%');
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib` - Expected: FAIL for the five new files.

- [ ] **Step 3: Implement**

`src/lib/serving.ts`:
```ts
import { isNutrientKey, type NutrientKey } from './nutrients';
import type { NutrientValue } from './types';

export const MIN_KJ_FOR_DENSITY = 40;

export function parseGrams(input: string): number | null {
  const s = input.trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 5000 ? n : null;
}

export const scale = (per100: number, grams: number) => (per100 * grams) / 100;
export const kcal = (kj: number) => kj / 4.184;

export function per100kcal(per100: number, kjPer100: number | undefined): number | null {
  if (kjPer100 === undefined || kjPer100 < MIN_KJ_FOR_DENSITY) return null;
  return (per100 / kcal(kjPer100)) * 100;
}

export function amountsFor(nutrients: NutrientValue[], grams: number): Partial<Record<NutrientKey, number>> {
  const out: Partial<Record<NutrientKey, number>> = {};
  for (const n of nutrients) if (isNutrientKey(n.key)) out[n.key] = scale(n.per100, grams);
  return out;
}
```

`src/lib/score.ts`:
```ts
import type { NutrientKey } from './nutrients';
import { targetsFor } from './nrv';
import { DEFAULT_PROFILE } from './profile';
import { kcal, MIN_KJ_FOR_DENSITY } from './serving';

const POSITIVE: NutrientKey[] = ['protein', 'fibre', 'vit_a', 'vit_c', 'vit_e', 'calcium', 'iron', 'magnesium', 'potassium'];

// Reference adult = mean of male and female 31-50 targets, so grades do not depend on the viewer.
const REF = (() => {
  const m = targetsFor({ ...DEFAULT_PROFILE, age: 40, sex: 'male' });
  const f = targetsFor({ ...DEFAULT_PROFILE, age: 40, sex: 'female' });
  return Object.fromEntries(POSITIVE.map((k) => [k, (m[k]!.amount + f[k]!.amount) / 2])) as Record<NutrientKey, number>;
})();

export function nrf93(per100: Partial<Record<NutrientKey, number>>): number | null {
  const kj = per100.energy_kj;
  if (kj === undefined || kj < MIN_KJ_FOR_DENSITY) return null;
  const f = 100 / kcal(kj);
  let score = 0;
  for (const k of POSITIVE) score += Math.min(100, (((per100[k] ?? 0) * f) / REF[k]) * 100);
  const sugar = per100.added_sugars !== undefined ? per100.added_sugars / 50 : (per100.sugars ?? 0) / 90;
  score -= ((per100.sat_fat ?? 0) * f / 24) * 100;
  score -= sugar * f * 100;
  score -= ((per100.sodium ?? 0) * f / 2000) * 100;
  return score;
}

export function gradeCutoffs(scores: number[]): number[] {
  const s = [...scores].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => s[Math.floor(q * (s.length - 1))]);
}

export function gradeFor(score: number | null, cutoffs: number[]): 'A' | 'B' | 'C' | 'D' | 'E' | null {
  if (score === null) return null;
  const above = cutoffs.filter((c) => score > c).length;
  return (['E', 'D', 'C', 'B', 'A'] as const)[above];
}
```

`src/lib/warnings.ts`:
```ts
import type { NutrientKey } from './nutrients';
import type { Targets } from './nrv';

export interface Warning {
  key: NutrientKey;
  level: 'high' | 'over_ul';
}

const HIGH_IN: NutrientKey[] = ['sodium', 'sat_fat', 'sugars'];

export function warningsFor(amounts: Partial<Record<NutrientKey, number>>, targets: Targets): Warning[] {
  const out: Warning[] = [];
  for (const k of HIGH_IN) {
    const v = amounts[k];
    const t = targets[k];
    if (v !== undefined && t && v > t.amount / 3) out.push({ key: k, level: 'high' });
  }
  for (const [k, t] of Object.entries(targets) as [NutrientKey, NonNullable<Targets[NutrientKey]>][]) {
    const v = amounts[k];
    if (t.ul !== undefined && v !== undefined && v > t.ul) out.push({ key: k, level: 'over_ul' });
  }
  return out;
}
```

`src/lib/compare.ts`:
```ts
import type { NutrientKey } from './nutrients';

export const LOWER_IS_BETTER = new Set<NutrientKey>(['energy_kj', 'sat_fat', 'trans_fat', 'sugars', 'added_sugars', 'sodium', 'cholesterol']);

export function bestIndex(values: (number | null)[], better: 'higher' | 'lower'): number | null {
  const present = values.map((v, i) => [v, i] as const).filter((x): x is readonly [number, number] => x[0] !== null);
  if (present.length < 2) return null;
  present.sort((a, b) => (better === 'higher' ? b[0] - a[0] : a[0] - b[0]));
  return present[0][0] === present[1][0] ? null : present[0][1];
}
```

`src/lib/format.ts`:
```ts
export function formatAmount(v: number): string {
  if (v === 0) return '0';
  if (v < 1) return String(Number(v.toPrecision(2)));
  if (v < 10) return v.toFixed(1).replace(/\.0$/, '');
  return Math.round(v).toLocaleString('en-AU');
}

export function formatPct(fraction: number): string {
  const pct = fraction * 100;
  return pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npm test` - Expected: all PASS.

- [ ] **Step 5: Checkpoint** - ask the user whether to commit "feat: serving maths, NRF9.3 score, warnings, compare helpers".

---

### Task 5: Data download, schema and FSANZ importer

**Files:**
- Create: `scripts/fetch-data.ts`, `scripts/import/xlsx.ts`, `scripts/import/schema.ts`, `scripts/import/fsanz.ts`, `scripts/import.ts`
- Test: `tests/data/fsanz.test.ts`

**Interfaces:**
- Consumes: `AFCD_MAP`, `AUSNUT_MAP`, `mapFsanzRow`, `normalizeHeader`, `toNum` (Task 2)
- Produces:
  - DB tables (see schema), food ids `fsanz-<PublicFoodKey>`, `source` `afcd` | `ausnut`, `region` `au`
  - `readSheet(file: string, sheetIncludes: string): unknown[][]`, `headerRow(rows: unknown[][], firstCell: string): number`
  - `createSchema(db: Database): void`, `importFsanz(db: Database, rawDir: string): number`
  - `insertFood`, `insertNutrient`, `insertPortion` prepared-statement helpers exported from `schema.ts` via `statements(db)`

- [ ] **Step 1: Fetch script**

`scripts/fetch-data.ts`:
```ts
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RAW = path.join(process.cwd(), 'data', 'raw');
const F = 'https://www.foodstandards.gov.au/sites/default/files';

const FILES: [string, string][] = [
  ['afcd/Food_Details.xlsx', `${F}/2025-12/AFCD%20Release%203%20-%20Food%20Details.xlsx`],
  ['afcd/Nutrient_profiles.xlsx', `${F}/2025-12/AFCD%20Release%203%20-%20Nutrient%20profiles.xlsx`],
  ['ausnut/details.xlsx', `${F}/2026-03/AUSNUT-2023-Food-details-4.xlsx`],
  ['ausnut/profiles.xlsx', `${F}/2025-09/AUSNUT%202023%20-%20Food%20nutrient%20profiles.xlsx?v=20250903`],
  ['ausnut/measures.xlsx', `${F}/2025-08/AUSNUT%202023%20-%20Food%20measures.xlsx?v=20250829`],
  ['usda/sr.zip', 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip'],
];

async function main() {
  for (const [rel, url] of FILES) {
    const dest = path.join(RAW, rel);
    if (existsSync(dest)) continue;
    mkdirSync(path.dirname(dest), { recursive: true });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    console.log('downloaded', rel);
  }
  execFileSync('unzip', ['-o', '-q', '-j', path.join(RAW, 'usda/sr.zip'), '*.csv', '-d', path.join(RAW, 'usda')]);
  console.log('done');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
```

Run: `npm run fetch-data` - Expected: 6 "downloaded" lines then "done"; `ls data/raw/usda` shows `food.csv`, `food_nutrient.csv`, `food_portion.csv`, `food_category.csv`, `measure_unit.csv`.

- [ ] **Step 2: Helpers and schema**

`scripts/import/xlsx.ts`:
```ts
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';

export function readSheet(file: string, sheetIncludes: string): unknown[][] {
  const wb = XLSX.read(readFileSync(file));
  const name = wb.SheetNames.find((n) => n.includes(sheetIncludes));
  if (!name) throw new Error(`No sheet containing "${sheetIncludes}" in ${file}`);
  return XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, blankrows: false, defval: null });
}

export function headerRow(rows: unknown[][], firstCell: string): number {
  const i = rows.findIndex((r) => String(r[0] ?? '').trim().toLowerCase() === firstCell.toLowerCase());
  if (i < 0) throw new Error(`Header "${firstCell}" not found`);
  return i;
}
```

`scripts/import/schema.ts`:
```ts
import type Database from 'better-sqlite3';
import type { Quality } from '@/lib/types';

export function createSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE chains (slug TEXT PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL, aliases TEXT NOT NULL);
    CREATE TABLE foods (
      id TEXT PRIMARY KEY, source TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL,
      category TEXT, chain TEXT REFERENCES chains(slug), region TEXT NOT NULL,
      estimate_ref TEXT, source_url TEXT, nrf REAL, grade TEXT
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
    CREATE VIRTUAL TABLE foods_fts USING fts5(
      food_id UNINDEXED, name, category, terms, tokenize = 'porter unicode61 remove_diacritics 2', prefix = '2 3'
    );
  `);
}

export interface FoodRow {
  id: string;
  source: 'afcd' | 'ausnut' | 'usda' | 'chain';
  name: string;
  kind: 'ingredient' | 'dish' | 'fast_food';
  category: string | null;
  chain: string | null;
  region: 'au' | 'us';
  estimate_ref: string | null;
  source_url: string | null;
}

export function statements(db: Database.Database) {
  const food = db.prepare(`INSERT INTO foods (id, source, name, kind, category, chain, region, estimate_ref, source_url)
    VALUES (@id, @source, @name, @kind, @category, @chain, @region, @estimate_ref, @source_url)`);
  const nutrient = db.prepare('INSERT INTO food_nutrients (food_id, key, per_100g, quality) VALUES (?, ?, ?, ?)');
  const portion = db.prepare('INSERT INTO portions (food_id, label, grams, is_default, sort) VALUES (?, ?, ?, ?, ?)');
  return {
    insertFood: (f: FoodRow) => food.run(f),
    insertNutrient: (foodId: string, key: string, per100: number, quality: Quality) => nutrient.run(foodId, key, per100, quality),
    insertPortion: (foodId: string, label: string, grams: number, isDefault: boolean, sort: number) =>
      portion.run(foodId, label, grams, isDefault ? 1 : 0, sort),
  };
}
```

- [ ] **Step 3: FSANZ importer**

AFCD and AUSNUT share the Public Food Key.
AFCD values win (more nutrients); AUSNUT fills gaps and contributes its 2,540 foods not in AFCD, plus all serve measures.

`scripts/import/fsanz.ts`:
```ts
import type Database from 'better-sqlite3';
import path from 'node:path';
import type { NutrientKey } from '@/lib/nutrients';
import { AFCD_MAP, AUSNUT_MAP, mapFsanzRow, normalizeHeader, toNum } from './maps';
import { statements } from './schema';
import { headerRow, readSheet } from './xlsx';

interface Entry {
  name: string;
  derivation: string;
  classification: string | null;
  source: 'afcd' | 'ausnut';
  values: Partial<Record<NutrientKey, number>>;
  raw: Record<string, number>;
}

const PREFERRED_MEASURE = ['serve', 'cup', 'piece', 'slice', 'medium', 'regular'];

export function importFsanz(db: Database.Database, rawDir: string): number {
  const dir = (f: string) => path.join(rawDir, f);
  const { insertFood, insertNutrient, insertPortion } = statements(db);

  const ausDetails = readSheet(dir('ausnut/details.xlsx'), 'Food details');
  const ausDetailsStart = headerRow(ausDetails, 'Survey ID') + 2;
  const categoryByCode = new Map<string, string>();
  const classificationByKey = new Map<string, string>();
  for (const r of ausDetails.slice(ausDetailsStart)) {
    if (r[13] != null && r[14] != null) categoryByCode.set(String(r[13]), String(r[14]).trim());
    if (r[2] != null && r[13] != null) classificationByKey.set(String(r[2]), String(r[13]));
  }

  const entries = new Map<string, Entry>();

  const afcd = readSheet(dir('afcd/Nutrient_profiles.xlsx'), 'per 100 g');
  const afcdHead = headerRow(afcd, 'Public Food Key');
  const afcdHeaders = afcd[afcdHead].map(normalizeHeader);
  for (const r of afcd.slice(afcdHead + 1)) {
    if (!r[0]) continue;
    const { mapped, raw } = mapFsanzRow(afcdHeaders, r, AFCD_MAP, 4);
    entries.set(String(r[0]), {
      name: String(r[3]).trim(), derivation: String(r[2] ?? ''), classification: r[1] == null ? null : String(r[1]),
      source: 'afcd', values: mapped, raw,
    });
  }

  const aus = readSheet(dir('ausnut/profiles.xlsx'), 'Food nutrient');
  const ausHead = headerRow(aus, 'Survey ID');
  const ausHeaders = aus[ausHead].map(normalizeHeader);
  for (const r of aus.slice(ausHead + 1)) {
    if (!r[1]) continue;
    const key = String(r[1]);
    const { mapped } = mapFsanzRow(ausHeaders, r, AUSNUT_MAP, 4);
    const existing = entries.get(key);
    if (existing) {
      existing.values = { ...mapped, ...existing.values };
    } else {
      entries.set(key, {
        name: String(r[3]).trim(), derivation: String(r[2] ?? ''), classification: classificationByKey.get(key) ?? null,
        source: 'ausnut', values: mapped, raw: {},
      });
    }
  }

  for (const [key, e] of entries) {
    const id = `fsanz-${key}`;
    insertFood({
      id, source: e.source, name: e.name, kind: e.derivation === 'Recipe' ? 'dish' : 'ingredient',
      category: e.classification ? categoryByCode.get(e.classification) ?? null : null,
      chain: null, region: 'au', estimate_ref: null, source_url: null,
    });
    for (const [k, v] of Object.entries(e.values)) insertNutrient(id, k, v, 'measured');
    for (const [h, v] of Object.entries(e.raw)) insertNutrient(id, `raw:${h}`, v, 'measured');
  }

  const measures = readSheet(dir('ausnut/measures.xlsx'), 'AUSNUT');
  const mHead = headerRow(measures, 'Survey ID');
  const byFood = new Map<string, { label: string; grams: number; d1: string }[]>();
  for (const r of measures.slice(mHead + 1)) {
    const key = String(r[1] ?? '');
    const grams = toNum(r[9]);
    const d1 = String(r[5] ?? '').trim();
    if (!entries.has(key) || grams === null || grams <= 0 || d1 === 'density') continue;
    const label = [r[4], r[5], r[6], r[7], r[8]].filter((x) => x != null && String(x).trim() !== '').join(' ');
    (byFood.get(key) ?? byFood.set(key, []).get(key)!).push({ label, grams, d1 });
  }
  for (const [key, list] of byFood) {
    const preferred = PREFERRED_MEASURE.map((p) => list.findIndex((m) => m.d1 === p)).find((i) => i >= 0) ?? 0;
    list.forEach((m, i) => insertPortion(`fsanz-${key}`, m.label, m.grams, i === preferred, i));
  }
  return entries.size;
}
```

- [ ] **Step 4: Orchestrator**

`scripts/import.ts`:
```ts
import Database from 'better-sqlite3';
import { existsSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { importFsanz } from './import/fsanz';
import { createSchema } from './import/schema';

const DATA = path.join(process.cwd(), 'data');
const RAW = path.join(DATA, 'raw');
const TMP = path.join(DATA, 'food.db.tmp');
const OUT = path.join(DATA, 'food.db');

if (!existsSync(path.join(RAW, 'usda', 'food.csv'))) throw new Error('Raw data missing: run `npm run fetch-data` first');
rmSync(TMP, { force: true });
const db = new Database(TMP);
db.pragma('journal_mode = OFF');
db.pragma('foreign_keys = ON');
createSchema(db);

const steps: [string, () => number][] = [
  ['fsanz', () => importFsanz(db, RAW)],
];
for (const [name, run] of steps) {
  const n = db.transaction(run)();
  console.log(`${name}: ${n}`);
}
db.close();
renameSync(TMP, OUT);
console.log('wrote', OUT);
```

Run: `npm run import` - Expected: `fsanz: ` followed by a count between 3,900 and 4,200 (1,588 AFCD + ~2,540 AUSNUT-only), then `wrote .../data/food.db`.

- [ ] **Step 5: Write data spot-check tests**

`tests/data/fsanz.test.ts`:
```ts
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('data/food.db', { readonly: true });
const val = (id: string, key: string) =>
  (db.prepare('SELECT per_100g v FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number } | undefined)?.v;

test('AFCD spinach and milk values match the source sheet', () => {
  expect(val('fsanz-F008761', 'iron')).toBe(3.2);
  expect(val('fsanz-F008761', 'energy_kj')).toBe(82);
  expect(val('fsanz-F005634', 'calcium')).toBe(106);
  expect(val('fsanz-F005634', 'vit_b12')).toBe(0.4);
});

test('AUSNUT takeaway pizza is a dish with sodium', () => {
  const f = db.prepare("SELECT * FROM foods WHERE id = 'fsanz-F006725'").get() as { kind: string; name: string };
  expect(f.name).toBe('Pizza, cheese, takeaway');
  expect(val('fsanz-F006725', 'sodium')).toBe(440);
});

test('milk gets a cup default portion from AUSNUT measures', () => {
  const p = db.prepare("SELECT label, grams FROM portions WHERE food_id = 'fsanz-F005634' AND is_default = 1").get();
  expect(p).toEqual({ label: '1 cup', grams: 257.5 });
});

test('raw extras exclude %T and mg/gN columns', () => {
  const bad = db.prepare("SELECT count(*) c FROM food_nutrients WHERE key LIKE 'raw:%(\\%T)' ESCAPE '\\' OR key LIKE 'raw:%(mg/gN)'").get() as { c: number };
  expect(bad.c).toBe(0);
});
```

Run: `npm run test:data` - Expected: PASS. If the milk default-portion test fails, list that food's measures and confirm the `PREFERRED_MEASURE` choice is sensible before changing the expectation.

- [ ] **Step 6: Checkpoint** - ask the user whether to commit "feat: FSANZ importer and SQLite schema".

---

### Task 6: USDA SR Legacy importer

**Files:**
- Create: `scripts/import/usda.ts`
- Modify: `scripts/import.ts` (add step after fsanz)
- Test: `tests/data/usda.test.ts`

**Interfaces:**
- Consumes: `mapUsdaNutrients` (Task 2), `statements` (Task 5)
- Produces: food ids `usda-<fdc_id>`, `source` `usda`, `region` `us`; US chain rows in `chains` with slugs listed in `US_CHAINS`; `importUsda(db, rawDir): number`

- [ ] **Step 1: Implement**

`scripts/import/usda.ts`:
```ts
import type Database from 'better-sqlite3';
import { parse } from 'csv-parse/sync';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { mapUsdaNutrients, toNum } from './maps';
import { statements } from './schema';

const US_CHAINS: [slug: string, name: string, prefix: RegExp, aliases: string][] = [
  ['mcdonalds-us', "McDonald's (US)", /^McDONALD'S,/i, 'mcdonalds maccas mcd'],
  ['kfc-us', 'KFC (US)', /^KFC,/i, 'kfc kentucky'],
  ['burger-king-us', 'Burger King (US)', /^BURGER KING,/i, 'burger king hungry jacks'],
  ['wendys-us', "Wendy's (US)", /^WENDY'S,/i, 'wendys'],
  ['subway-us', 'Subway (US)', /^SUBWAY,/i, 'subway'],
  ['dominos-us', "Domino's (US)", /^DOMINO'S/i, 'dominos'],
  ['pizza-hut-us', 'Pizza Hut (US)', /^PIZZA HUT/i, 'pizza hut'],
  ['taco-bell-us', 'Taco Bell (US)', /^TACO BELL/i, 'taco bell'],
  ['popeyes-us', 'Popeyes (US)', /^POPEYES/i, 'popeyes'],
  ['papa-johns-us', "Papa John's (US)", /^PAPA JOHN'S/i, 'papa johns'],
  ['little-caesars-us', 'Little Caesars (US)', /^LITTLE CAESARS/i, 'little caesars'],
];

type Csv = Record<string, string>[];
const read = (dir: string, f: string): Csv => parse(readFileSync(path.join(dir, f)), { columns: true });

export function importUsda(db: Database.Database, rawDir: string): number {
  const dir = path.join(rawDir, 'usda');
  const { insertFood, insertNutrient, insertPortion } = statements(db);
  const insertChain = db.prepare('INSERT INTO chains (slug, name, region, aliases) VALUES (?, ?, ?, ?)');
  for (const [slug, name, , aliases] of US_CHAINS) insertChain.run(slug, name, 'us', aliases);

  const categories = new Map(read(dir, 'food_category.csv').map((c) => [c.id, c.description]));
  const units = new Map(read(dir, 'measure_unit.csv').map((u) => [u.id, u.name]));

  // ~644k rows: keep only fdc_id, nutrient_id, amount to stay light on memory.
  const nutrientRows: [string, string, string][] = parse(readFileSync(path.join(dir, 'food_nutrient.csv')), {
    from_line: 2,
    on_record: (r: string[]) => [r[1], r[2], r[3]],
  });
  const nutrientsByFood = new Map<string, Map<number, number>>();
  for (const [fdcId, nutrientId, amount] of nutrientRows) {
    const v = toNum(amount);
    if (v === null) continue;
    (nutrientsByFood.get(fdcId) ?? nutrientsByFood.set(fdcId, new Map()).get(fdcId)!).set(Number(nutrientId), v);
  }

  const foods = read(dir, 'food.csv');
  for (const f of foods) {
    const id = `usda-${f.fdc_id}`;
    const category = categories.get(f.food_category_id) ?? null;
    const kind = category === 'Fast Foods' ? 'fast_food' : category && /Restaurant|Meals/.test(category) ? 'dish' : 'ingredient';
    const chain = kind === 'fast_food' ? US_CHAINS.find(([, , re]) => re.test(f.description))?.[0] ?? null : null;
    insertFood({ id, source: 'usda', name: f.description, kind, category, chain, region: 'us', estimate_ref: null, source_url: `https://fdc.nal.usda.gov/food-details/${f.fdc_id}/nutrients` });
    for (const [k, v] of Object.entries(mapUsdaNutrients(nutrientsByFood.get(f.fdc_id) ?? new Map()))) insertNutrient(id, k, v, 'measured');
  }

  const portions = read(dir, 'food_portion.csv').sort((a, b) => Number(a.seq_num) - Number(b.seq_num));
  const seen = new Map<string, number>();
  for (const p of portions) {
    const grams = toNum(p.gram_weight);
    if (grams === null || grams <= 0) continue;
    const unit = units.get(p.measure_unit_id);
    const desc = p.portion_description || [unit && unit !== 'undetermined' ? unit : '', p.modifier].filter(Boolean).join(' ');
    const label = `${toNum(p.amount) ?? 1} ${desc}`.trim();
    const n = seen.get(p.fdc_id) ?? 0;
    insertPortion(`usda-${p.fdc_id}`, label, grams, n === 0, n);
    seen.set(p.fdc_id, n + 1);
  }
  return foods.length;
}
```

Add to `steps` in `scripts/import.ts` after fsanz:
```ts
  ['usda', () => importUsda(db, RAW)],
```
with `import { importUsda } from './import/usda';`.

- [ ] **Step 2: Write data tests**

`tests/data/usda.test.ts`:
```ts
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('data/food.db', { readonly: true });
const val = (id: string, key: string) =>
  (db.prepare('SELECT per_100g v FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number } | undefined)?.v;

test('McDonald\'s cheeseburger imported as US fast food with measured values', () => {
  expect(db.prepare("SELECT name, kind, chain, region FROM foods WHERE id = 'usda-170320'").get())
    .toEqual({ name: "McDONALD'S, Cheeseburger", kind: 'fast_food', chain: 'mcdonalds-us', region: 'us' });
  expect(val('usda-170320', 'sodium')).toBe(626);
  expect(val('usda-170320', 'energy_kj')).toBe(1100);
  expect(val('usda-170320', 'iron')).toBe(2.35);
});

test('KFC wing has portions', () => {
  const p = db.prepare("SELECT label, grams FROM portions WHERE food_id = 'usda-170347' AND is_default = 1").get();
  expect(p).toEqual({ label: '1 wing, with skin', grams: 60 });
});

test('7,793 SR Legacy foods', () => {
  expect((db.prepare("SELECT count(*) c FROM foods WHERE source = 'usda'").get() as { c: number }).c).toBe(7793);
});
```

- [ ] **Step 3: Run**

Run: `npm run import && npm run test:data` - Expected: import prints `usda: 7793`; all data tests PASS.

- [ ] **Step 4: Checkpoint** - ask the user whether to commit "feat: USDA SR Legacy importer".

---

### Task 7: Australian chain menus with estimation

**Files:**
- Create: `data/chains/kfc-au.json`, `data/chains/mcdonalds-au.json`, `data/chains/hungry-jacks-au.json`, `data/chains/subway-au.json`, `data/chains/guzman-au.json`, `data/chains/dominos-au.json`, `scripts/import/chains.ts`
- Modify: `scripts/import.ts` (add step after usda)
- Test: `scripts/import/chains.test.ts` (validation unit), `tests/data/chains.test.ts`

**Interfaces:**
- Consumes: `statements`, `isNutrientKey`
- Produces: food ids `<chain-slug>-<item-slug>` (e.g. `kfc-au-wicked-wings`), `source` `chain`, `kind` `fast_food`, `region` `au`; `validateChainFile(json: unknown, file: string): ChainFile`; `importChains(db, chainsDir): number`

Official chain sites block automated fetching (403 / connection reset), so values come from the official site viewed in a browser when possible (`values_source: "official"`) and otherwise from CalorieKing AU (`values_source: "third_party"`, stored with quality `reported`).
Every item must carry `source_url`.
If the serve weight is not published, use the matching USDA portion weight and set `serve_grams_estimated: true`.

- [ ] **Step 1: Chain file format and first two items**

`data/chains/kfc-au.json`:
```json
{
  "slug": "kfc-au",
  "name": "KFC",
  "aliases": ["kfc", "kentucky", "fried chicken"],
  "items": [
    {
      "slug": "wicked-wings",
      "name": "Wicked Wings",
      "category": "Chicken",
      "serve": { "label": "1 wing", "grams": 38 },
      "extra_portions": [{ "label": "3 wings", "grams": 114 }, { "label": "6 wings", "grams": 228 }],
      "per_serve": { "energy_kj": 548, "protein": 7, "fat": 7.8, "sat_fat": 1.6, "carbs": 5.1, "sugars": 0.5, "sodium": 205 },
      "values_source": "third_party",
      "source_url": "https://www.calorieking.com/au/en/foods/f/calories-in-chicken-wicked-wings/jCR1D00eRuql7ThjnNvsKg",
      "estimate_from": "usda-170347",
      "serve_grams_estimated": false
    }
  ]
}
```

`data/chains/mcdonalds-au.json`:
```json
{
  "slug": "mcdonalds-au",
  "name": "McDonald's",
  "aliases": ["mcdonalds", "maccas", "macca", "mcd", "macdonalds"],
  "items": [
    {
      "slug": "cheeseburger",
      "name": "Cheeseburger",
      "category": "Burgers",
      "serve": { "label": "1 burger", "grams": 119 },
      "extra_portions": [],
      "per_serve": { "energy_kj": 1260, "protein": 16.1, "fat": 13.1, "sat_fat": 6.6, "carbs": 28.5, "sugars": 5.6, "sodium": 680 },
      "values_source": "third_party",
      "source_url": "https://www.calorieking.com/au/en/foods/f/calories-in-burgers-sandwiches-cheeseburger-burger/rkyMQ8yzSEyRqHD8J5K4CQ",
      "estimate_from": "usda-170320",
      "serve_grams_estimated": true
    }
  ]
}
```

- [ ] **Step 2: Write the failing validation tests**

`scripts/import/chains.test.ts`:
```ts
import { expect, test } from 'vitest';
import { validateChainFile } from './chains';

const item = {
  slug: 'x', name: 'X', category: 'C', serve: { label: '1', grams: 100 }, extra_portions: [],
  per_serve: { energy_kj: 100 }, values_source: 'official', source_url: 'https://a', estimate_from: null, serve_grams_estimated: false,
};
const file = { slug: 'c-au', name: 'C', aliases: ['c'], items: [item] };

test('accepts a valid file', () => {
  expect(validateChainFile(file, 'f.json').items[0].slug).toBe('x');
});

test.each([
  ['unknown nutrient key', { per_serve: { vitamin_q: 1 } }],
  ['non-positive grams', { serve: { label: '1', grams: 0 } }],
  ['missing source_url', { source_url: '' }],
  ['bad values_source', { values_source: 'guess' }],
])('rejects %s', (_, patch) => {
  expect(() => validateChainFile({ ...file, items: [{ ...item, ...patch }] }, 'f.json')).toThrow(/f\.json/);
});

test('rejects duplicate item slugs', () => {
  expect(() => validateChainFile({ ...file, items: [item, item] }, 'f.json')).toThrow(/duplicate/);
});
```

Run: `npx vitest run scripts/import/chains.test.ts` - Expected: FAIL, module missing.

- [ ] **Step 3: Implement**

`scripts/import/chains.ts`:
```ts
import type Database from 'better-sqlite3';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isNutrientKey } from '@/lib/nutrients';
import { statements } from './schema';

interface ChainItem {
  slug: string;
  name: string;
  category: string;
  serve: { label: string; grams: number };
  extra_portions: { label: string; grams: number }[];
  per_serve: Record<string, number>;
  values_source: 'official' | 'third_party';
  source_url: string;
  estimate_from: string | null;
  serve_grams_estimated: boolean;
}
export interface ChainFile {
  slug: string;
  name: string;
  aliases: string[];
  items: ChainItem[];
}

export function validateChainFile(json: unknown, file: string): ChainFile {
  const fail = (msg: string): never => { throw new Error(`${file}: ${msg}`); };
  const c = json as ChainFile;
  if (!c || typeof c.slug !== 'string' || !c.slug.endsWith('-au') || typeof c.name !== 'string' || !Array.isArray(c.aliases) || !Array.isArray(c.items)) fail('bad chain header');
  const slugs = new Set<string>();
  for (const it of c.items) {
    const where = `item ${it?.slug}`;
    if (slugs.has(it.slug)) fail(`duplicate slug ${it.slug}`);
    slugs.add(it.slug);
    if (!/^[a-z0-9-]+$/.test(it.slug) || !it.name || !it.category) fail(`${where}: slug/name/category`);
    for (const p of [it.serve, ...(it.extra_portions ?? [])]) if (!p?.label || !(p.grams > 0)) fail(`${where}: portion grams must be > 0`);
    for (const [k, v] of Object.entries(it.per_serve ?? {})) {
      if (!isNutrientKey(k)) fail(`${where}: unknown nutrient ${k}`);
      if (typeof v !== 'number' || v < 0) fail(`${where}: bad value for ${k}`);
    }
    if (!['official', 'third_party'].includes(it.values_source)) fail(`${where}: values_source`);
    if (!it.source_url?.startsWith('https://')) fail(`${where}: source_url required`);
  }
  return c;
}

export function importChains(db: Database.Database, chainsDir: string): number {
  const { insertFood, insertNutrient, insertPortion } = statements(db);
  const insertChain = db.prepare('INSERT INTO chains (slug, name, region, aliases) VALUES (?, ?, ?, ?)');
  const refValues = db.prepare("SELECT key, per_100g FROM food_nutrients WHERE food_id = ? AND key NOT LIKE 'raw:%'");
  const refExists = db.prepare('SELECT 1 FROM foods WHERE id = ?');
  let n = 0;
  for (const f of readdirSync(chainsDir).filter((x) => x.endsWith('.json')).sort()) {
    const chain = validateChainFile(JSON.parse(readFileSync(path.join(chainsDir, f), 'utf8')), f);
    insertChain.run(chain.slug, chain.name, 'au', chain.aliases.join(' '));
    for (const it of chain.items) {
      if (it.estimate_from && !refExists.get(it.estimate_from)) throw new Error(`${f}: ${it.slug} estimate_from ${it.estimate_from} not found`);
      const id = `${chain.slug}-${it.slug}`;
      insertFood({ id, source: 'chain', name: it.name, kind: 'fast_food', category: it.category, chain: chain.slug, region: 'au', estimate_ref: it.estimate_from, source_url: it.source_url });
      const quality = it.values_source === 'official' ? 'official' : 'reported';
      for (const [k, v] of Object.entries(it.per_serve)) insertNutrient(id, k, (v / it.serve.grams) * 100, quality);
      if (it.estimate_from) {
        for (const r of refValues.all(it.estimate_from) as { key: string; per_100g: number }[]) {
          if (!(r.key in it.per_serve)) insertNutrient(id, r.key, r.per_100g, 'estimated');
        }
      }
      [it.serve, ...it.extra_portions].forEach((p, i) => insertPortion(id, p.label, p.grams, i === 0, i));
      n++;
    }
  }
  return n;
}
```

Add to `steps` in `scripts/import.ts` after usda:
```ts
  ['chains', () => importChains(db, path.join(DATA, 'chains'))],
```
with `import { importChains } from './import/chains';`.

Run: `npx vitest run scripts/import/chains.test.ts` - Expected: PASS.

- [ ] **Step 4: Curate the menus**

For each chain, add items in the same format.
Minimum set (popular items):
- `kfc-au`: Original Recipe piece, Zinger Burger, Original Fillet Burger, Popcorn Chicken (regular), Chips (regular), Potato & Gravy (regular), Coleslaw (regular), Nuggets (6 pack), Twister. Estimate refs: KFC US items from `SELECT id, name FROM foods WHERE chain = 'kfc-us'`.
- `mcdonalds-au`: Big Mac, Quarter Pounder, McChicken, Filet-O-Fish, Chicken McNuggets (6), Fries (medium), Hash Brown, Bacon & Egg McMuffin, McFlurry Oreo (regular). Refs from `chain = 'mcdonalds-us'`.
- `hungry-jacks-au`: Whopper, Whopper Jr, Cheeseburger, Chips (medium), Chicken Royale. Refs from `chain = 'burger-king-us'`.
- `subway-au`: 6 inch Chicken Teriyaki, 6 inch Italian BMT, 6 inch Veggie Delite, 6 inch Meatball Melt, 6 inch Turkey. Refs from `chain = 'subway-us'` or a USDA generic sub sandwich.
- `guzman-au`: Chicken Burrito, Beef Burrito, Chicken Burrito Bowl, Corn Chips & Guac, Chicken Nachos. Refs: AUSNUT/AFCD burrito or USDA `Fast foods, burrito` foods (`SELECT id, name FROM foods WHERE name LIKE '%burrito%'`).
- `dominos-au`: Pepperoni (1 slice, large classic), Meatlovers (1 slice), Hawaiian (1 slice), Margherita (1 slice), Garlic Bread. Refs: `fsanz-F006775` (meat pizza takeaway), `fsanz-F006725` (cheese pizza takeaway), `fsanz-F006762` (ham pizza takeaway).

For each item: look up the AU values (official site in a browser first, CalorieKing AU otherwise), record per-serve energy_kj, protein, fat, sat_fat, carbs, sugars, sodium (and fibre if listed), the serve label/grams, the source URL, and the closest `estimate_from`.

- [ ] **Step 5: Data tests**

`tests/data/chains.test.ts`:
```ts
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

const db = new Database('data/food.db', { readonly: true });
const row = (id: string, key: string) =>
  db.prepare('SELECT per_100g v, quality q FROM food_nutrients WHERE food_id = ? AND key = ?').get(id, key) as { v: number; q: string } | undefined;

test('Wicked Wings: reported macros converted to per 100 g', () => {
  expect(row('kfc-au-wicked-wings', 'sodium')!.v).toBeCloseTo((205 / 38) * 100);
  expect(row('kfc-au-wicked-wings', 'sodium')!.q).toBe('reported');
});

test('Wicked Wings: micros estimated from the USDA KFC wing', () => {
  expect(row('kfc-au-wicked-wings', 'iron')).toEqual({ v: 0.93, q: 'estimated' });
});

test('every AU chain has at least 5 items and every item has energy', () => {
  const chains = db.prepare("SELECT c.slug, count(f.id) n FROM chains c LEFT JOIN foods f ON f.chain = c.slug WHERE c.region = 'au' GROUP BY c.slug").all() as { slug: string; n: number }[];
  expect(chains).toHaveLength(6);
  for (const c of chains) expect(c.n, c.slug).toBeGreaterThanOrEqual(5);
  const noEnergy = db.prepare("SELECT f.id FROM foods f WHERE f.source = 'chain' AND NOT EXISTS (SELECT 1 FROM food_nutrients n WHERE n.food_id = f.id AND n.key = 'energy_kj')").all();
  expect(noEnergy).toEqual([]);
});
```

Run: `npm run import && npm run test:data` - Expected: `chains: <n>` with n >= 30; all PASS.

- [ ] **Step 6: Checkpoint** - ask the user whether to commit "feat: AU chain menus with estimated micronutrients".

---

### Task 8: Density grades, FTS index and search query

**Files:**
- Create: `scripts/import/finalize.ts`, `src/lib/search.ts`, `src/lib/db.ts`, `src/lib/queries.ts`
- Modify: `scripts/import.ts` (final step)
- Test: `src/lib/search.test.ts`, `tests/data/search.test.ts`

**Interfaces:**
- Consumes: `nrf93`, `gradeCutoffs`, `gradeFor` (Task 4); `FoodSummary`, `FoodDetail`, `Portion`, `NutrientValue` (Task 2)
- Produces:
  - `finalize(db): number`
  - `toFtsQuery(q: string): string | null`, `normalizeQuery(q: string): string`
  - `getDb(): Database`
  - `searchFoods(q: string, limit = 30): FoodSummary[]`, `getFood(id: string): FoodDetail | null`, `getFoods(ids: string[]): FoodDetail[]`, `listChains(): { slug: string; name: string; region: Region; count: number }[]`, `getChain(slug: string): { slug: string; name: string; region: Region; items: FoodSummary[] } | null`, `findHigh(o: FindOptions): FinderRow[]`
  - `type Basis = '100g' | 'serve' | '100kcal'`, `interface FindOptions { key: NutrientKey; basis: Basis; kind?: FoodKind; region?: Region; limit?: number }`, `interface FinderRow { food: FoodSummary; value: number; quality: Quality }`

- [ ] **Step 1: Write the failing pure tests**

`src/lib/search.test.ts`:
```ts
import { expect, test } from 'vitest';
import { toFtsQuery } from './search';

test.each([
  ['wicked wings', '"wicked"* AND "wings"*'],
  ["macca's cheeseburger", '"maccas"* AND "cheeseburger"*'],
  ["McDonald's", '"mcdonalds"*'],
  ['  Spinach,  RAW ', '"spinach"* AND "raw"*'],
  ['c++', '"c"*'],
  ['crème brûlée', '"creme"* AND "brulee"*'],
])('%j', (q, want) => {
  expect(toFtsQuery(q)).toBe(want);
});

test.each(['', '   ', '"', '()', '*', '-'])('unusable input %j gives null', (q) => {
  expect(toFtsQuery(q)).toBeNull();
});

test('FTS keywords are quoted, not operators', () => {
  expect(toFtsQuery('fish AND chips')).toBe('"fish"* AND "and"* AND "chips"*');
});
```

Run: `npx vitest run src/lib/search.test.ts` - Expected: FAIL.

- [ ] **Step 2: Implement search helpers**

`src/lib/search.ts`:
```ts
export function normalizeQuery(q: string): string {
  return q
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function toFtsQuery(q: string): string | null {
  const tokens = normalizeQuery(q).split(' ').filter(Boolean);
  return tokens.length ? tokens.map((t) => `"${t}"*`).join(' AND ') : null;
}
```

Run: `npx vitest run src/lib/search.test.ts` - Expected: PASS.

- [ ] **Step 3: Finalize step**

`scripts/import/finalize.ts`:
```ts
import type Database from 'better-sqlite3';
import type { NutrientKey } from '@/lib/nutrients';
import { gradeCutoffs, gradeFor, nrf93 } from '@/lib/score';

export function finalize(db: Database.Database): number {
  const values = new Map<string, Partial<Record<NutrientKey, number>>>();
  for (const r of db.prepare("SELECT food_id, key, per_100g FROM food_nutrients WHERE key NOT LIKE 'raw:%'").iterate() as Iterable<{ food_id: string; key: NutrientKey; per_100g: number }>) {
    (values.get(r.food_id) ?? values.set(r.food_id, {}).get(r.food_id)!)[r.key] = r.per_100g;
  }
  const scores = new Map<string, number | null>();
  for (const id of (db.prepare('SELECT id FROM foods').pluck().all() as string[])) scores.set(id, nrf93(values.get(id) ?? {}));
  const cutoffs = gradeCutoffs([...scores.values()].filter((s): s is number => s !== null));
  const upd = db.prepare('UPDATE foods SET nrf = ?, grade = ? WHERE id = ?');
  for (const [id, s] of scores) upd.run(s, gradeFor(s, cutoffs), id);

  db.exec(`
    INSERT INTO foods_fts (food_id, name, category, terms)
    SELECT f.id, f.name, coalesce(f.category, ''),
      trim(coalesce(c.name, '') || ' ' || coalesce(c.aliases, '') || CASE WHEN f.kind = 'fast_food' THEN ' fast food takeaway' ELSE '' END)
    FROM foods f LEFT JOIN chains c ON c.slug = f.chain;
    INSERT INTO foods_fts (foods_fts) VALUES ('optimize');
  `);
  return scores.size;
}
```

Note: FTS columns are tokenized with `unicode61 remove_diacritics 2`, so "McDONALD'S" in names indexes as `mcdonald` + `s`; matching for the brand comes through the `terms` aliases (`mcdonalds`, `maccas`).

Add the final step to `scripts/import.ts`:
```ts
  ['finalize', () => finalize(db)],
```
with `import { finalize } from './import/finalize';`.

- [ ] **Step 4: DB handle and queries**

`src/lib/db.ts`:
```ts
import Database from 'better-sqlite3';
import path from 'node:path';

let db: Database.Database | undefined;

export function getDb(): Database.Database {
  db ??= new Database(process.env.FOOD_DB ?? path.join(process.cwd(), 'data', 'food.db'), { readonly: true, fileMustExist: true });
  return db;
}
```

`src/lib/queries.ts`:
```ts
import 'server-only';
import { getDb } from './db';
import type { NutrientKey } from './nutrients';
import { normalizeQuery, toFtsQuery } from './search';
import { MIN_KJ_FOR_DENSITY } from './serving';
import type { FoodDetail, FoodKind, FoodSummary, NutrientValue, Portion, Quality, Region } from './types';

const SUMMARY_COLS = `
  f.id, f.name, f.source, f.kind, f.region, f.chain, c.name AS chainName, f.grade,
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
  const rows = getDb().prepare(`
    SELECT ${SUMMARY_COLS},
      CASE WHEN lower(f.name) = @norm THEN 0 WHEN lower(f.name) LIKE @prefix THEN 1 ELSE 2 END AS m,
      bm25(foods_fts, 0, 10.0, 2.0, 6.0) + CASE f.region WHEN 'au' THEN 0 ELSE 3 END AS score
    FROM foods_fts JOIN foods f ON f.id = foods_fts.food_id ${SUMMARY_JOINS}
    WHERE foods_fts MATCH @fts
    ORDER BY m, score
    LIMIT @limit`).all({ fts, norm, prefix: `${norm}%`, limit }) as (SummaryRow & { m: number; score: number })[];
  return rows.map(({ m: _m, score: _s, ...r }) => toSummary(r));
}

export function getFood(id: string): FoodDetail | null {
  const db = getDb();
  const r = db.prepare(`SELECT ${SUMMARY_COLS}, f.category, f.source_url AS sourceUrl, f.nrf, f.estimate_ref AS estimateRefId,
      (SELECT name FROM foods WHERE id = f.estimate_ref) AS estimateRefName
    FROM foods f ${SUMMARY_JOINS} WHERE f.id = ?`).get(id) as
    (SummaryRow & { category: string | null; sourceUrl: string | null; nrf: number | null; estimateRefId: string | null; estimateRefName: string | null }) | undefined;
  if (!r) return null;
  const { category, sourceUrl, nrf, estimateRefId, estimateRefName, ...summary } = r;
  const nutrients = db.prepare('SELECT key, per_100g AS per100, quality FROM food_nutrients WHERE food_id = ?').all(id) as NutrientValue[];
  const portions = (db.prepare('SELECT label, grams, is_default AS isDefault FROM portions WHERE food_id = ? ORDER BY sort').all(id) as (Omit<Portion, 'isDefault'> & { isDefault: number })[])
    .map((p) => ({ ...p, isDefault: p.isDefault === 1 }));
  return {
    ...toSummary(summary), category, sourceUrl, nrf, nutrients, portions,
    estimateRef: estimateRefId ? { id: estimateRefId, name: estimateRefName ?? estimateRefId } : null,
  };
}

export function getFoods(ids: string[]): FoodDetail[] {
  return ids.map(getFood).filter((f): f is FoodDetail => f !== null);
}

export function listChains() {
  return getDb().prepare(`SELECT c.slug, c.name, c.region, count(f.id) AS count FROM chains c JOIN foods f ON f.chain = c.slug
    GROUP BY c.slug ORDER BY c.region, c.name`).all() as { slug: string; name: string; region: Region; count: number }[];
}

export function getChain(slug: string) {
  const db = getDb();
  const c = db.prepare('SELECT slug, name, region FROM chains WHERE slug = ?').get(slug) as { slug: string; name: string; region: Region } | undefined;
  if (!c) return null;
  const items = (db.prepare(`SELECT ${SUMMARY_COLS}, f.category FROM foods f ${SUMMARY_JOINS} WHERE f.chain = ? ORDER BY f.category, f.name`).all(slug) as (SummaryRow & { category: string | null })[])
    .map(({ category, ...r }) => ({ ...toSummary(r), category }));
  return { ...c, items };
}

export type Basis = '100g' | 'serve' | '100kcal';
export interface FindOptions { key: NutrientKey; basis: Basis; kind?: FoodKind; region?: Region; limit?: number }
export interface FinderRow { food: FoodSummary; value: number; quality: Quality }

export function findHigh(o: FindOptions): FinderRow[] {
  const value = {
    '100g': 'n.per_100g',
    serve: 'n.per_100g * p.grams / 100',
    '100kcal': `CASE WHEN e.per_100g >= ${MIN_KJ_FOR_DENSITY} THEN n.per_100g / (e.per_100g / 4.184) * 100 END`,
  }[o.basis];
  const rows = getDb().prepare(`
    SELECT ${SUMMARY_COLS}, ${value} AS value, n.quality AS quality
    FROM food_nutrients n JOIN foods f ON f.id = n.food_id ${SUMMARY_JOINS}
    LEFT JOIN food_nutrients e ON e.food_id = f.id AND e.key = 'energy_kj'
    WHERE n.key = @key AND (@kind IS NULL OR f.kind = @kind) AND (@region IS NULL OR f.region = @region) AND value IS NOT NULL
    ORDER BY value DESC LIMIT @limit`).all({ key: o.key, kind: o.kind ?? null, region: o.region ?? null, limit: o.limit ?? 50 }) as (SummaryRow & { value: number; quality: Quality })[];
  return rows.map(({ value, quality, ...r }) => ({ food: toSummary(r), value, quality }));
}
```

Install `server-only`: `npm i server-only`.

- [ ] **Step 5: Search data tests**

`tests/data/search.test.ts`:
```ts
import { expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { searchFoods, findHigh, getFood } = await import('@/lib/queries');

test.each([
  ['wicked wings', 'kfc-au-wicked-wings'],
  ['kfc wings', 'kfc-au-wicked-wings'],
  ["macca's cheeseburger", 'mcdonalds-au-cheeseburger'],
])('%j finds %s in the top 3', (q, id) => {
  expect(searchFoods(q).slice(0, 3).map((r) => r.id)).toContain(id);
});

test('spinach raw: an Australian raw spinach in the top 5', () => {
  expect(searchFoods('spinach raw').slice(0, 5).some((r) => r.region === 'au' && /spinach.*raw/i.test(r.name))).toBe(true);
});

test('AU results outrank US for a generic term', () => {
  expect(searchFoods('cheeseburger')[0].region).toBe('au');
});

test.each(['', '"', 'AND', 'c++', '***'])('never throws on %j', (q) => {
  expect(() => searchFoods(q)).not.toThrow();
});

test('finder iron per 100 kcal favours greens/organ meat and skips zero-energy foods', () => {
  const rows = findHigh({ key: 'iron', basis: '100kcal', limit: 20 });
  expect(rows.length).toBe(20);
  expect(rows.every((r) => (r.food.energyKjPer100 ?? 0) >= 40)).toBe(true);
});

test('every food with energy >= 40 kJ has a grade', () => {
  expect(getFood('fsanz-F008761')!.grade).toMatch(/^[A-E]$/);
});
```

Run: `npm run import && npm run test:data` - Expected: `finalize: <total>`; all PASS. If a ranking test fails, tune the bm25 column weights or the region penalty in `searchFoods` rather than the test.

- [ ] **Step 6: Checkpoint** - ask the user whether to commit "feat: density grades, FTS search and queries".

---

### Task 9: App shell, local store and search page

**Files:**
- Create: `src/lib/store.ts`, `src/app/api/search/route.ts`, `src/components/Nav.tsx`, `src/components/SearchBox.tsx`, `src/components/FoodRow.tsx`, `src/components/Badge.tsx`, `src/components/SavedLists.tsx`, `src/components/ProfileBanner.tsx`
- Modify: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- Test: `src/lib/store.test.ts`

**Interfaces:**
- Consumes: `searchFoods`, `FoodSummary`, `parseProfile`, `kcal`, `scale`, `formatAmount`
- Produces:
  - `readStore<T>(key: StoreKey, parse: (raw: unknown) => T): T`, `writeStore(key: StoreKey, value: unknown): void`, `useStore<T>(key, parse): [T, (v: T) => void]`
  - `type StoreKey = 'profile' | 'favourites' | 'recents' | 'compare'`, `type SavedFood = { id: string; name: string }`, `parseSavedList(raw: unknown): SavedFood[]`, `pushRecent(list, food): SavedFood[]` (max 12, dedup, newest first), `toggleSaved(list, food): SavedFood[]`
  - `<Badge kind="afcd|ausnut|usda|chain|official|reported|estimated">`, `<FoodRow food={FoodSummary} />`

- [ ] **Step 1: Write the failing store tests**

`src/lib/store.test.ts`:
```ts
import { beforeEach, expect, test } from 'vitest';
import { parseSavedList, pushRecent, readStore, toggleSaved, writeStore } from './store';
import { DEFAULT_PROFILE, parseProfile } from './profile';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  globalThis.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  } as Storage;
});

test('bad JSON falls back via the parser', () => {
  mem.set('food:profile', '{not json');
  expect(readStore('profile', parseProfile)).toEqual(DEFAULT_PROFILE);
});

test('round trip', () => {
  writeStore('profile', { ...DEFAULT_PROFILE, age: 44 });
  expect(readStore('profile', parseProfile).age).toBe(44);
});

test('parseSavedList drops malformed entries', () => {
  expect(parseSavedList([{ id: 'a', name: 'A' }, { id: 3 }, 'x', null])).toEqual([{ id: 'a', name: 'A' }]);
  expect(parseSavedList('nope')).toEqual([]);
});

test('recents dedupe, newest first, max 12', () => {
  let list = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, name: `F${i}` }));
  list = pushRecent(list, { id: 'f5', name: 'F5' });
  expect(list[0].id).toBe('f5');
  expect(list).toHaveLength(12);
  list = pushRecent(list, { id: 'new', name: 'New' });
  expect(list).toHaveLength(12);
  expect(list[0].id).toBe('new');
});

test('toggleSaved adds then removes', () => {
  const a = toggleSaved([], { id: 'a', name: 'A' });
  expect(a).toEqual([{ id: 'a', name: 'A' }]);
  expect(toggleSaved(a, { id: 'a', name: 'A' })).toEqual([]);
});
```

Run: `npx vitest run src/lib/store.test.ts` - Expected: FAIL.

- [ ] **Step 2: Implement store**

`src/lib/store.ts`:
```ts
'use client';
import { useCallback, useSyncExternalStore } from 'react';

export type StoreKey = 'profile' | 'favourites' | 'recents' | 'compare';
export interface SavedFood { id: string; name: string }

const EVENT = 'food-store';
const k = (key: StoreKey) => `food:${key}`;

export function readStore<T>(key: StoreKey, parse: (raw: unknown) => T): T {
  try {
    const s = localStorage.getItem(k(key));
    return parse(s === null ? undefined : JSON.parse(s));
  } catch {
    return parse(undefined);
  }
}

export function writeStore(key: StoreKey, value: unknown): void {
  try {
    localStorage.setItem(k(key), JSON.stringify(value));
  } catch {
    // storage unavailable or full: state stays in memory for this render only
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(EVENT));
}

export function parseSavedList(raw: unknown): SavedFood[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is SavedFood => !!x && typeof x.id === 'string' && typeof x.name === 'string').map(({ id, name }) => ({ id, name }));
}

export function pushRecent(list: SavedFood[], food: SavedFood): SavedFood[] {
  return [food, ...list.filter((f) => f.id !== food.id)].slice(0, 12);
}

export function toggleSaved(list: SavedFood[], food: SavedFood, max = Infinity): SavedFood[] {
  if (list.some((f) => f.id === food.id)) return list.filter((f) => f.id !== food.id);
  return [...list, food].slice(-max);
}

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};

export function useStore<T>(key: StoreKey, parse: (raw: unknown) => T): [T, (v: T) => void] {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(k(key)); } catch { return null; } },
    () => null,
  );
  const value = (() => { try { return parse(snapshot === null ? undefined : JSON.parse(snapshot)); } catch { return parse(undefined); } })();
  const set = useCallback((v: T) => writeStore(key, v), [key]);
  return [value, set];
}
```

`useSyncExternalStore` compares the raw string snapshot, so `value` is re-parsed only when storage changes.
Run: `npx vitest run src/lib/store.test.ts` - Expected: PASS.

- [ ] **Step 3: Search API route**

`src/app/api/search/route.ts`:
```ts
import { searchFoods } from '@/lib/queries';

export function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q') ?? '';
  return Response.json(searchFoods(q.slice(0, 100)));
}
```

- [ ] **Step 4: Shared UI pieces**

Design tokens in `src/app/globals.css` (Tailwind 4, light/dark via `prefers-color-scheme`):
```css
@import 'tailwindcss';

@theme {
  --color-bg: #fbfbf9;
  --color-surface: #ffffff;
  --color-ink: #1b1d1f;
  --color-muted: #6b7075;
  --color-line: #e6e6e1;
  --color-accent: #2f7a5b;
  --color-warn: #b45309;
  --color-danger: #b42318;
  --font-sans: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: #121416;
    --color-surface: #1a1d20;
    --color-ink: #e8e9ea;
    --color-muted: #9aa0a6;
    --color-line: #2b2f33;
    --color-accent: #5fbf94;
    --color-warn: #f0a04b;
    --color-danger: #f07167;
  }
}

body {
  background: var(--color-bg);
  color: var(--color-ink);
  font-feature-settings: 'tnum';
}
```

`src/components/Badge.tsx`:
```tsx
const STYLES: Record<string, [label: string, cls: string]> = {
  afcd: ['AFCD', 'bg-accent/10 text-accent'],
  ausnut: ['AUSNUT', 'bg-accent/10 text-accent'],
  usda: ['USDA (US)', 'bg-line text-muted'],
  chain: ['AU menu', 'bg-accent/10 text-accent'],
  official: ['official', 'bg-accent/10 text-accent'],
  reported: ['3rd-party', 'bg-line text-muted'],
  estimated: ['estimated', 'bg-warn/15 text-warn'],
};

export function Badge({ kind, label }: { kind: keyof typeof STYLES; label?: string }) {
  const [text, cls] = STYLES[kind];
  return <span className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium leading-none ${cls}`}>{label ?? text}</span>;
}
```

`src/components/FoodRow.tsx`:
```tsx
import Link from 'next/link';
import { formatAmount } from '@/lib/format';
import { kcal, scale } from '@/lib/serving';
import type { FoodSummary } from '@/lib/types';
import { Badge } from './Badge';

export function FoodRow({ food }: { food: FoodSummary }) {
  const p = food.defaultPortion ?? { label: '100 g', grams: 100, isDefault: true };
  const e = food.energyKjPer100;
  const pr = food.proteinPer100;
  return (
    <Link href={`/food/${food.id}`} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-surface">
      <span className="min-w-0 flex-1 truncate">{food.name}</span>
      {food.chainName && <Badge kind={food.source === 'chain' ? 'chain' : 'usda'} label={food.chainName} />}
      {!food.chainName && <Badge kind={food.source} />}
      <span className="w-48 shrink-0 text-right text-sm text-muted">
        {e != null ? `${formatAmount(kcal(scale(e, p.grams)))} kcal` : '-'}
        {pr != null && ` · ${formatAmount(scale(pr, p.grams))} g protein`}
        <span className="block truncate text-xs">per {p.label}</span>
      </span>
      <span className="w-6 text-center text-sm font-semibold text-muted">{food.grade ?? '-'}</span>
    </Link>
  );
}
```

`src/components/Nav.tsx`:
```tsx
'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { parseSavedList, useStore } from '@/lib/store';

const LINKS = [['/', 'Search'], ['/chains', 'Fast food'], ['/finder', 'High in…'], ['/compare', 'Compare'], ['/profile', 'Profile']] as const;

export function Nav() {
  const path = usePathname();
  const [compare] = useStore('compare', parseSavedList);
  return (
    <nav className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-4">
      <Link href="/" className="font-semibold tracking-tight">Nutri</Link>
      <div className="flex gap-4 text-sm">
        {LINKS.map(([href, label]) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link key={href} href={href} className={active ? 'text-ink' : 'text-muted hover:text-ink'}>
              {label}{href === '/compare' && compare.length > 0 && ` (${compare.length})`}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
```

`src/components/ProfileBanner.tsx`:
```tsx
'use client';
import Link from 'next/link';
import { isDefaultProfile, parseProfile } from '@/lib/profile';
import { useStore } from '@/lib/store';

export function ProfileBanner() {
  const [profile] = useStore('profile', parseProfile);
  if (!isDefaultProfile(profile)) return null;
  return (
    <p className="rounded-md border border-line bg-surface px-4 py-2 text-sm text-muted">
      Targets use a default adult profile. <Link href="/profile" className="text-accent underline">Set yours</Link> to rank vitamins and minerals for you.
    </p>
  );
}
```

`src/app/layout.tsx`:
```tsx
import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import './globals.css';

export const metadata: Metadata = { title: 'Nutri', description: 'Nutrition lookup for ingredients, dishes and fast food' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-line"><Nav /></header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
```

- [ ] **Step 5: Search page**

`src/components/SearchBox.tsx`:
```tsx
'use client';
import { useEffect, useState } from 'react';
import type { FoodSummary } from '@/lib/types';
import { FoodRow } from './FoodRow';

export function SearchBox() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<FoodSummary[] | null>(null);

  useEffect(() => {
    if (!q.trim()) { setResults(null); return; }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then(setResults)
        .catch(() => {});
    }, 120);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  return (
    <div>
      <input
        autoFocus
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search ingredients, dishes or fast food - e.g. spinach, wicked wings, big mac"
        aria-label="Search foods"
        className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-lg outline-none focus:border-accent"
      />
      {results && (
        <div className="mt-3 divide-y divide-line" data-testid="results">
          {results.length === 0 ? <p className="px-3 py-6 text-muted">No foods match "{q}".</p> : results.map((f) => <FoodRow key={f.id} food={f} />)}
        </div>
      )}
    </div>
  );
}
```

`src/components/SavedLists.tsx`:
```tsx
'use client';
import Link from 'next/link';
import { parseSavedList, useStore } from '@/lib/store';

function List({ title, storeKey }: { title: string; storeKey: 'favourites' | 'recents' }) {
  const [items] = useStore(storeKey, parseSavedList);
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-sm font-medium text-muted">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map((f) => (
          <li key={f.id}><Link href={`/food/${f.id}`} className="block rounded-full border border-line bg-surface px-3 py-1 text-sm hover:border-accent">{f.name}</Link></li>
        ))}
      </ul>
    </section>
  );
}

export function SavedLists() {
  return (
    <div className="mt-10 space-y-6">
      <List title="Favourites" storeKey="favourites" />
      <List title="Recent" storeKey="recents" />
    </div>
  );
}
```

`src/app/page.tsx`:
```tsx
import { ProfileBanner } from '@/components/ProfileBanner';
import { SavedLists } from '@/components/SavedLists';
import { SearchBox } from '@/components/SearchBox';

export default function Home() {
  return (
    <div className="space-y-6">
      <ProfileBanner />
      <SearchBox />
      <SavedLists />
    </div>
  );
}
```

- [ ] **Step 6: Verify in the browser**

Run: `npm run dev`, open http://localhost:3000, type "wicked" then "spinach raw".
Expected: results appear within a moment of typing, each row shows badge, kcal/protein per serve and grade; light and dark mode both legible (toggle macOS appearance).
Run `npm test && npm run lint` - Expected: PASS, no lint errors.

- [ ] **Step 7: Checkpoint** - ask the user whether to commit "feat: app shell, local store and search page".

---

### Task 10: Food page

**Files:**
- Create: `src/app/food/[id]/page.tsx`, `src/app/food/[id]/not-found.tsx`, `src/components/FoodView.tsx`, `src/components/ServingPicker.tsx`, `src/components/MacroCard.tsx`, `src/components/MicroList.tsx`, `src/components/NutrientBar.tsx`, `src/components/FoodActions.tsx`
- Test: `src/components/micro-rows.test.ts` (pure row builder)

**Interfaces:**
- Consumes: `getFood`, `FoodDetail`, `parseProfile`, `targetsFor`, `orderMicros`, `amountsFor`, `warningsFor`, `parseGrams`, `formatAmount`, `formatPct`, `useStore`, `pushRecent`, `toggleSaved`
- Produces: `buildMicroRows(food: FoodDetail, grams: number, profile: Profile): MicroRow[]` in `src/components/micro-rows.ts`, where `MicroRow = { key: NutrientKey; name: string; unit: string; amount: number | null; target: number; fraction: number | null; quality: Quality | null; overUl: boolean }`

- [ ] **Step 1: Write the failing row-builder test**

`src/components/micro-rows.test.ts`:
```ts
import { expect, test } from 'vitest';
import { buildMicroRows } from './micro-rows';
import { DEFAULT_PROFILE } from '@/lib/profile';
import type { FoodDetail } from '@/lib/types';

const food = {
  nutrients: [
    { key: 'iron', per100: 3.2, quality: 'measured' },
    { key: 'vit_a', per100: 5000, quality: 'estimated' },
  ],
} as unknown as FoodDetail;

test('rows follow profile order, missing values are null not zero', () => {
  const rows = buildMicroRows(food, 100, { ...DEFAULT_PROFILE, sex: 'female' });
  expect(rows[0].key).toBe('iron');
  expect(rows[0].fraction).toBeCloseTo(3.2 / 18);
  const calcium = rows.find((r) => r.key === 'calcium')!;
  expect(calcium.amount).toBeNull();
  expect(calcium.fraction).toBeNull();
});

test('flags over-UL and keeps quality', () => {
  const a = buildMicroRows(food, 100, DEFAULT_PROFILE).find((r) => r.key === 'vit_a')!;
  expect(a.overUl).toBe(true);
  expect(a.quality).toBe('estimated');
});
```

Run: `npx vitest run src/components/micro-rows.test.ts` - Expected: FAIL.

- [ ] **Step 2: Implement row builder**

`src/components/micro-rows.ts`:
```ts
import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import type { Profile } from '@/lib/profile';
import { scale } from '@/lib/serving';
import type { FoodDetail, Quality } from '@/lib/types';

export interface MicroRow {
  key: NutrientKey;
  name: string;
  unit: string;
  amount: number | null;
  target: number;
  fraction: number | null;
  quality: Quality | null;
  overUl: boolean;
}

export function buildMicroRows(food: FoodDetail, grams: number, profile: Profile): MicroRow[] {
  const targets = targetsFor(profile);
  const byKey = new Map(food.nutrients.map((n) => [n.key, n]));
  return orderMicros(profile).map((key) => {
    const n = byKey.get(key);
    const t = targets[key]!;
    const amount = n ? scale(n.per100, grams) : null;
    return {
      key, name: NUTRIENT_BY_KEY[key].name, unit: NUTRIENT_BY_KEY[key].unit, amount, target: t.amount,
      fraction: amount === null ? null : amount / t.amount, quality: n?.quality ?? null,
      overUl: amount !== null && t.ul !== undefined && amount > t.ul,
    };
  });
}
```

Run: `npx vitest run src/components/micro-rows.test.ts` - Expected: PASS.

- [ ] **Step 3: Components**

`src/components/NutrientBar.tsx`:
```tsx
export function NutrientBar({ fraction, tone = 'accent' }: { fraction: number | null; tone?: 'accent' | 'warn' | 'danger' }) {
  const pct = fraction === null ? 0 : Math.min(100, fraction * 100);
  const color = { accent: 'bg-accent', warn: 'bg-warn', danger: 'bg-danger' }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line" role="presentation">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
```

`src/components/ServingPicker.tsx`:
```tsx
'use client';
import { useState } from 'react';
import { parseGrams } from '@/lib/serving';
import type { Portion } from '@/lib/types';

export function ServingPicker({ portions, grams, onChange }: { portions: Portion[]; grams: number; onChange: (g: number, label: string) => void }) {
  const options = [...portions, { label: '100 g', grams: 100, isDefault: false }];
  const [custom, setCustom] = useState('');
  const selected = options.findIndex((p) => p.grams === grams);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Serving"
        value={selected >= 0 ? String(selected) : 'custom'}
        onChange={(e) => { const p = options[Number(e.target.value)]; if (p) onChange(p.grams, p.label); }}
        className="rounded-md border border-line bg-surface px-3 py-2"
      >
        {options.map((p, i) => <option key={i} value={i}>{p.label} ({Math.round(p.grams)} g)</option>)}
        {selected < 0 && <option value="custom">{grams} g</option>}
      </select>
      <input
        aria-label="Custom grams"
        inputMode="decimal"
        placeholder="grams"
        value={custom}
        onChange={(e) => { setCustom(e.target.value); const g = parseGrams(e.target.value); if (g !== null) onChange(g, `${g} g`); }}
        className="w-24 rounded-md border border-line bg-surface px-3 py-2"
      />
    </div>
  );
}
```

`src/components/MacroCard.tsx`:
```tsx
import { formatAmount } from '@/lib/format';
import type { NutrientKey } from '@/lib/nutrients';
import { kcal } from '@/lib/serving';
import type { Warning } from '@/lib/warnings';

const LABEL: Partial<Record<NutrientKey, string>> = { sodium: 'sodium', sat_fat: 'saturated fat', sugars: 'sugar' };

export function MacroCard({ amounts, warnings }: { amounts: Partial<Record<NutrientKey, number>>; warnings: Warning[] }) {
  const p = amounts.protein ?? 0, c = amounts.carbs ?? 0, f = amounts.fat ?? 0;
  const energyFromMacros = p * 17 + c * 17 + f * 37;
  const split = energyFromMacros > 0 ? [p * 17, c * 17, f * 37].map((e) => (e / energyFromMacros) * 100) : null;
  const cell = (label: string, key: NutrientKey, unit: string) => (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="text-lg tabular-nums">{amounts[key] === undefined ? '-' : `${formatAmount(amounts[key]!)} ${unit}`}</div>
    </div>
  );
  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-semibold tabular-nums">{amounts.energy_kj === undefined ? '-' : formatAmount(kcal(amounts.energy_kj))}</span>
        <span className="text-muted">kcal</span>
        {amounts.energy_kj !== undefined && <span className="text-sm text-muted">{formatAmount(amounts.energy_kj)} kJ</span>}
      </div>
      {split && (
        <div className="mt-3 flex h-2 overflow-hidden rounded-full" aria-label="Energy split protein carbs fat">
          <div className="bg-accent" style={{ width: `${split[0]}%` }} />
          <div className="bg-warn" style={{ width: `${split[1]}%` }} />
          <div className="bg-danger" style={{ width: `${split[2]}%` }} />
        </div>
      )}
      <div className="mt-4 grid grid-cols-4 gap-4">
        {cell('Protein', 'protein', 'g')}
        {cell('Carbs', 'carbs', 'g')}
        {cell('Fat', 'fat', 'g')}
        {cell('Fibre', 'fibre', 'g')}
        {cell('Sugars', 'sugars', 'g')}
        {cell('Saturated fat', 'sat_fat', 'g')}
        {cell('Sodium', 'sodium', 'mg')}
      </div>
      {warnings.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {warnings.map((w) => (
            <span key={`${w.key}-${w.level}`} className={`rounded-full px-2.5 py-1 text-xs font-medium ${w.level === 'high' ? 'bg-warn/15 text-warn' : 'bg-danger/15 text-danger'}`}>
              {w.level === 'high' ? `High in ${LABEL[w.key] ?? w.key}` : `Above safe upper limit: ${w.key.replace('_', ' ')}`}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
```

`src/components/MicroList.tsx`:
```tsx
'use client';
import { useState } from 'react';
import { formatAmount, formatPct } from '@/lib/format';
import { Badge } from './Badge';
import type { MicroRow } from './micro-rows';
import { NutrientBar } from './NutrientBar';

const TOP = 12;

export function MicroList({ rows }: { rows: MicroRow[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, TOP);
  return (
    <section>
      <h2 className="mb-3 text-sm font-medium text-muted">Vitamins & minerals, most important for you first (% of your daily target)</h2>
      <ul className="space-y-2" data-testid="micros">
        {shown.map((r) => (
          <li key={r.key} className="grid grid-cols-[11rem_1fr_7rem_3.5rem] items-center gap-3 text-sm">
            <span className="flex items-center gap-1.5 truncate">{r.name}{r.quality && r.quality !== 'measured' && <Badge kind={r.quality} />}</span>
            <NutrientBar fraction={r.fraction} tone={r.overUl ? 'danger' : 'accent'} />
            <span className="text-right tabular-nums text-muted">{r.amount === null ? 'no data' : `${formatAmount(r.amount)} ${r.unit}`}</span>
            <span className={`text-right tabular-nums ${r.overUl ? 'text-danger' : ''}`}>{r.fraction === null ? '-' : formatPct(r.fraction)}</span>
          </li>
        ))}
      </ul>
      {rows.length > TOP && (
        <button onClick={() => setAll(!all)} className="mt-3 text-sm text-accent">{all ? 'Show fewer' : `Show all ${rows.length}`}</button>
      )}
    </section>
  );
}
```

`src/components/FoodActions.tsx`:
```tsx
'use client';
import { useEffect } from 'react';
import { parseSavedList, pushRecent, readStore, toggleSaved, useStore, writeStore } from '@/lib/store';

export function FoodActions({ id, name }: { id: string; name: string }) {
  const [favs, setFavs] = useStore('favourites', parseSavedList);
  const [compare, setCompare] = useStore('compare', parseSavedList);
  useEffect(() => { writeStore('recents', pushRecent(readStore('recents', parseSavedList), { id, name })); }, [id, name]);
  const isFav = favs.some((f) => f.id === id);
  const inCompare = compare.some((f) => f.id === id);
  const btn = 'rounded-md border border-line px-3 py-1.5 text-sm hover:border-accent';
  return (
    <div className="flex gap-2">
      <button className={btn} onClick={() => setFavs(toggleSaved(favs, { id, name }))}>{isFav ? '★ Favourite' : '☆ Favourite'}</button>
      <button className={btn} onClick={() => setCompare(toggleSaved(compare, { id, name }, 4))}>{inCompare ? '✓ In compare' : '+ Compare'}</button>
    </div>
  );
}
```

`src/components/FoodView.tsx`:
```tsx
'use client';
import { useMemo, useState } from 'react';
import { formatAmount } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { parseProfile } from '@/lib/profile';
import { amountsFor } from '@/lib/serving';
import { useStore } from '@/lib/store';
import type { FoodDetail } from '@/lib/types';
import { warningsFor } from '@/lib/warnings';
import { MacroCard } from './MacroCard';
import { MicroList } from './MicroList';
import { buildMicroRows } from './micro-rows';
import { ServingPicker } from './ServingPicker';

export function FoodView({ food }: { food: FoodDetail }) {
  const [profile] = useStore('profile', parseProfile);
  const initial = food.portions.find((p) => p.isDefault) ?? { label: '100 g', grams: 100 };
  const [grams, setGrams] = useState(initial.grams);
  const amounts = useMemo(() => amountsFor(food.nutrients, grams), [food, grams]);
  const warnings = useMemo(() => warningsFor(amounts, targetsFor(profile)), [amounts, profile]);
  const rows = useMemo(() => buildMicroRows(food, grams, profile), [food, grams, profile]);
  const raw = food.nutrients.filter((n) => n.key.startsWith('raw:'));
  return (
    <div className="space-y-6">
      <ServingPicker portions={food.portions} grams={grams} onChange={(g) => setGrams(g)} />
      <MacroCard amounts={amounts} warnings={warnings} />
      <MicroList rows={rows} />
      {raw.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Other components ({raw.length})</summary>
          <ul className="mt-2 grid grid-cols-2 gap-x-8 gap-y-1">
            {raw.map((n) => (
              <li key={n.key} className="flex justify-between"><span className="truncate">{n.key.slice(4)}</span><span className="tabular-nums text-muted">{formatAmount((n.per100 * grams) / 100)}</span></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
```

`src/app/food/[id]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { Badge } from '@/components/Badge';
import { FoodActions } from '@/components/FoodActions';
import { FoodView } from '@/components/FoodView';
import { getFood } from '@/lib/queries';

export default async function FoodPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const food = getFood(decodeURIComponent(id));
  if (!food) notFound();
  return (
    <article className="space-y-6">
      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{food.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge kind={food.source} label={food.chainName ?? undefined} />
            {food.category && <span>{food.category}</span>}
            {food.grade && <span title="Nutrient density grade (NRF9.3), A is most nutrient-dense per calorie" className="rounded bg-line px-1.5 font-semibold text-ink">Grade {food.grade}</span>}
          </div>
          {food.estimateRef && (
            <p className="mt-2 text-xs text-muted">Values marked estimated are borrowed from <a className="underline" href={`/food/${food.estimateRef.id}`}>{food.estimateRef.name}</a>.</p>
          )}
          {food.sourceUrl && <p className="mt-1 text-xs text-muted"><a className="underline" href={food.sourceUrl} target="_blank" rel="noreferrer">Source</a></p>}
        </div>
        <FoodActions id={food.id} name={food.name} />
      </header>
      <FoodView food={food} />
    </article>
  );
}
```

`src/app/food/[id]/not-found.tsx`:
```tsx
import Link from 'next/link';

export default function NotFound() {
  return <p className="text-muted">That food does not exist. <Link href="/" className="text-accent underline">Search again</Link>.</p>;
}
```

- [ ] **Step 4: Verify in the browser**

Run `npm run dev`; open `/food/kfc-au-wicked-wings`.
Expected: "1 wing (38 g)" selected, ~131 kcal, AU menu badge, micros list with "estimated" badges, switching to "3 wings" triples numbers, custom "abc" leaves numbers unchanged, `/food/nope` shows the not-found message.
Check the page is pixel-clean in light and dark mode (alignment of bar grid, no wrapped labels, no overflow at 1280px and 1024px widths).
Run `npm test && npm run lint` - Expected: PASS.

- [ ] **Step 5: Checkpoint** - ask the user whether to commit "feat: food page with serving picker, macros and ranked micros".

---

### Task 11: Profile page

**Files:**
- Create: `src/app/profile/page.tsx`, `src/components/ProfileForm.tsx`

**Interfaces:**
- Consumes: `Profile`, `parseProfile`, `useStore`, `orderMicros`, `targetsFor`, `NUTRIENT_BY_KEY`, `formatAmount`

- [ ] **Step 1: Implement**

`src/components/ProfileForm.tsx`:
```tsx
'use client';
import { formatAmount } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import { parseProfile, type Profile } from '@/lib/profile';
import { useStore } from '@/lib/store';

export function ProfileForm() {
  const [profile, setProfile] = useStore('profile', parseProfile);
  const update = (patch: Partial<Profile>) => setProfile(parseProfile({ ...profile, ...patch }));
  const targets = targetsFor(profile);
  const field = 'rounded-md border border-line bg-surface px-3 py-2';
  return (
    <div className="grid grid-cols-[20rem_1fr] gap-10">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <label className="block">
          <span className="text-sm text-muted">Age</span>
          <input type="number" min={14} max={100} aria-label="Age" defaultValue={profile.age} key={profile.age}
            onBlur={(e) => update({ age: Number(e.target.value) })} className={`mt-1 block w-full ${field}`} />
        </label>
        <label className="block">
          <span className="text-sm text-muted">Sex</span>
          <select aria-label="Sex" value={profile.sex} onChange={(e) => update({ sex: e.target.value as Profile['sex'] })} className={`mt-1 block w-full ${field}`}>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </label>
        {profile.sex === 'female' && (
          <label className="block">
            <span className="text-sm text-muted">Life stage</span>
            <select aria-label="Life stage" value={profile.lifeStage} onChange={(e) => update({ lifeStage: e.target.value as Profile['lifeStage'] })} className={`mt-1 block w-full ${field}`}>
              <option value="none">Not pregnant or breastfeeding</option>
              <option value="pregnant">Pregnant</option>
              <option value="breastfeeding">Breastfeeding</option>
            </select>
          </label>
        )}
        <label className="block">
          <span className="text-sm text-muted">Diet</span>
          <select aria-label="Diet" value={profile.diet} onChange={(e) => update({ diet: e.target.value as Profile['diet'] })} className={`mt-1 block w-full ${field}`}>
            <option value="omnivore">Eats meat</option>
            <option value="vegetarian">Vegetarian</option>
            <option value="vegan">Vegan</option>
          </select>
        </label>
        <p className="text-xs text-muted">Saved on this computer only. Targets: NHMRC Nutrient Reference Values for Australia and New Zealand.</p>
      </form>
      <section>
        <h2 className="mb-3 text-sm font-medium text-muted">Your vitamin & mineral order and daily targets</h2>
        <ol className="columns-2 gap-8 text-sm" data-testid="profile-order">
          {orderMicros(profile).map((k, i) => (
            <li key={k} className="flex justify-between py-0.5">
              <span><span className="mr-2 inline-block w-5 text-right text-muted">{i + 1}</span>{NUTRIENT_BY_KEY[k].name}</span>
              <span className="tabular-nums text-muted">{formatAmount(targets[k]!.amount)} {NUTRIENT_BY_KEY[k].unit}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
```

`src/app/profile/page.tsx`:
```tsx
import { ProfileForm } from '@/components/ProfileForm';

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Your profile</h1>
      <ProfileForm />
    </div>
  );
}
```

- [ ] **Step 2: Verify in the browser**

Open `/profile`, choose Female, age 30.
Expected: Iron jumps to #1 with 18 mg; switch Diet to Vegan, B12 becomes #1; switch Sex to Male, life stage selector disappears; reload, settings persist; open a food page, ordering follows.
Run `npm run lint` - Expected: clean.

- [ ] **Step 3: Checkpoint** - ask the user whether to commit "feat: profile page".

---

### Task 12: Compare page

**Files:**
- Create: `src/app/compare/page.tsx`, `src/components/CompareView.tsx`, `src/components/CompareLoader.tsx`

**Interfaces:**
- Consumes: `getFoods`, `bestIndex`, `LOWER_IS_BETTER`, `targetsFor`, `orderMicros`, `amountsFor`, `useStore`, `parseSavedList`, `toggleSaved`

Compare uses `?ids=a,b,c` in the URL (shareable, server-rendered); `CompareLoader` redirects from the localStorage compare list when the URL has no ids.

- [ ] **Step 1: Implement**

`src/components/CompareLoader.tsx`:
```tsx
'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { parseSavedList, readStore } from '@/lib/store';

export function CompareLoader() {
  const router = useRouter();
  useEffect(() => {
    const ids = readStore('compare', parseSavedList).map((f) => f.id);
    if (ids.length) router.replace(`/compare?ids=${ids.map(encodeURIComponent).join(',')}`);
  }, [router]);
  return <p className="text-muted">Add foods with "+ Compare" on any food page (up to 4).</p>;
}
```

`src/components/CompareView.tsx`:
```tsx
'use client';
import Link from 'next/link';
import { useState } from 'react';
import { bestIndex, LOWER_IS_BETTER } from '@/lib/compare';
import { formatAmount, formatPct } from '@/lib/format';
import { targetsFor } from '@/lib/nrv';
import { NUTRIENT_BY_KEY, type NutrientKey } from '@/lib/nutrients';
import { orderMicros } from '@/lib/priority';
import { parseProfile } from '@/lib/profile';
import { amountsFor } from '@/lib/serving';
import { parseSavedList, toggleSaved, useStore } from '@/lib/store';
import type { FoodDetail } from '@/lib/types';

const MACROS: NutrientKey[] = ['energy_kj', 'protein', 'carbs', 'fat', 'sat_fat', 'sugars', 'fibre', 'sodium'];

export function CompareView({ foods }: { foods: FoodDetail[] }) {
  const [profile] = useStore('profile', parseProfile);
  const [compare, setCompare] = useStore('compare', parseSavedList);
  const [mode, setMode] = useState<'100g' | 'serve'>('100g');
  const targets = targetsFor(profile);
  const grams = foods.map((f) => (mode === 'serve' ? f.portions.find((p) => p.isDefault)?.grams ?? 100 : 100));
  const amounts = foods.map((f, i) => amountsFor(f.nutrients, grams[i]));
  const keys = [...MACROS, ...orderMicros(profile)];

  return (
    <div className="space-y-4">
      <div className="flex gap-2 text-sm">
        {(['100g', 'serve'] as const).map((m) => (
          <button key={m} onClick={() => setMode(m)} className={`rounded-md border px-3 py-1.5 ${mode === m ? 'border-accent text-accent' : 'border-line text-muted'}`}>
            {m === '100g' ? 'Per 100 g' : 'Per default serve'}
          </button>
        ))}
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left align-bottom">
            <th className="py-2 font-normal text-muted">Nutrient</th>
            {foods.map((f, i) => (
              <th key={f.id} className="py-2 text-right font-medium">
                <Link href={`/food/${f.id}`} className="hover:underline">{f.name}</Link>
                <div className="text-xs font-normal text-muted">{mode === 'serve' ? `${formatAmount(grams[i])} g` : '100 g'}</div>
                <button className="text-xs font-normal text-muted hover:text-danger" onClick={() => setCompare(toggleSaved(compare, { id: f.id, name: f.name }))}>remove</button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const values = amounts.map((a) => a[k] ?? null);
            const best = bestIndex(values, LOWER_IS_BETTER.has(k) ? 'lower' : 'higher');
            const def = NUTRIENT_BY_KEY[k];
            return (
              <tr key={k} className="border-b border-line/60">
                <td className="py-1.5">{def.name}</td>
                {values.map((v, i) => (
                  <td key={i} className={`py-1.5 text-right tabular-nums ${best === i ? 'font-semibold text-accent' : ''}`}>
                    {v === null ? '-' : `${formatAmount(v)} ${def.unit}`}
                    {v !== null && targets[k] && targets[k]!.kind !== 'limit' && <span className="ml-2 text-xs text-muted">{formatPct(v / targets[k]!.amount)}</span>}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
```

`src/app/compare/page.tsx`:
```tsx
import { CompareLoader } from '@/components/CompareLoader';
import { CompareView } from '@/components/CompareView';
import { getFoods } from '@/lib/queries';

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const { ids } = await searchParams;
  const foods = ids ? getFoods(ids.split(',').filter(Boolean).slice(0, 4)) : [];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Compare</h1>
      {foods.length ? <CompareView foods={foods} /> : <CompareLoader />}
    </div>
  );
}
```

- [ ] **Step 2: Verify in the browser**

Add Wicked Wings, McDonald's AU Cheeseburger and AFCD chicken breast to compare; open `/compare`.
Expected: redirect to `?ids=...`, three columns, best per row in accent colour, missing values "-" never highlighted, "Per default serve" switches grams, remove works. Check alignment in light and dark.

- [ ] **Step 3: Checkpoint** - ask the user whether to commit "feat: compare page".

---

### Task 13: Chains pages

**Files:**
- Create: `src/app/chains/page.tsx`, `src/app/chains/[slug]/page.tsx`

**Interfaces:**
- Consumes: `listChains`, `getChain`, `FoodRow`

- [ ] **Step 1: Implement**

`src/app/chains/page.tsx`:
```tsx
import Link from 'next/link';
import { listChains } from '@/lib/queries';

export default function ChainsPage() {
  const chains = listChains();
  const section = (region: 'au' | 'us', title: string, note: string) => (
    <section>
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <p className="mb-3 text-xs text-muted">{note}</p>
      <div className="grid grid-cols-3 gap-3">
        {chains.filter((c) => c.region === region).map((c) => (
          <Link key={c.slug} href={`/chains/${c.slug}`} className="rounded-lg border border-line bg-surface px-4 py-3 hover:border-accent">
            <div className="font-medium">{c.name}</div>
            <div className="text-xs text-muted">{c.count} items</div>
          </Link>
        ))}
      </div>
    </section>
  );
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">Fast food</h1>
      {section('au', 'Australian menus', 'Macros from published figures; vitamins and minerals estimated from a similar food.')}
      {section('us', 'US menus (USDA)', 'Fully analysed US recipes. Australian versions may differ.')}
    </div>
  );
}
```

`src/app/chains/[slug]/page.tsx`:
```tsx
import { notFound } from 'next/navigation';
import { FoodRow } from '@/components/FoodRow';
import { getChain } from '@/lib/queries';

export default async function ChainPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const chain = getChain(slug);
  if (!chain) notFound();
  const groups = Map.groupBy(chain.items, (i) => i.category ?? 'Other');
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">{chain.name}</h1>
      {[...groups].map(([cat, items]) => (
        <section key={cat}>
          <h2 className="mb-1 text-sm font-medium text-muted">{cat}</h2>
          <div className="divide-y divide-line">{items.map((f) => <FoodRow key={f.id} food={f} />)}</div>
        </section>
      ))}
    </div>
  );
}
```

`Map.groupBy` needs `"lib": ["ES2024"]` or newer in `tsconfig.json` `compilerOptions.lib`; set `"lib": ["dom", "dom.iterable", "esnext"]` (create-next-app default includes `esnext`).

- [ ] **Step 2: Verify in the browser**

Open `/chains` then KFC.
Expected: 6 AU chain cards and the US cards; KFC page grouped by category with kcal per serve.
`/chains/nope` returns the default 404.

- [ ] **Step 3: Checkpoint** - ask the user whether to commit "feat: chain browsing".

---

### Task 14: "High in X" finder

**Files:**
- Create: `src/app/finder/page.tsx`, `src/components/FinderForm.tsx`

**Interfaces:**
- Consumes: `findHigh`, `Basis`, `MICRO_KEYS`, `NUTRIENT_BY_KEY`, `isNutrientKey`, `formatAmount`, `Badge`

- [ ] **Step 1: Implement**

`src/components/FinderForm.tsx`:
```tsx
'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { NUTRIENTS } from '@/lib/nutrients';

export function FinderForm() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v); else next.delete(k);
    router.replace(`${path}?${next}`);
  };
  const field = 'rounded-md border border-line bg-surface px-3 py-2 text-sm';
  return (
    <div className="flex flex-wrap gap-3">
      <select aria-label="Nutrient" className={field} value={sp.get('n') ?? 'iron'} onChange={(e) => set('n', e.target.value)}>
        {NUTRIENTS.filter((n) => n.key !== 'energy_kj').map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
      </select>
      <select aria-label="Basis" className={field} value={sp.get('b') ?? '100kcal'} onChange={(e) => set('b', e.target.value)}>
        <option value="100kcal">per 100 kcal</option>
        <option value="100g">per 100 g</option>
        <option value="serve">per serve</option>
      </select>
      <select aria-label="Kind" className={field} value={sp.get('k') ?? ''} onChange={(e) => set('k', e.target.value)}>
        <option value="">All foods</option>
        <option value="ingredient">Ingredients</option>
        <option value="dish">Dishes</option>
        <option value="fast_food">Fast food</option>
      </select>
      <select aria-label="Region" className={field} value={sp.get('r') ?? 'au'} onChange={(e) => set('r', e.target.value)}>
        <option value="au">Australian data</option>
        <option value="us">US data</option>
        <option value="all">Both</option>
      </select>
    </div>
  );
}
```

`src/app/finder/page.tsx`:
```tsx
import Link from 'next/link';
import { Suspense } from 'react';
import { Badge } from '@/components/Badge';
import { FinderForm } from '@/components/FinderForm';
import { formatAmount } from '@/lib/format';
import { isNutrientKey, NUTRIENT_BY_KEY } from '@/lib/nutrients';
import { findHigh, type Basis } from '@/lib/queries';
import type { FoodKind, Region } from '@/lib/types';

const BASES: Basis[] = ['100kcal', '100g', 'serve'];
const KINDS: FoodKind[] = ['ingredient', 'dish', 'fast_food'];

export default async function FinderPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const key = sp.n && isNutrientKey(sp.n) && sp.n !== 'energy_kj' ? sp.n : 'iron';
  const basis = BASES.includes(sp.b as Basis) ? (sp.b as Basis) : '100kcal';
  const kind = KINDS.includes(sp.k as FoodKind) ? (sp.k as FoodKind) : undefined;
  const region: Region | undefined = sp.r === 'all' ? undefined : sp.r === 'us' ? 'us' : 'au';
  const rows = findHigh({ key, basis, kind, region });
  const def = NUTRIENT_BY_KEY[key];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Foods highest in {def.name.toLowerCase()}</h1>
      <Suspense><FinderForm /></Suspense>
      <ol className="divide-y divide-line" data-testid="finder-results">
        {rows.map((r, i) => (
          <li key={r.food.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="w-6 text-right text-muted">{i + 1}</span>
            <Link href={`/food/${r.food.id}`} className="min-w-0 flex-1 truncate hover:underline">{r.food.name}</Link>
            {r.quality !== 'measured' && <Badge kind={r.quality} />}
            <span className="w-32 text-right tabular-nums">{formatAmount(r.value)} {def.unit}</span>
          </li>
        ))}
      </ol>
      {rows.length === 0 && <p className="text-muted">No foods have data for this nutrient with these filters.</p>}
    </div>
  );
}
```

- [ ] **Step 2: Verify in the browser**

Open `/finder`.
Expected: iron per 100 kcal, Australian data: spinach/liver/seaweed-type foods near the top, no zero-energy foods; switching nutrient/basis/kind updates the URL and list; `?n=bogus&b=x` falls back to iron per 100 kcal without error.

- [ ] **Step 3: Checkpoint** - ask the user whether to commit "feat: high-in-X finder".

---

### Task 15: End-to-end tests and polish

**Files:**
- Create: `e2e/lookup.spec.ts`

- [ ] **Step 1: Write the E2E tests**

`e2e/lookup.spec.ts`:
```ts
import { expect, test } from '@playwright/test';

test('search -> food page -> change serve rescales, estimated badges visible', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('wicked wings');
  await page.getByTestId('results').getByRole('link', { name: /Wicked Wings/ }).first().click();
  await expect(page).toHaveURL(/\/food\/kfc-au-wicked-wings/);
  await expect(page.getByText('131', { exact: true })).toBeVisible();
  await page.getByLabel('Serving').selectOption({ label: '3 wings (114 g)' });
  await expect(page.getByText('393', { exact: true })).toBeVisible();
  await expect(page.getByTestId('micros').getByText('estimated').first()).toBeVisible();
});

test('invalid custom grams are ignored', async ({ page }) => {
  await page.goto('/food/kfc-au-wicked-wings');
  await page.getByLabel('Custom grams').fill('abc');
  await expect(page.getByText('131', { exact: true })).toBeVisible();
  await expect(page.getByText('NaN')).toHaveCount(0);
});

test('profile change reorders micros on the food page', async ({ page }) => {
  await page.goto('/profile');
  await page.getByLabel('Sex').selectOption('female');
  await page.getByLabel('Age').fill('30');
  await page.getByLabel('Age').blur();
  await expect(page.getByTestId('profile-order').locator('li').first()).toContainText('Iron');
  await page.goto('/food/fsanz-F008761');
  await expect(page.getByTestId('micros').locator('li').first()).toContainText('Iron');
});

test('corrupt stored profile falls back to defaults', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('food:profile', '{broken'));
  await page.goto('/food/fsanz-F008761');
  await expect(page.getByTestId('micros').locator('li')).toHaveCount(12);
});

test('compare three foods', async ({ page }) => {
  for (const id of ['kfc-au-wicked-wings', 'mcdonalds-au-cheeseburger', 'fsanz-F008761']) {
    await page.goto(`/food/${id}`);
    await page.getByRole('button', { name: '+ Compare' }).click();
  }
  await page.goto('/compare');
  await expect(page).toHaveURL(/ids=/);
  await expect(page.locator('thead th')).toHaveCount(4);
});

test('finder iron per 100 kcal', async ({ page }) => {
  await page.goto('/finder?n=iron&b=100kcal');
  await expect(page.getByTestId('finder-results').locator('li')).toHaveCount(50);
});

test('punctuation-only search shows no results, no error', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Search foods').fill('"*');
  await expect(page.getByText(/No foods match/)).toBeVisible();
});
```

- [ ] **Step 2: Run**

Run: `npm run test:e2e` - Expected: 7 passed. Fix the product (not the test) for any failure, unless the test assumption is demonstrably wrong.

- [ ] **Step 3: Full verification**

Run, in order: `npm run import`, `npm test`, `npm run test:data`, `npm run lint`, `npm run build`, `npm run test:e2e` - Expected: all green, zero lint warnings.
Then `npm run dev` and walk every page (`/`, a food page for each source type, `/profile`, `/compare`, `/chains`, a chain, `/finder`) in light and dark mode at 1280px and 1024px; fix any misalignment, truncation, overflow or contrast issue found.

- [ ] **Step 4: Checkpoint** - ask the user whether to commit "test: end-to-end coverage and UI polish".

# Food Nutrient Lookup - Design + Implementation Plan

## Context

The user wants a local desktop web app to quickly look up the nutrition of any ingredient, Australian fast-food item (KFC Wicked Wings, Macca's cheeseburger) or common dish.
Main use is quick lookups, not intake tracking.
Vitamins/minerals must be practical: ranked "most essential for me" from a personal profile, shown as % of the user's own Australian NRV targets.
Folder `/Users/d.beniga/Documents/Repos/food` is empty and not a git repo.

Decisions made with the user:
- Quick-lookup app, desktop, local only (`npm run dev`), no accounts.
- Ranking driven by a personal profile (age, sex, pregnant/breastfeeding, vegetarian/vegan).
- Fast food: official AU figures where published, vitamins/minerals estimated from a matched reference food, clearly badged "estimated".
- Approach A: Next.js + TypeScript + local SQLite (FTS5), data imported once by scripts.
- v1 features: search, food page, serving sizes, compare, browse by chain, "High in X" finder, favourites & recents, nutrient density score, upper-limit / high-in warnings.
- Out of v1: meal/recipe builder, tracking, accounts, mobile/PWA.

## Data sources

| Source | Use | Licence / notes |
|---|---|---|
| AFCD Release 3 (FSANZ) Excel: Food Details, Nutrient profiles, Nutrient details, Food group info | Primary ingredients, ~1,588 foods, up to 268 nutrients | (c) FSANZ, personal local use; check copyright page before any public hosting |
| AUSNUT 2023 (FSANZ) food details, nutrient profiles, measures | Dishes and takeaway-style foods (3,741 foods, ~58 nutrients), serve measures; merged with AFCD by Public Food Key (1,201 shared) | (c) FSANZ |
| USDA FoodData Central SR Legacy (bulk CSV) | Gap filler and US chain items (McDonald's, KFC, etc.) with full micros; estimate references | Public domain (CC0) |
| Curated `data/chains/*.json` | AU chain menus (KFC AU, McDonald's AU, Hungry Jack's, Subway AU, Guzman y Gomez, Domino's AU) | Official chain sites block automated fetching, so values come from the official site via a browser (`official`) or CalorieKing AU (`reported`); each item has serve g, macros/sodium, `source_url`, `estimate_from` |

Raw downloads go to `data/raw/` (gitignored); a `scripts/fetch-data.ts` downloads them with pinned URLs.

## Architecture

```
data/raw/*            downloaded source files (gitignored)
data/chains/*.json    curated AU chain menus
src/lib/nrv.ts        ANZ NRVs: RDI/AI + UL by age/sex/life-stage
src/lib/priority.ts   per-profile priority weights (from AHS inadequacy prevalence)
scripts/import-*.ts   one idempotent importer per source -> data/food.db
src/lib/nutrients.ts  canonical nutrient registry (~35 keys, unit, group, source code maps)
src/lib/db.ts         better-sqlite3 connection + typed queries
src/lib/serving.ts    per-100g -> serve scaling
src/lib/profile.ts    targets + ordering for a profile
src/lib/score.ts      NRF9.3 density score + grade
src/lib/warnings.ts   high-in / over-UL rules
src/app/...           Next.js App Router pages (server components query SQLite)
```

### Schema (SQLite)
- `foods(id, source, source_code, name, kind[ingredient|dish|fast_food], category, chain, estimate_ref_id)`
- `food_nutrients(food_id, key, per_100g, quality[measured|official|reported|estimated])`
- `portions(food_id, label, grams, is_default)`
- `foods_fts` FTS5 over name, category, chain (porter/unicode61 tokenizer, prefix index)

### Key logic
- **Canonical nutrients:** energy, protein, fat, sat fat, carbs, sugars, fibre, sodium, plus vitamins A, B1, B2, B3, B5, B6, B7, B9 (folate DFE), B12, C, D, E, K and minerals calcium, iron, magnesium, phosphorus, potassium, zinc, iodine, selenium, copper, manganese, chromium, molybdenum, plus omega-3 (ALA/EPA/DHA). Each has per-source code mappings and unit conversion. Unmapped source nutrients are stored under `raw:<code>` for "show all".
- **Fast-food estimation:** official values stored as `official`; for every missing canonical nutrient take `estimate_ref` per-100g value, stored as `estimated`. Serve grams from the official page.
- **Search ranking:** FTS5 bm25 + boosts: exact/prefix name match, AU sources over USDA, chain-name match for fast food ("kfc wings").
- **Profile targets:** look up NRV group by age/sex/life-stage; vegan/vegetarian adjust priority (B12, iron, zinc, calcium, omega-3, iodine up).
- **Ordering:** nutrient priority weight for profile desc; food page shows top 12 micros, rest collapsed.
- **NRF9.3:** sum of %DV (capped 100) for protein, fibre, vit A, C, E, Ca, Fe, Mg, K minus %MRV for sat fat, added/total sugar, sodium, per 100 kcal; mapped to A-E grade by quintile across all foods, computed at import against a fixed reference adult so grades do not depend on the viewer.
- **Warnings:** serve > 1/3 daily sodium / sat fat / sugar target -> "high in"; any nutrient over UL for the profile -> red flag.
- **Favourites / recents / profile:** browser localStorage (single local user), read via a small client hook; server pages receive profile via query param or client-side computation.

### Pages
- `/` search with live results (debounced route handler `/api/search`), favourites + recents.
- `/food/[id]` serving picker, macro card with split bar + warning chips, density grade, ranked micro bars (% of your target, estimated badges), show all, favourite, add to compare.
- `/compare?ids=` 2-4 columns, best value per row highlighted, shared serving mode.
- `/chains`, `/chains/[slug]` chain grid and menu by category.
- `/finder` nutrient select, per 100g / per serve / per 100 kcal, filters (kind, source).
- `/profile` form with live preview of nutrient order.
- Styling: Tailwind, desktop-first dense layout, light + dark.

## Implementation steps

0. After approval: `git init`, save this design as `docs/superpowers/specs/2026-10-17-food-nutrient-lookup-design.md` (ask before any commit).
1. Scaffold Next.js (TS, App Router, Tailwind), Vitest, Playwright, ESLint; `better-sqlite3`, `xlsx` (SheetJS), `csv-parse`.
2. `nutrients.ts` registry + unit conversions (TDD).
3. `scripts/fetch-data.ts` + schema migration + importers: AFCD, AUSNUT, USDA SR Legacy (with spot-check tests on known values, e.g. AFCD raw spinach iron, USDA McDonald's cheeseburger sodium).
4. Curated chain JSON for KFC AU and McDonald's AU first (incl. Wicked Wings, Cheeseburger), then other chains; importer with estimation.
5. `serving.ts`, `profile.ts` (+ `nrv.json`, `priority.json`), `score.ts`, `warnings.ts` (TDD).
6. Search API + FTS ranking; `/` page with favourites/recents.
7. `/food/[id]`, then `/profile`, `/compare`, `/chains`, `/finder`.
8. Polish pass on UI (pixel check in both themes), lint clean.

## Verification

- `npm run import` builds `data/food.db` from scratch with no errors; row counts logged per source.
- `npm test` (Vitest) green: mapping, scaling, NRV lookup, ordering, NRF9.3, warnings, importer spot-checks.
- `npx playwright test`: search "wicked wings" -> open -> switch to "3 wings" serve -> numbers rescale and "estimated" badges show; change profile to female 30 -> iron moves to the top; compare 3 foods; finder "iron per 100 kcal" returns liver/spinach-type foods near top.
- Manual run via `npm run dev`, visually check every page in light and dark mode.

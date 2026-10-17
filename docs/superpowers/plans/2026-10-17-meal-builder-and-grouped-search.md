# My Day Builder and Grouped Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user add many foods with quantities into meals of one working day and see combined macros/micros, and make search results digestible via sections and food families.

**Architecture:** Pure, unit-tested modules in `src/lib` (`day.ts` state model, `totals.ts` summing with missing-data tracking, `group.ts` search grouping) drive client components.
Day state lives in localStorage via the existing `useStore`; item nutrient data comes from a new `GET /api/foods?ids=` route backed by the existing `getFoods`.

**Tech Stack:** Next.js 16 (cacheComponents), React 19, better-sqlite3, Vitest, Playwright (all already installed).

**Spec:** `docs/superpowers/specs/2026-10-17-meal-builder-and-grouped-search-design.md`

## Global Constraints

- Never run `git commit` without the user's explicit permission.
- Never use the em dash character.
- Comments rare and short.
- Missing data is not zero: a nutrient missing for some items shows "at least" plus the count of items without data.
- Reuse existing pieces: `useStore`/`writeStore`/`readStore` (`src/lib/store.ts`), `amountsFor`/`scale`/`kcal` (`src/lib/serving.ts`), `MacroCard`, `MicroList`, `buildMicroRows`, `FoodRow`, `Badge`, `getFoods`.
- Client hooks that read the URL (`usePathname`, `useSearchParams`) must sit inside `<Suspense>` (cacheComponents).

## Review Focus

1. Corrupt or old `food:day` / `food:savedMeals` in localStorage (bad JSON, qty 0 or negative, missing portion, unknown meal ids) must parse to a valid day, dropping only bad items. Test in Task 1.
2. An item whose food no longer exists after a re-import must not crash My day; it shows "food not found" with a remove button and is excluded from totals. Test in Task 6 (E2E).
3. Quantity input that is empty, 0, negative or text must not change the stored quantity or show NaN. Test in Task 1 (`parseQty`) and Task 6 (E2E).
4. A nutrient present for only some items must show "at least" and never claim a complete total. Test in Task 2.
5. Grouping must never drop or duplicate a result: every input food appears exactly once across sections. Test in Task 3.

---

### Task 1: Day state model

**Files:** Create `src/lib/day.ts`; Test `src/lib/day.test.ts`

**Interfaces (Produces):**
- `type MealId = 'breakfast' | 'lunch' | 'dinner' | 'snacks'`, `MEALS: { id: MealId; name: string }[]`
- `interface ItemPortion { label: string; grams: number }`, `GRAMS_PORTION: ItemPortion = { label: 'g', grams: 1 }`
- `interface DayItem { uid: string; foodId: string; name: string; qty: number; portion: ItemPortion }`
- `type Day = Record<MealId, DayItem[]>`, `interface SavedMeal { id: string; name: string; items: DayItem[] }`
- `emptyDay(): Day`, `parseDay(raw: unknown): Day`, `parseSavedMeals(raw: unknown): SavedMeal[]`, `parseQty(input: string): number | null`
- `itemGrams(i: DayItem): number`, `dayItemCount(d: Day): number`, `mealForHour(h: number): MealId`
- `newItem(food: { id: string; name: string }, portion: ItemPortion, qty?: number, makeId?: () => string): DayItem`
- `addItem(d, meal, item): Day`, `updateItem(d, meal, uid, patch: { qty?: number; portion?: ItemPortion }): Day`, `removeItem(d, meal, uid): Day`
- `saveMeal(saved, name, items, makeId?): SavedMeal[]`, `addSavedMeal(d, meal, saved: SavedMeal, makeId?): Day`, `deleteSavedMeal(saved, id): SavedMeal[]`

- [ ] **Step 1: Failing tests** covering: `parseDay` of garbage -> empty day; keeps valid items, drops items with qty <= 0, non-finite qty, missing/zero portion grams, non-string ids, unknown meal keys ignored; `parseQty` (`'2'`->2, `'1.5'`->1.5, `''`/`'0'`/`'-1'`/`'abc'`/`'1e9'`->null, max 10000); `mealForHour` (7->breakfast, 12->lunch, 18->dinner, 22->snacks, 3->snacks); add/update/remove are immutable and target only the given meal and uid; `updateItem` ignores an invalid qty; `saveMeal` trims the name, ignores empty names and empty item lists, copies items; `addSavedMeal` appends copies with fresh uids; `itemGrams` of `{qty: 2, portion: {grams: 52}}` = 104; `dayItemCount`.
- [ ] **Step 2:** Run `npx vitest run src/lib/day.test.ts` - Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `day.ts` with pure functions; `parseQty` uses `/^\d+(\.\d+)?$/` and `0 < n <= 10000`; `mealForHour`: `h >= 5 && h < 11` breakfast, `< 15` lunch, `< 21` dinner (from 15), else snacks; `makeId` defaults to `() => crypto.randomUUID()`.
- [ ] **Step 4:** Run the test - Expected: PASS.

### Task 2: Totals and micro rows from amounts

**Files:** Create `src/lib/totals.ts`; Modify `src/components/micro-rows.ts`, `src/components/MicroList.tsx`; Test `src/lib/totals.test.ts`, `src/components/micro-rows.test.ts`

**Interfaces:**
- Consumes: `NutrientValue`, `isNutrientKey`, `scale`.
- Produces: `interface TotalsEntry { grams: number; nutrients: NutrientValue[] }`; `interface Totals { amounts: Partial<Record<NutrientKey, number>>; missing: Partial<Record<NutrientKey, number>>; qualities: Partial<Record<NutrientKey, Quality>> }`; `totalsFor(entries: TotalsEntry[]): Totals`; `microRowsFromAmounts(amounts, qualities, profile, missing?): MicroRow[]`; `MicroRow.missingCount: number`.

- [ ] **Step 1: Failing tests:** two entries (100 g of iron 2/100 g, 50 g of iron 4/100 g) -> iron 4; a key present in only one of three entries -> `missing[key] = 2`; a key in no entry -> absent from both `amounts` and `missing`; quality precedence estimated > reported > official > measured; raw keys ignored; `microRowsFromAmounts` carries `missingCount` and `buildMicroRows` still passes its existing tests.
- [ ] **Step 2:** Run - Expected: FAIL.
- [ ] **Step 3: Implement.** `buildMicroRows(food, grams, profile)` becomes `microRowsFromAmounts(amountsFor(food.nutrients, grams), qualitiesOf(food.nutrients), profile)`. `MicroList` shows `≥ 12 mg` and a muted `(2 items no data)` suffix when `missingCount > 0`.
- [ ] **Step 4:** Run `npm test` - Expected: all PASS.

### Task 3: Search grouping

**Files:** Create `src/lib/group.ts`; Test `src/lib/group.test.ts`

**Interfaces (Produces):**
```ts
type SectionKey = 'ingredients' | 'dishes' | 'fast_food' | 'us';
interface Chip { food: FoodSummary; label: string }
interface FamilyRow { label: string | null; chips: Chip[] }
interface Family { title: string; rows: FamilyRow[]; size: number }
type Entry = { type: 'family'; family: Family } | { type: 'food'; food: FoodSummary };
interface Section { key: SectionKey; title: string; entries: Entry[]; count: number }
function sectionOf(f: FoodSummary): SectionKey;
function splitName(name: string): { family: string; row: string | null; chip: string };
function groupResults(foods: FoodSummary[]): Section[];
```
- [ ] **Step 1: Failing tests:**
  - `splitName('Egg, chicken, whole, poached')` -> `{ family: 'Egg, chicken', row: 'whole', chip: 'poached' }`; `'Egg, chicken, scotch'` -> row null, chip 'scotch'; `'Kale, raw'` -> family 'Kale', chip 'raw'; `'Tofu'` -> family 'Tofu', chip 'Tofu'.
  - Egg fixture (AFCD/AUSNUT egg names, an eggplant, an omelette dish, a McMuffin chain item, a USDA egg): sections in order Ingredients, Dishes, Fast food, More from US data; "Egg, chicken" family has rows `whole` (chips raw, poached, hard-boiled) and `yolk`; a single-food family becomes a `food` entry.
  - Section order follows best rank: a fast-food-first result list puts Fast food first; US always last.
  - Every input id appears exactly once across all sections (Review Focus 5).
- [ ] **Step 2:** Run - Expected: FAIL.
- [ ] **Step 3: Implement** with insertion-ordered `Map`s so rank order is preserved.
- [ ] **Step 4:** Run - Expected: PASS.

### Task 4: API routes

**Files:** Create `src/app/api/foods/route.ts`; Modify `src/app/api/search/route.ts` (limit 120)

- [ ] **Step 1:** `GET /api/foods?ids=a,b` returns `getFoods(ids.slice(0, 100))` as JSON (unknown ids omitted); search route passes `limit 120`.
- [ ] **Step 2:** Verify with `curl` against the dev server: known + unknown id returns one item; `ids=` returns `[]`.

### Task 5: Grouped search UI, quick add, Add to My day on food page

**Files:** Create `src/components/SearchResults.tsx`, `src/components/QuickAdd.tsx`, `src/components/AddToDay.tsx`; Modify `src/components/SearchBox.tsx`, `src/components/FoodRow.tsx` (optional trailing `action` slot), `src/components/ServingPicker.tsx` (`onChange(grams, label)`), `src/components/FoodView.tsx`, `src/components/NavLinks.tsx` (My day link with count)

- [ ] **Step 1:** `SearchResults` renders `groupResults(foods)`: section headers with counts; families as a card (title, then each row: muted row label followed by chips; each chip links to `/food/[id]` and has a `QuickAdd`); single foods as `FoodRow` with `QuickAdd`; Dishes/Fast food show 5 entries then "Show all N"; US section collapsed behind "Show N from US data".
- [ ] **Step 2:** `QuickAdd({ food })`: button `+` (aria-label `Add <name> to My day`), adds `newItem(food, defaultPortion ?? {label:'100 g', grams:100})` to `mealForHour(new Date().getHours())`, shows "Added to Lunch" for 1.5 s.
- [ ] **Step 3:** `AddToDay({ food, grams, portionLabel })` on the food page: meal select (default by hour) + "Add to My day" button; uses the selected portion (`{label, grams}`, qty 1) or grams mode for custom grams.
- [ ] **Step 4:** Nav: "My day" link (`/day`) with item count.
- [ ] **Step 5:** Browser check: search "egg" in light/dark at 1280/1024 (no overflow, chips wrap cleanly), quick add confirmation, food page add.

### Task 6: My day page

**Files:** Create `src/app/day/page.tsx`, `src/components/day/DayView.tsx`, `MealCard.tsx`, `ItemRow.tsx`, `MealSearch.tsx`, `SavedMealsMenu.tsx`, `DayTotals.tsx`, `src/lib/useFoodDetails.ts`

- [ ] **Step 1:** `useFoodDetails(ids)` fetches `/api/foods` for ids not yet cached (module-level `Map` cache), returns `{ details: Map<string, FoodDetail>, loading }`.
- [ ] **Step 2:** `DayView`: reads `food:day` with `useStore('day', parseDay)`; renders four `MealCard`s and `DayTotals`; "Clear day" with confirm.
- [ ] **Step 3:** `MealCard`: header with meal name and kcal / P / C / F (from `totalsFor`); `ItemRow` per item; `MealSearch` (inline input -> `/api/search?q=` top 8 flat -> click adds default serve); "Save meal" (prompt-free inline name input) and `SavedMealsMenu` (list saved meals: add / delete).
- [ ] **Step 4:** `ItemRow`: name link, qty input (local draft committed via `parseQty` on blur/Enter, invalid restores), portion select (food portions + "g"), kcal for the item, remove; unknown food -> "Food not found" + remove, excluded from totals.
- [ ] **Step 5:** `DayTotals`: `MacroCard` with day amounts + qualities + warnings (warnings judged per day vs daily limit: use `warningsFor` with amounts scaled so "high" means over the full daily limit, i.e. pass targets with limits multiplied by 3), and `MicroList` from `microRowsFromAmounts` with missing counts; heading shows kcal of the day vs the 8700 kJ reference.
- [ ] **Step 6:** E2E (`e2e/day.spec.ts`): add poached egg from search quick add and toast shows; on food page add Big Mac to Lunch; on /day change egg qty to 2 -> egg kcal doubles and day total updates; qty "abc" keeps 2; save Breakfast as "Usual breakfast", clear day, add saved meal back -> items return; stale id in storage shows "Food not found" and totals still render; search "egg" shows the "Egg, chicken" family with "poached" chip.
- [ ] **Step 7:** Full verification: `npm test`, `npm run test:data`, `npm run lint`, `npx tsc --noEmit`, `npm run test:e2e`; screenshots of /day and search in light/dark at 1280 and 1024.

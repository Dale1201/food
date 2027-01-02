# Product decisions

Agreed with the user, and not visible from the code alone.

## Scope

- The main use is quick lookup, on an Android phone or on desktop, for one user with no accounts.
- The phone app and the desktop site are the same static build.
  Both query `food.db` on the device, so there is no server and the app works offline.
- Each device keeps its own profile, goals, favourites, saved meals, own foods, compare list and "My day".
  Nothing syncs between them, but a backup file from the Profile page can be restored on another device.
- Every push to `master` publishes the APK, food data included, as a public GitHub release.
  Only the newest 3 releases are kept, but every `build-*` git tag stays.
  FSANZ licenses its data under CC BY 4.0, so the credit on the Profile page has to stay.
  The same goes for the NHMRC credit for the daily targets.
- "My day" is one working day. Dated history was declined.
- Fast food is Australian menus only.
  US fast food is used during import to estimate Australian menu values, then dropped.
- Out of scope: recipe-per-serve splitting, barcode scanning, device sync.

## Text in the app

- Show text only when it is useful and not obvious from the screen around it.
  Do not explain what a page or field is for, or repeat a heading in a placeholder.

## Food names

- Australian foods show an everyday name, such as "Poached egg" for "Egg, chicken, whole, poached".
  The food's own page also shows the official name, and search matches both.
  US and fast food names stay as they are.
- `src/lib/plain-name.ts` makes the names at import, and `src/lib/plain-names-by-hand.ts` overrides the ones it cannot word well.
- Anything that changes the nutrition stays in the name: raw or cooked, skin and fat, added or no added salt, sugar or fat, reduced fat or salt, and added vitamins.
  Other details go, unless two foods would then look the same.
- Name a brand only when the source does. Otherwise say "style", as in "Bran sticks (All-Bran style)".
- Scores, photos, diets and tips read the official name, because their rules are written for its wording.

## Showing nutrient values

- Missing is not zero. Show an absent value as "-" or "no data", never as 0, and keep it out of "best" highlighting. Do not highlight an estimated value as best either. Mark a sum with missing parts "≥".
- Badge every value that is not `measured`: `official`, `label` (typed in from a packet), `reported` (third party) or `estimated`.
- List vitamins, minerals and omega-3 fats separately, each with the most important for the viewer's profile first and values with no data last.
- Show trans fat, added sugars, omega-6, cholesterol, caffeine, alcohol and water under "Other nutrients", always in that order and without a % of target.
- Estimated values for fast food scale with energy, except water.
  Water takes up what the scaled food leaves, because a lighter item holds more of it.
- The "High in" list leaves out foods that contain none of the chosen nutrient.
- Health scores and grades use a fixed reference adult, so they do not change with the viewer's profile.

## Food score

- Every food gets a score from 0 to 100, and a grade with fixed cutoffs at 80, 60, 40 and 20.
  The grade does not depend on which other foods are in the data.
- A food is scored on one usual serve, never per calorie or per 100 g.
  Scoring per calorie, as NRF9.3 did, puts watery vegetables above everything else.
- Serves come from the Australian Dietary Guidelines, with smaller ones for condiments, spreads and seasonings.
  Vegetables that are not leaves count as two serves (150 g).
- Treats, drinks and mixed dishes are compared at 600 kJ.
  A whole meal would look worse on sodium and better on vitamins only because it is bigger.
- Points come from vitamins and minerals (weighted by how often Australians fall short), protein, fibre, omega-3 and unsaturated fat.
  Saturated and trans fat, free sugars, sodium, alcohol and refined starch take points away.
- The type of food adds or removes points, because diet studies find effects that nutrients alone do not explain.
  They are calculated as -ln(hazard ratio of early death for one serve a day) times the quality of the evidence.
  Change a hazard ratio only when better evidence turns up, never to move a food to a grade.
- No food has an agreed grade.
  The ranges in `tests/data/score.test.ts` only catch broken serves and groups.
- Sources for the hazard ratios, scaled to the serve used here:
  - Vegetables, fruit, whole grains, nuts and evidence quality: Fadnes 2022, doi 10.1371/journal.pmed.1003889.
  - Processed meat: Schwingshackl 2017, PMID 28446499.
  - Red meat, 1.10 per daily serve: the same review. PURE found no clear link (PMID 33787869) and a 2022 review called the evidence weak (PMID 36216940), so the app uses half the effect.
  - Legumes, 0.94 per 50 g: Zargarzadeh 2023, PMID 36811595.
  - Yoghurt, 0.89 per 200 g: PMC12873575. Milk and cheese, 0.98 per 200 g: Fadnes 2022. Guo 2017 found no clear effect (PMID 28374228).
  - Fish, 0.92 per 100 g: PMC7490170. Only fatty fish clearly helps: PMID 35108375.
  - Eggs, 1.07 per daily egg: PMID 35711545. Another review found no difference between eating many and few (PMID 35396834), so the app uses half the effect.
  - Olive oil, 0.92 per 10 g: doi 10.1039/d4fo04161e.
  - Juice and potato have no clear effect, so only their nutrients count.
- The evidence is from observational studies, so the score is a guide and not a measurement.
  The balance between nutrients and food type is a judgement, as are the points for each nutrient.
- Shark, swordfish, marlin and other fish high in mercury, and liver (several times the daily limit of vitamin A), never get an A.
- "Healthiest foods overall" shows one row per food, and only foods that are eaten as they are.
  It has two views, because a varied list cannot also be a ranking.
  "Mixed" shows 50 foods with at most 8 from one type of food, and no rank numbers.
  Without that limit, the top is mostly kinds of fish and beans.
  "All by score" ranks every food, and its scores never go back up further down the list.
- A food with unknown sugars gets no score when added sugar is likely.
- Additives, how processed a food is and its glycaemic index are not in the source data, so they do not count.
- After changing a weight, run `npm run import` and `npm run test:data`.

## Food map

- The map has every Australian food that has a score and is eaten as it is.
  US foods would repeat them, and the vitamins of menu items are estimates.
- Its groups are in `src/lib/food-map-groups.ts`.
  They are what a shopper would call them, and are not the groups the score uses.
- "Typical" is the median of a group, so a few extreme foods do not move it.
- Amounts are for the same usual serve as the health score, as a % of the viewer's own daily targets.
- "Good source" uses the amounts for labels (Food Standards Code, Schedule 4): 10 g of protein, 4 g of fibre, 60 mg of fish omega-3, or a quarter of a day for vitamins and minerals.
  That day is the viewer's own and not the label's fixed one, so the text never disagrees with the tiles below it.
- Only nutrients that the source gives for every food are on the map, which leaves out vitamin K, biotin, pantothenic acid, copper, manganese, chromium and molybdenum.
- All clusters have the same size limit, because the number of foods in the data says nothing about how much to eat of them.
- "Mix and match" is for learning what fills which gap.
  It is separate from "My day", and nothing in it is saved except in the link.

## Label photos

- A food can be added from a photo of its Nutrition Information Panel, or from a screenshot of a shop's page.
  Adding from a link was rejected: a static site cannot read another site's page, and every shop lays its page out differently.
- The photo is read on the device and is not saved with the food.
- The photo only fills in the form. The user checks it and saves.
- Leave a value blank when it could not be read.
  Mark it when the per serve and per 100 g columns do not agree, or when the label only says "less than".

## Descriptions and ingredients

- FSANZ describes some foods differently in AFCD and AUSNUT, and gives some of them different recipes.
  A food takes its description and recipe from the source its name and values come from, never from the other one.
- Ingredient amounts are what goes in before cooking, drying or soaking, scaled to the chosen serve.
  They can add up to more or less than the serve, and the note gives the change in weight.
- Recipes are FSANZ's standard ones, not a brand's or a shop's, and the page says so.
- Show no ingredients section when the source has no recipe.

## Energy and macro goals

- Goals are optional and cover energy, protein, carbohydrate and fat only.
  A goal that is not set is absent, never 0.
- "My day" shows goals above the meals, on an empty day too.
- When part of a total is missing, say "up to" what is left or "at least" what is over.
  A food that is no longer in the data counts as missing, because it was still eaten.
- Keep the wording and colours neutral: no praise, and no warning for going over.
- The energy estimate covers maintenance only (Mifflin-St Jeor times an activity factor), with no weight-loss advice or deficits.
  It becomes the goal only when the user presses the button, and height and weight are not saved.
- Do not offer the estimate under 18, in pregnancy or while breastfeeding.

## Search ranking

- If a ranking test fails, tune the bm25 weights or the region penalty in `searchFoods`, not the test.

## Serving drawings

- Drawings show how much a serving is; photos only identify a type of food, one per type.
- Word every size as "about", use Australian measures (20 mL tablespoon, 250 mL cup), and draw nothing when the data cannot support a size.
- Objects in a drawing share one scale, except counted pieces.

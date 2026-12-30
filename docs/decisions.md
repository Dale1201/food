# Product decisions

Agreed with the user, and not visible from the code alone.

## Scope

- The main use is quick lookup, on an Android phone or on desktop, for one user with no accounts.
- The phone app and the desktop site are the same static build.
  Both query `food.db` on the device, so there is no server and the app works offline.
- Each device keeps its own profile, goals, favourites, saved meals, own foods, compare list and "My day".
  Nothing syncs between them, but a backup file from the Profile page can be restored on another device.
- Every push to `master` publishes the APK, food data included, as a public GitHub release.
  FSANZ licenses its data under CC BY 4.0, so the credit on the Profile page has to stay.
  The same goes for the NHMRC credit for the daily targets.
- "My day" is one working day. Dated history was declined.
- Fast food is Australian menus only.
  US fast food is used during import to estimate Australian menu values, then dropped.
- Out of scope: recipe-per-serve splitting, barcode scanning, device sync.

## Text in the app

- Show text only when it is useful and not obvious from the screen around it.
  Do not explain what a page or field is for, or repeat a heading in a placeholder.

## Showing nutrient values

- Missing is not zero. Show an absent value as "-" or "no data", never as 0, and keep it out of "best" highlighting. Do not highlight an estimated value as best either. Mark a sum with missing parts "≥".
- Badge every value that is not `measured`: `official`, `label` (typed in from a packet), `reported` (third party) or `estimated`.
- List vitamins, minerals and omega-3 fats separately, each with the most important for the viewer's profile first and values with no data last.
- Show trans fat, added sugars, omega-6, cholesterol, caffeine, alcohol and water under "Other nutrients", always in that order and without a % of target.
- Estimated values for fast food scale with energy, except water.
  Water takes up what the scaled food leaves, because a lighter item holds more of it.
- The "High in" list leaves out foods that contain none of the chosen nutrient.
- Density grades use a fixed reference adult, so they do not change with the viewer's profile.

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

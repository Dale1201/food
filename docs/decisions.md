# Product decisions

Agreed with the user, and not visible from the code alone.

## Scope

- The main use is quick lookup, on an Android phone or on desktop, for one user with no accounts.
- The phone app and the desktop site are the same static build.
  Both query `food.db` on the device, so there is no server and the app works offline.
- Each device keeps its own profile, favourites, compare list and "My day". Nothing syncs between them.
- Every push to `master` publishes the APK, food data included, as a public GitHub release.
  FSANZ licenses its data under CC BY 4.0, so the credit on the Profile page has to stay.
- "My day" is one working day. Dated history was declined.
- Fast food is Australian menus only.
  US fast food is used during import to estimate Australian menu values, then dropped.
- Out of scope: recipe-per-serve splitting, barcode scanning, device sync.

## Showing nutrient values

- Missing is not zero. Show an absent value as "-" or "no data", never as 0, and keep it out of "best" highlighting. Mark a sum with missing parts "≥".
- Badge every value that is not `measured`: `official`, `reported` (third party) or `estimated`.
- List vitamins, minerals and omega-3 fats separately, each with the most important for the viewer's profile first and values with no data last.
- Density grades use a fixed reference adult, so they do not change with the viewer's profile.

## Search ranking

- If a ranking test fails, tune the bm25 weights or the region penalty in `searchFoods`, not the test.

## Serving drawings

- Drawings show how much a serving is; photos will only identify a food, one per food type.
- Word every size as "about", use Australian measures (20 mL tablespoon, 250 mL cup), and draw nothing when the data cannot support a size.
- Objects in a drawing share one scale, except counted pieces.

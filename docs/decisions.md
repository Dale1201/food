# Product decisions

Agreed with the user, and not visible from the code alone.

## Scope

- The main use is quick lookup, on desktop, for one local user with no accounts.
- "My day" is one working day. Dated history was declined.
- Out of scope: recipe-per-serve splitting, barcode scanning, device sync, mobile/PWA.

## Showing nutrient values

- Missing is not zero. Show an absent value as "-" or "no data", never as 0, and keep it out of "best" highlighting. Mark a sum with missing parts "≥".
- Badge every value that is not `measured`: `official`, `reported` (third party) or `estimated`.
- Density grades use a fixed reference adult, so they do not change with the viewer's profile.

## Search ranking

- If a ranking test fails, tune the bm25 weights or the region penalty in `searchFoods`, not the test.

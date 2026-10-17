# My Day Builder and Grouped Search - Design

## Context

Two requests after using v1:
1. Add many ingredients with quantities and see total macros and micros.
2. Search results are overwhelming: "egg" returns 450+ matches as one flat list mixing egg types, preparations, eggplant, egg dishes and fast food.

Decisions made with the user:
- The builder covers both a single meal and a whole day: one working "My day" made of meals.
- One working day only (no dated history); meals can be saved by name and re-added; "Clear day" starts fresh.
- Search uses sections plus food families with preparation chips.
- Everything stays local (localStorage), no accounts.

## Grouped search

- The search API returns up to 120 ranked results (was 30).
- A pure function groups them into sections: Ingredients, Dishes, Fast food, More from US data.
  - Section of a food: `fast_food` kind -> Fast food; else US region -> More from US data; else `dish` kind -> Dishes; else Ingredients.
  - Sections are ordered by the rank of their best result, except More from US data, which is always last and starts collapsed.
- Ingredients are grouped into families using the FSANZ/USDA comma naming pattern:
  - A name with 3 or more comma segments: family = first two segments ("Egg, chicken"); the rest gives a row label (third segment, e.g. "whole") and a chip (remaining segments, e.g. "poached").
    When only one segment remains it becomes the chip and the row has no label ("Egg, chicken, scotch").
  - A name with 1-2 segments: family = first segment ("Kale"), chip = second segment or the full name.
  - A family with one food renders as a normal result row.
  - Families, rows and chips keep search rank order.
- Dishes and Fast food show the top 5 rows with "Show all N".
- Every row and chip offers a quick "+" that adds the food's default serve to My day (meal chosen by time of day) with a brief "Added to Lunch" confirmation.

## My day

- Stored in localStorage: `food:day` and `food:savedMeals`.
- A day has four meals: Breakfast, Lunch, Dinner, Snacks.
- An item is `{ uid, foodId, name, qty, portion: { label, grams } }`; item grams = `qty * portion.grams`.
  Grams mode is the portion `{ label: 'g', grams: 1 }` with `qty` = grams.
- Adding:
  - Food page: "Add to My day" with a meal picker, using the serving currently selected on the page.
  - Search "+" (default serve, meal by time of day: before 11:00 Breakfast, before 15:00 Lunch, before 21:00 Dinner, else Snacks).
  - On the My day page, an inline search inside each meal.
- Editing: quantity input and portion select (the food's portions plus grams); remove button.
- Saved meals: "Save meal" stores a named copy of a meal's items; "Add saved meal" appends its items to a meal; saved meals can be deleted.
- Totals:
  - Per meal: kcal, protein, carbs, fat.
  - Day: the existing macro card and ranked vitamin/mineral list against the profile's daily targets.
  - A nutrient missing for some items is summed from the items that have it and shown as "at least" with the count of items missing data.
  - Estimated values keep their "estimated" badge.
- Food details for items come from a new `GET /api/foods?ids=` endpoint.
- Nav shows "My day" with the item count.

## Out of scope

Dated history, recipe-per-serve splitting, barcode scanning, syncing between devices.

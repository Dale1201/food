# Curating chain menus

`npm run import` validates these files and `npm run test:data` checks the results.
These rules need judgment:

- Use only the chain's official Australian nutrition guide for new items, and mark it `official`. Do not add more from CalorieKing or another database: their terms are unchecked. Existing `third_party` items stay until the chain publishes a value that can be used.
- Read the site's terms first. Skip a chain that forbids reuse or automated access, or that blocks the fetch. Copy numbers only, not descriptions or images.
- Check that the stated energy matches 17 kJ/g protein, 37 kJ/g fat and 17 kJ/g carbs within 10%, and that the per-serve and per-100 g columns agree. Guides contain errors; leave out a row that fails. If only one value is plainly wrong, leave out that value and it is estimated instead.
- Sizes are `extra_portions` only when they are the same per 100 g. Otherwise make them separate items.
- If the serve weight is not published, use the matching USDA portion weight and set `serve_grams_estimated: true`.
- Point `estimate_from` at the closest real equivalent: the same chain's US item first, then a generic AFCD, AUSNUT or USDA food. Never borrow from a food with a different main ingredient, such as a chicken sub for a vegetarian one.

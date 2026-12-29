# Curating chain menus

`npm run import` validates these files and `npm run test:data` checks the results.
These rules need judgment:

- Prefer the chain's official Australian site, opened in a browser because the sites block automated fetching. Mark it `official`. Otherwise use CalorieKing AU and mark it `third_party`.
- If the serve weight is not published, use the matching USDA portion weight and set `serve_grams_estimated: true`.
- Point `estimate_from` at the closest real equivalent: the same chain's US item first, then a generic AFCD, AUSNUT or USDA food. Never borrow from a food with a different main ingredient, such as a chicken sub for a vegetarian one.

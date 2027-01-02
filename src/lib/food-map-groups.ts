import type { FoodGroup } from './food-group';

// The score compares meals at 600 kJ, so that a big plate does not look worse only because it is big.
const PART_OF_A_PLATE = 'Meals are compared in serves of 600 kJ, so a whole plate is often three or four serves.';

/** The groups on the food map. Examples are foods people buy, so the name alone never has to explain the group. */
export const MAP_GROUPS = {
  greens: { name: 'Greens', examples: 'Spinach, broccoli, cabbage, lettuce' },
  vegetables: { name: 'Other vegetables', examples: 'Carrot, tomato, pumpkin, mushrooms' },
  potatoes: { name: 'Potatoes', examples: 'Boiled, mashed, baked, hot chips' },
  fruit: { name: 'Fruit', examples: 'Apples, berries, oranges, dried and canned fruit' },
  legumes: { name: 'Beans, lentils and tofu', examples: 'Chickpeas, baked beans, tofu, meat alternatives' },
  nuts: { name: 'Nuts and seeds', examples: 'Almonds, peanut butter, chia, sunflower seeds' },
  wholegrains: { name: 'Whole grains', examples: 'Oats, brown rice, wholemeal bread, muesli' },
  refined: { name: 'White bread, rice and pasta', examples: 'White bread, white rice, pasta, corn flakes' },
  fish: { name: 'Fish', examples: 'Salmon, tuna, barramundi, sardines' },
  shellfish: { name: 'Shellfish', examples: 'Prawns, mussels, oysters, squid' },
  poultry: { name: 'Chicken and turkey', examples: 'Breast, thigh, wings, duck' },
  eggs: { name: 'Eggs', examples: 'Boiled, poached, fried, scrambled' },
  red_meat: { name: 'Red meat', examples: 'Beef, lamb, pork, kangaroo' },
  organ_meat: { name: 'Organ meats', examples: 'Liver, kidney, heart' },
  processed_meat: { name: 'Processed meat', examples: 'Bacon, ham, salami, sausages' },
  dairy: { name: 'Milk and cheese', examples: 'Milk, cheddar, feta, ricotta' },
  yoghurt: { name: 'Yoghurt', examples: 'Natural, Greek style, fruit yoghurt' },
  plant_milk: { name: 'Plant milk', examples: 'Soy, almond and oat milk, coconut yoghurt' },
  milk_drinks: { name: 'Milky drinks', examples: 'Lattes, flavoured milk, smoothies' },
  oils: { name: 'Oils and margarine', examples: 'Olive oil, canola oil, margarine' },
  butter: { name: 'Butter, cream and coconut', examples: 'Butter, ghee, cream, coconut milk' },
  meals: { name: 'Mixed meals', examples: 'Stir-fries, curries, soups, salads, sandwiches', note: PART_OF_A_PLATE },
  takeaway: { name: 'Burgers, pizza and pies', examples: 'Burgers, pizza, sausage rolls, nuggets', note: PART_OF_A_PLATE },
  snacks: { name: 'Salty snacks', examples: 'Potato chips, corn chips, popcorn' },
  sauces: { name: 'Sauces, dips and dressings', examples: 'Tomato sauce, mayonnaise, pesto, gravy' },
  baked: { name: 'Cakes, biscuits and bars', examples: 'Cake, biscuits, croissants, muesli bars' },
  desserts: { name: 'Ice cream and desserts', examples: 'Ice cream, custard, cheesecake, jelly' },
  sweets: { name: 'Sweets, honey and jam', examples: 'Chocolate, lollies, honey, jam' },
  juice: { name: 'Juice', examples: 'Orange juice, apple juice, vegetable juice' },
  soft_drinks: { name: 'Soft drinks and cordial', examples: 'Cola, lemonade, cordial, energy drinks' },
  alcohol: { name: 'Alcohol', examples: 'Beer, wine, cider, spirits' },
} as const satisfies Record<string, { name: string; examples: string; note?: string }>;

export type MapGroup = keyof typeof MAP_GROUPS;

const BY_FOOD_GROUP: Record<FoodGroup, MapGroup | null> = {
  vegetable: 'vegetables',
  potato: 'potatoes',
  fruit: 'fruit',
  sweetened_fruit: 'fruit',
  juice: 'juice',
  legume: 'legumes',
  nut: 'nuts',
  wholegrain: 'wholegrains',
  grain: 'refined',
  seafood: 'fish',
  poultry: 'poultry',
  egg: 'eggs',
  oil: 'oils',
  olive_oil: 'oils',
  dairy: 'dairy',
  yoghurt: 'yoghurt',
  plant_milk: 'plant_milk',
  sweetened_dairy: 'milk_drinks',
  red_meat: 'red_meat',
  processed_meat: 'processed_meat',
  seasoning: null,
};

/** Parts of a score group whose nutrients differ enough to stand alone. */
const SPLIT: [MapGroup, RegExp][] = [
  ['greens', /^(leaf vegetables|cabbage|broccoli)/i],
  ['shellfish', /crustacea|molluscs/i],
  ['organ_meat', /^(liver|kidney|other organ)/i],
  ['dairy', /^cheese/i],
];

/** FSANZ categories that the score has no group for. The first match counts. */
const BY_CATEGORY: [MapGroup | null, RegExp][] = [
  ['alcohol', /^(beers?|wines?|reduced alcohol|fortified wines|spirits|liqueurs|ciders?|cocktails|pre-mixed|perry|other alcoholic)/i],
  ['milk_drinks', /milkshakes|milk-based fruit drinks|beverage flavourings|prepared with milk|^milk, flavoured/i],
  ['soft_drinks', /^(soft drinks|cordial|fruit drinks|energy drinks|electrolyte|mixed tea|flavoured mineral waters|purchased packaged water|other beverages)/i],
  ['legumes', /meat substitutes|^legume and pulse/i],
  ['plant_milk', /milk substitute, yoghurt|^(cereal|legume|nut)[- ]based.*milk/i],
  ['dairy', /^cheese/i],
  ['nuts', /^mixed nuts/i],
  ['fish', /^fish and seafood products/i],
  ['desserts', /^(ice cream|frozen|dairy desserts|custard|other milk, cheese|sugar-based desserts|water ice|dairy milk substitute ice|egg dishes, sweet|mixed dishes where fruit)|cake-style desserts/i],
  ['sweets', /confectionery|^(chocolate|sugar$|honey|jams|sweet spreads|toppings|frostings)/i],
  ['baked', /^(cakes|sweet biscuits|sweet breads|sweet pastry|slices|muffins|scones|doughnuts|pancakes|pastry|muesli or|snack bar|nut-based bars|fruit-based bars|fruit bar|batters)/i],
  ['snacks', /^(potato crisps|corn chips|extruded|popcorn|other (crisps|snacks)|pretzels)/i],
  ['takeaway', /^(burgers|pizza|savoury pastry|fried bread|savoury filled|chicken$|mixtures of finfish)|crumbed|battered/i],
  ['sauces', /^(savoury (sauces|pastes)|gravies|mayonnaise|vinaigrette|dairy based dips|vegetable based dips|legume based dips|other dips|vegetable-based pickles|fruit-based pickles|vinegar)/i],
  ['butter', /^(butter|cream|dairy blend|animal-based solid|vegetable-based solid|other fats|coconut)/i],
  ['oils', /margarine|^(mono|poly)unsaturated/i],
  ['refined', /^(breads?|bread-based|english-style|grains|crumpets|breakfast cereal|porridge|pasta and noodles|filled pasta|instant noodles|savoury biscuits|rice and)/i],
  ['meals', /dishes|^(salads|sandwiches|soup|sushi|savoury dumplings|stuffed|organ|vegetables and sauce)/i],
];

/** The group a food goes in, or null when it has none, such as black coffee and spices. */
export function mapGroup(foodGroup: FoodGroup | null, category: string | null): MapGroup | null {
  const c = category ?? '';
  if (foodGroup) return SPLIT.find(([, pattern]) => pattern.test(c))?.[0] ?? BY_FOOD_GROUP[foodGroup];
  return BY_CATEGORY.find(([, pattern]) => pattern.test(c))?.[0] ?? null;
}

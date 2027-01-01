export type FoodGroup =
  | 'vegetable'
  | 'potato'
  | 'fruit'
  | 'sweetened_fruit'
  | 'juice'
  | 'legume'
  | 'nut'
  | 'wholegrain'
  | 'grain'
  | 'seafood'
  | 'poultry'
  | 'egg'
  | 'oil'
  | 'olive_oil'
  | 'dairy'
  | 'yoghurt'
  | 'plant_milk'
  | 'sweetened_dairy'
  | 'red_meat'
  | 'processed_meat'
  | 'seasoning';

const SWEETENED = /(?<!un)sweetened|syrup|(with|added|in|and) (honey|sugar)|candied|glac[eé]|chocolate/i;
const UNSWEETENED = /no (added )?sugar|without (added )?sugar|sugar[- ]free/i;
const BATTERED = /battered|breaded|crumbed|tempura/i;
const COATED = /battered|breaded|crumbed|coated|patt(y|ies)|nugget|sticks|imitation|surimi/i;

const MEAT = /^(beef|veal|lamb|pork|chicken|other poultry|poultry|feathered game|kangaroo|other mammalian game|ham$|bacon$)/i;
const RED_MEAT = /^(beef and veal|beef products|lamb|pork$|pork products|kangaroo|other mammalian game|wild harvested mammalian|liver|kidney|other organ meats)/i;
const PROCESSED_CATEGORY = /^(bacon|ham|frankfurts|sausages|fermented, comminuted|processed (deli|meat)|dried meats)/i;
const PROCESSED_NAME = /\b(bacon|ham|prosciutto|salami|jerky|cured|corned|sausages?|frankfurters?|pastrami|luncheon|deli)\b/i;
const CANNED_POULTRY = /^(chicken|turkey)\b.*\bcanned in water/i;
const FRESH_LEG = /pork, fresh/i;

const POULTRY = /^(chicken$|other poultry|poultry products|feathered game)/i;
const EGG = /^(eggs, |dairy and egg)/i;
const OIL = /^(mono|poly)unsaturated (oils|margarine)|^fats and oils/i;

const SEAFOOD = /^(fin fish, fresh|packed (fin fish|crustacea)|smoked fish|crustacea, fresh|molluscs, fresh|wild caught|eel|fish roe|finfish and shellfish|mixtures of finfish)/i;
const DAIRY = /^(milk, (cow|fluid|non-bovine|powder|evaporated|flavoured)|yoghurt|cheese, )/i;
const DAIRY_NAME = /^(milk|yogurt|cheese|buttermilk|kefir)\b/i;
const NOT_DAIRY = /substitute|imitation|human|cheese, cream|cream cheese|neufchatel|frozen|dessert|shake|milo/i;

const MILK_DRINK = /\b(flat white|latte|cappuccino|macchiato|piccolo|mocha|mochaccino|hot chocolate|(?<!\bprotein )(thick)?shake)\b/i;
const NOT_MILK_DRINK = /powder|dry|mix\b|fries|shaker|cake|muffin|biscuit|ice cream|soy|almond|oat|coconut|supplement|meal replacement|substitute|protein|bar\b|ensure|nutrition/i;
const PLANT_MILK_CATEGORY = /^(legume|cereal|nut|seed|other)[- ]?(based)? .*milk substitute|^milk substitute/i;
const PLANT_MILK_NAME = /\b(soy ?milk|almond milk|rice milk|oat milk)\b(?!.*\b(latte|cappuccino|flat white|made with|prepared with)\b)/i;
const MILK_PORRIDGE = /^porridge/i;

const FLAVOURED = /(?<!un)flavou?red|chocolate|vanilla|strawberry|fruit|berry|honey|caramel|coffee|condensed|(?<!un)sweetened/i;

const FRUIT = /^(apples|pears|oranges|lemons and limes|peaches and nectarines|berry fruit|dried vine fruit|preserved fruit|(other )?(citrus|pome|stone|dried) fruit|other fruit$|tropical and subtropical fruit|mixtures of two or more groups of fruit|wild harvested fruits|fruits and fruit juices)/i;
const JUICE = /^(fruit juices|vegetable juices|fruit and(\/or)? vegetable juice)/i;
const VEGETABLE =
  /^(leaf vegetables|stalk vegetables|cabbage|broccoli|carrots|tomato|mushrooms|onion|other (root |fruiting )?vegetables|peas and edible|beans$|pumpkin|squash|sweetcorn|sprouts|seaweeds|herbs, fresh|mixtures of two or more vegetables|wild harvested vegetables|vegetables and vegetable products)/i;
const LEGUME = /^(mature legumes|legume and pulse|tofu and tempeh|legume based dips|legumes and legume)/i;
const NUT = /^(peanuts?|other nuts|mixed nuts|seeds?\b|seed products|wild harvested nuts|nut and seed products)/i;
const GRAIN = /^(grains|cereal|rice and rice|breads?\b|flat breads|breakfast cereal|porridge|pasta and noodles|instant noodles|savoury biscuits|english-style|baked products)/i;
const WHOLE_GRAIN =
  /\bwhole[- ]?(wheat|meal|grain)|\bwhole\b|\bbrown\b.*\brice\b|\brice, brown|\b(oats?|oatmeal|quinoa|buckwheat|bulgur|burghul|barley|millet|amaranth|teff|triticale|spelt|sorghum|freekeh|wild rice|muesli)\b|mixed[- ]grain|multi-?grain|\bbran\b|wheat germ|\brye\b|^wheat, (hard|soft|durum)/i;
// Loaves and crackers named after rye, oats or bran are mostly white flour.
const MOSTLY_WHITE = /bread|bagel|\brolls?\b|\bbuns?\b|cracker|muffin|savoury|tortilla|wrap|pasta|noodle/i;
const TRULY_WHOLE = /whole[- ]?(wheat|meal|grain)|pumpernickel/i;
const REFINED = /^(bread|rolls?|bagels?|rice|pasta|noodles?|flour|wheat flour|couscous|porridge|semolina|cornmeal|polenta|breakfast cereal|english muffins|crackers?|biscuit, savoury)\b/i;
const NOT_WHOLE_GRAIN = /cookie|cake|muffin|biscuit, sweet|pie\b|milk|beverage|\bsweet\b|chocolate coat|\blight rye|flour, light/i;

const SEASONING_CATEGORY = /^(herbs|spices and herbs|tea powders|dry coffee powder)/i;
const CITRUS_PEEL = /^(lemon|orange|lime) peel/i;
const PRODUCE = /^(vegetables and veg|other (fruiting|root) vegetables|onion|seaweeds)/i;
const SEASONING_NAME =
  /^(chilli|garlic|ginger|parsley|chives|coriander|lemon grass|seaweed)\b|^peppers?, .*\b(hot|chil[ei]|jalapeno|serrano|hungarian|pasilla|ancho)\b/i;

/** Whether the name says that sugar was added. */
export const isSweetened = (name: string) => /\bhoney|glazed/i.test(name) || (SWEETENED.test(name) && !UNSWEETENED.test(name));

export const isBakedBeans = (name: string) => /baked beans|beans, baked/i.test(name);

/** The groups that evidence on diet and disease treats differently from what their nutrients alone suggest. */
export function foodGroup(category: string | null, name: string): FoodGroup | null {
  if (MILK_DRINK.test(name) && !NOT_MILK_DRINK.test(name)) return 'sweetened_dairy';
  if (!category) return null;
  const c = category;
  if (PLANT_MILK_CATEGORY.test(c) || PLANT_MILK_NAME.test(name)) return /powder|yogh?urt|cheese|cream|nog/i.test(name) ? null : 'plant_milk';
  if (MILK_PORRIDGE.test(c) && WHOLE_GRAIN.test(name)) return 'wholegrain';
  if (SEASONING_CATEGORY.test(c) || (PRODUCE.test(c) && SEASONING_NAME.test(name)) || CITRUS_PEEL.test(name)) return 'seasoning';
  if (CANNED_POULTRY.test(name)) return 'poultry';
  if (PROCESSED_CATEGORY.test(c) || (MEAT.test(c) && PROCESSED_NAME.test(name) && !FRESH_LEG.test(name))) return 'processed_meat';
  if (RED_MEAT.test(c) && !/dishes|crumbed/i.test(c)) return 'red_meat';
  if (/^lamb, veal, and game/i.test(c)) return 'red_meat';
  if (POULTRY.test(c)) return COATED.test(name) ? null : 'poultry';
  if (EGG.test(c) && /^eggs?,/i.test(name) && !/substitute|custard/i.test(name)) return 'egg';
  if (OIL.test(c) && /^(oil|margarine)/i.test(name) && !/coconut|palm|copha/i.test(name)) return /olive/i.test(name) ? 'olive_oil' : 'oil';
  if (SEAFOOD.test(c)) return COATED.test(name) ? null : 'seafood';
  if (DAIRY.test(c) || (/^dairy and egg/i.test(c) && DAIRY_NAME.test(name))) {
    if (NOT_DAIRY.test(name)) return null;
    if (/^yogh?urt/i.test(name)) return 'yoghurt';
    return FLAVOURED.test(name) && !UNSWEETENED.test(name) ? 'sweetened_dairy' : 'dairy';
  }
  if (JUICE.test(c) || /\b(juice|syrup) only$/i.test(name) || (/^(fruits and fruit|vegetables and veg|lemons|other citrus)/i.test(c) && /\bjuice\b/i.test(name) && !/packed in|in (\w+ )?juice|juice pack/i.test(name))) return 'juice';
  if (FRUIT.test(c)) return SWEETENED.test(name) && !UNSWEETENED.test(name) ? 'sweetened_fruit' : 'fruit';
  if (/^potato(es| products)/i.test(c) || (/^vegetables and veg/i.test(c) && /^potato/i.test(name))) return 'potato';
  if (VEGETABLE.test(c)) return BATTERED.test(name) ? null : 'vegetable';
  if (LEGUME.test(c)) {
    if (/^peanut/i.test(name)) return 'nut';
    if (isBakedBeans(name)) return /frank|sausage|bacon|beef/i.test(name) ? null : 'legume';
    return /milk|meatless|vegetarian|isolate|sauce|bacon|yogurt|noodles|creamer|nog/i.test(name) ? null : 'legume';
  }
  if (NUT.test(c)) return /coconut|formulated|chocolate|candied|coated(?! in honey)/i.test(name) ? null : 'nut';
  if (GRAIN.test(c)) return (MOSTLY_WHITE.test(name) ? TRULY_WHOLE : WHOLE_GRAIN).test(name) && !NOT_WHOLE_GRAIN.test(name) ? 'wholegrain' : REFINED.test(name) ? 'grain' : null;
  if (/^american indian/i.test(c)) {
    if (/^(fish|salmon|whitefish|halibut)/i.test(name)) return 'seafood';
    if (/berr(y|ies)\b.*\b(raw|frozen)/i.test(name)) return 'fruit';
  }
  return null;
}

const FORTIFIED_CATEGORY =
  /(?<!un)fortified|fortification|^(energy drinks|breakfast cereal beverages|meal replacement|biscuit and bar meal|sport and protein|supplementary|electrolyte|infant|toddler)/i;
const FORTIFIED_NAME = /(?<!un)fortified|(?<!un)enriched|added (vitamin|ca\b|calcium|iron|minerals)|^cereals,? ready-to-eat|formulated bar|supplement|energy drink|diet drink|protein powder|shake|\bmilo\b|ovaltine/i;

/** Whether many of the vitamins and minerals were added by the maker. */
export const isFortified = (category: string | null, name: string) => FORTIFIED_CATEGORY.test(category ?? '') || FORTIFIED_NAME.test(name);

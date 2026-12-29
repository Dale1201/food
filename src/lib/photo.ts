import type { Family } from './group';
import type { PhotoType } from './photo-types';

type Rule = readonly [photo: PhotoType | null, name: RegExp];
interface Section {
  category: RegExp;
  /** Tried in order, specific before general. `null`, like no match, means no photo: a wrong one is worse than none. */
  rules: readonly Rule[];
}

const COOKED = String.raw`\b(baked|boiled|braised|broiled|casseroled|cooked|fried|grilled|heated|mashed|microwaved|poached|roasted|sauteed|simmered|steamed|stewed|toasted)\b`;
const DRY_HEAT = String.raw`\b(baked|broiled|cooked|fried|grilled|roasted)\b`;
const ALTERED = String.raw`\b(canned|candied|chips|concentrate|creamed|crisps|dehydrated|dried|flakes|flour|freeze-dried|glace|jellied|juices?|nectar|paste|peel|pickled|powder|puree|sauce|syrup|tops only|leaves|leafy|greens|flowers|sprouted)\b`;
const has = (...parts: string[]) => new RegExp(parts.map((p) => `(?=.*(?:${p}))`).join(''), 'i');

const FAST_FOOD: readonly Rule[] = [
  ['pizza-pepperoni', /pepperoni pizza/i],
  ['pizza-hawaiian', /hawaiian pizza/i],
  ['pizza-supreme', /supreme pizza/i],
  ['pizza-pepperoni', /meatlovers/i],
  ['pizza-cheese', /cheese pizza/i],
  ['garlic-bread', /^garlic bread/i],
  [null, /burrito bowl/i],
  ['burrito', /\bburrito\b/i],
  ['corn-chips', /^corn chips/i],
  ['nachos', /\bnachos\b/i],
  ['taco-soft', /soft taco/i],
  ['cheeseburger', /cheeseburger|big mac|quarter pounder|bacon deluxe/i],
  ['hamburger', /whopper/i],
  ['fish-burger', /filet-o-fish/i],
  ['breakfast-muffin', /mcmuffin/i],
  ['chicken-burger', /mcchicken|zinger burger|fillet burger|chicken royale/i],
  ['chicken-nuggets', /nuggets/i],
  ['fried-chicken', /original recipe chicken|wicked wings/i],
  ['hash-brown', /hash brown/i],
  ['chips', /\b(chips|fries)\b/i],
  ['coleslaw', /coleslaw/i],
];

const MINCE: readonly Rule[] = [
  ['mince-raw', has(String.raw`\b(mince|ground)\b`, String.raw`\braw\b`)],
  ['mince', has(String.raw`\b(mince|ground)\b`, '(mince.*(cooked|fried|baked)|crumbles.*cooked)')],
  [null, /\b(mince|ground)\b/i],
];

const RED_MEAT: readonly Rule[] = [
  [null, /all cuts|separable fat|, fat\b|variety meats|by-products|\b(broth|stock|canned|coated|cured|breaded|kebab|marinated|diced?|strips|heart|tail)\b/i],
  ...MINCE,
];

const BEEF: readonly Rule[] = [
  ...RED_MEAT,
  [null, /veal|boiled|casseroled|braised|stew/i],
  ['beef-steak-raw', has('steak', '\\braw\\b')],
  ['beef-steak', has('steak', DRY_HEAT)],
  ['beef-roast', has('\\broast\\b', '\\b(roasted|baked)\\b')],
];

const LAMB: readonly Rule[] = [
  ...RED_MEAT,
  [null, /veal|game meat|boiled|casseroled|braised/i],
  ['lamb-chop', has('^lamb', '\\b(chop|cutlet)\\b', DRY_HEAT)],
  ['lamb-roast', has('^(lamb|mutton)', '\\b(roast|roasting piece|leg)\\b', '\\b(roasted|baked)\\b')],
];

const PORK: readonly Rule[] = [
  ...RED_MEAT,
  [null, /boiled|casseroled|braised|belly|crackling|head|pickled/i],
  ['pork-ribs', has('^(?!.*composite).*ribs', DRY_HEAT)],
  ['pork-chop-raw', has('\\b(chop|chops|cutlet)\\b', '\\braw\\b')],
  ['pork-chop', has('\\b(chop|chops|cutlet)\\b', DRY_HEAT)],
  ['pork-roast', has('\\broast\\b', '\\b(roasted|baked)\\b')],
];

const POULTRY: readonly Rule[] = [
  [null, /separable fat|\bskin, composite|^duck, skin|giblets|\b(canned|coated|breaded|batter|flour|smoked|marinated|mince|ground|feet|heart|gizzard|neck|back|broth|deli|roll|meatless|casseroled|stewed|boiled)\b/i],
  ['chicken-breast-raw', has('^chicken', '\\bbreast\\b', '\\braw\\b')],
  ['chicken-breast', has('^chicken', '\\bbreast\\b', DRY_HEAT)],
  ['chicken-thigh-raw', has('^chicken', '\\bthigh\\b', '\\braw\\b')],
  ['chicken-drumstick', has('^chicken', '\\bdrumstick\\b', DRY_HEAT)],
  ['chicken-wing-raw', has('^chicken', '\\bwing\\b', '\\braw\\b')],
  ['chicken-wings', has('^chicken', '\\bwing\\b', DRY_HEAT)],
  ['chicken-roast', /^chicken, (whole.*(baked|roasted)|barbecued)/i],
  ['turkey-roast', has('^turkey', '\\b(baked|roasted)\\b')],
  ['duck-roast', has('^duck', '\\b(baked|roasted)\\b')],
];

const DELI: readonly Rule[] = [
  [null, /canned|vegetarian|meatless|battered|separable (fat|lean)|chinese|kangaroo/i],
  ['bacon-raw', /^bacon.*raw/i],
  ['bacon', /^bacon.*(fried|cooked)/i],
  ['ham', /^ham,/i],
  ['salami', /salami/i],
  ['frankfurt', /^frankfurt/i],
  ['sausage-raw', /^sausage,.*raw/i],
  ['sausage', /^sausage, (beef|pork|lamb|chicken|cooked)/i],
];

const SHELLFISH: readonly Rule[] = [
  ['tuna-canned', /^tuna, (?!with ).*canned/i],
  ['sardines-canned', /^sardine, canned/i],
  [null, /canned|coated|marinated|crumbed/i],
  ['prawns-raw', /^prawn(?!.*cooked).*raw/i],
  ['prawns', /^prawn(?!.*fried).*(cooked|boiled)/i],
  ['lobster', /^lobster.*boiled/i],
  ['mussels', /^mussel, blue/i],
  ['oysters', /^oyster,.*raw/i],
  ['scallops', /^scallop, fried/i],
];

const FISH: readonly Rule[] = [
  [null, /\b(canned|dried|salted|pickled|coated|breaded|roe|caviar|surimi|eel|shark|stingray|organs|cakes?|patty|floured|whitebait|sprat)\b/i],
  ['salmon-smoked', /salmon.*smoked/i],
  [null, /smoked|kippered/i],
  ['salmon-raw', /salmon.*(\braw\b|sashimi)/i],
  ['salmon', has('salmon', DRY_HEAT)],
  ['tuna-raw', /tuna.*\braw\b/i],
  [null, /^sardine/i],
  [null, /salmon|tuna|trout|sashimi|anchov|mackerel|herring|swordfish/i],
  ['fish-white-raw', /\braw\b/i],
  ['fish-white', has(DRY_HEAT)],
];

const FRUIT: readonly Rule[] = [
  ['juice-orange', /^orange juice(?!.*undiluted)/i],
  ['juice-apple', /^apple juice(?!.*undiluted)/i],
  ['juice-pineapple', /^pineapple juice/i],
  ['raisins', /^raisins?\b(?!.*golden)/i],
  ['dates', /^dates?,/i],
  ['peach-canned', /^peach(es)?, canned(?!.*(juice|syrup) only)/i],
  ['olives', /^olives?,(?!.*(black|ripe))/i],
  [null, has(`(${ALTERED}|${COOKED})`)],
  ['fruit-salad', /^fruit salad, fresh/i],
  ['apple-green', /^apples?,.*(green|granny)/i],
  [null, /^apples?,.*golden/i],
  ['apple-red', /^apples?,(?!.*frozen)/i],
  [null, /^pears?, (nashi|asian)/i],
  ['pear', /^pears?,/i],
  ['banana', /^bananas?,/i],
  ['orange', /^oranges?,/i],
  ['mandarin', /^(mandarin|tangerines?|clementines?)\b/i],
  ['lemon', /^lemons?,/i],
  ['lime', /^limes?,(?!.*native)/i],
  ['grapefruit', /^grapefruit,(?!.*(raw, white|yellow))/i],
  ['grapes-green', /^grapes?,.*\bgreen\b(?!.*red)/i],
  ['grapes-black', /^grapes?,.*black/i],
  ['grapes-green', /^grapes?, (raw|waltham|red or green)/i],
  ['strawberries', /^strawberr/i],
  ['blueberries', /^blueberr/i],
  ['raspberries', /^raspberr/i],
  ['blackberries', /^blackberr/i],
  ['cherries', /^cherr/i],
  ['peach', /^peach/i],
  ['nectarine', /^nectarines?/i],
  ['apricot', /^apricots?,/i],
  ['plum', /^plums?,(?!.*(native|davidson))/i],
  ['mango', /^mangos?,/i],
  ['pineapple', /^pineapple,/i],
  ['watermelon', /watermelon/i],
  ['rockmelon', /rockmelon|cantaloupe/i],
  ['honeydew', /honey ?dew/i],
  [null, /^kiwifruit,.*gold/i],
  ['kiwifruit', /^kiwifruit,/i],
  ['passionfruit', /^passion-?fruit,/i],
  ['papaya', /^(papayas?|pawpaw)\b/i],
  ['pomegranate', /^pomegranates?,/i],
  ['fig', /^figs?,/i],
  ['lychee', /^(lychee|litchis)/i],
  ['avocado', /^avocados?,/i],
];

// Vegetables whose cooked form still looks like the photo keep it; the rest match raw only.
const VEGETABLES: readonly Rule[] = [
  [null, /sun-?dried/i],
  ['gherkins', /^gherkin|^pickles, cucumber/i],
  ['corn-kernels', /^corn,.*(kernels(?!.*on cob)|whole kernel)/i],
  [null, /cream(ed)? style|^corn, canned/i],
  ['chips', /^potatoes, french fried|^potato, (chips|fries)/i],
  ['hash-brown', /hash brown/i],
  ['wedges', /wedges(?!.*\braw)/i],
  ['mashed-potato', /^potato(es)?,.*mashed(?!.*(gravy|dry|dehydrated, (flakes|granules)))/i],
  [null, has(`(${ALTERED}|\\b(rice|skin,|with sauce|with cheese|au gratin|scalloped|o'brien)\\b)`)],
  ['beetroot', /^beet(root|s),(?!.*harvard)/i],
  [null, /raab|chinese|gai lan|purple|yellow snap|snap, yellow/i],
  ['broccoli', /^broccoli,/i],
  ['cauliflower', /^cauliflower, (?!green)/i],
  ['brussels-sprouts', /^brussels? sprouts?,/i],
  ['carrot', /^carrots?, (?!yellow)/i],
  ['asparagus', /^asparagus,/i],
  ['green-beans', /^beans?, (green|snap, green)/i],
  ['peas', /^peas?, green/i],
  ['snow-peas', /^snow pea|^peas, edible-podded/i],
  ['corn-cob', /^(sweet)?corn,/i],
  ['potato-boiled', has('^potato(es)?,(?!.*skin, with)', '\\b(boiled|new, .*boiled)\\b')],
  ['potato-roast', has('^potato, .*peeled', '\\b(baked|roasted)\\b')],
  ['baked-potato', /^potatoes, .*baked, flesh and skin/i],
  ['spinach', /^spinach, (?!water).*boiled/i],
  [null, has(COOKED)],
  ['tomato-cherry', /^tomato, cherry/i],
  ['tomato', /^tomato(es)?,(?!.*(green|yellow|orange))/i],
  ['cucumber', /^cucumber,/i],
  ['capsicum-red', /^(capsicum, (red|raw)|peppers, sweet, red)/i],
  ['capsicum-green', /^(capsicum|peppers, sweet), green/i],
  ['chilli', /^chilli \(chili\), (red|raw)|^peppers, hot chili, red/i],
  ['avocado', /^avocado,/i],
  ['eggplant', /^eggplant,/i],
  ['zucchini', /^zucchini, green/i],
  ['pumpkin-butternut', /^pumpkin, butternut|^squash, winter, butternut/i],
  ['pumpkin', /^pumpkin,/i],
  ['cabbage', /^cabbage, (raw|white)/i],
  ['red-cabbage', /^cabbage, red/i],
  ['bok-choy', /^bok choy|pak-choi/i],
  ['kale', /^kale,/i],
  ['lettuce', /^lettuce, (iceberg|raw)/i],
  ['rocket', /^(rocket|arugula),/i],
  ['garlic', /^garlic,/i],
  ['spring-onion', /^onions?, spring/i],
  ['red-onion', /^onion,.*red/i],
  ['onion', /^onions?, (mature|raw)(?!.*white)/i],
  ['celery', /^celery,/i],
  ['radish', /^radish(es)?, (red|raw)/i],
  ['ginger', /^ginger( root)?,/i],
  ['sweet-potato', /^sweet potato,(?!.*(purple|white))/i],
  ['potato-raw', /^potato(es)?,(?!.*skin$)/i],
  ['fennel', /^fennel,/i],
  ['mushroom', /^mushrooms?, (common|white)/i],
];

const HERBS: readonly Rule[] = [
  ['basil', /^basil,/i],
  ['coriander', /^coriander(,| \(cilantro\)).*(fresh|raw)/i],
  ['mint', /^mint,/i],
  ['black-pepper', /pepper, black/i],
  ['cinnamon', /cinnamon/i],
];

const NUTS_AND_SEEDS: readonly Rule[] = [
  ['peanut-butter', /^peanut butter\b(?!.*(with|chocolate).*(jelly|chocolate))|^peanut spread/i],
  [null, /\b(meal|flour|oil|oils|puree|paste|milk|cream|water|protein|formulated|candied|spread|butter|chocolate|honey|savoury flavoured)\b/i],
  ['almonds', /^nuts?, almonds?,/i],
  ['cashews', /^nuts?, cashews?( nuts)?,/i],
  ['walnuts', /^nuts?, walnuts?,(?!.*(black|glazed))/i],
  ['pecans', /^nuts?, pecans?,/i],
  ['hazelnuts', /^nuts?, hazelnuts?/i],
  ['macadamias', /^nuts?, macadamia/i],
  ['pistachios', /^nuts?, pistachio/i],
  ['peanuts', /^(nut, peanut|peanuts),(?!.*boiled)/i],
  ['trail-mix', /trail mix|^mixed nuts & dried fruit/i],
  ['mixed-nuts', /^(mixed nuts,|nuts, mixed nuts)/i],
  ['pumpkin-seeds', /^seeds?, pumpkin/i],
  ['chia-seeds', /^seeds?, chia(?!.*cooked)/i],
];

const LEGUMES: readonly Rule[] = [
  ['peanut-butter', /^peanut butter\b/i],
  ['peanuts', /^peanuts,(?!.*boiled)/i],
  ['hummus', /^(dip, )?hummus/i],
  ['falafel', /^falafel/i],
  ['baked-beans', /^(baked beans|beans, baked)(?!.*(sausages|franks|beef|pork))/i],
  [null, /\b(flour|protein|meal|curd|mexe|refried|chili|with|sauce|soup|frank|bacon|meatless|patties|imitation|milk|yogurt|paste|roasted|snack|sprouted)\b(?! salt)(?!out salt)/i],
  ['chickpeas', /^chick-?peas?\b/i],
  ['kidney-beans', /^beans?, (red kidney|kidney, (red|all))/i],
  ['white-beans', /^beans?, (haricot|navy|white|lima)/i],
  ['lentils-red', has('^lentils?,.*(red|pink)', 'raw|dry')],
  ['lentils', /^lentils?,/i],
  ['soybeans', /^(bean, soya|soybeans, mature)/i],
];

const EGGS: readonly Rule[] = [
  ['quiche', /^quiche/i],
  ['frittata', /^frittata/i],
  ['omelette', /^omelette(?!.*white only)|^egg, whole, cooked, omelet/i],
  ['egg-scrambled', /^egg, (chicken, whole|whole, cooked), scrambled/i],
  [null, /\b(white|yolk|dried|mashed|curried|scotch|substitute|baked|souffle|emu|duck|quail|goose|turkey|preserved)\b/i],
  ['egg-fried', /^egg,.*\bfried\b/i],
  ['egg-poached', /^egg,.*poached/i],
  ['egg-boiled', /^egg,.*boiled/i],
  ['egg', /^egg, (chicken, )?whole,.*raw/i],
];

const DAIRY: readonly Rule[] = [
  [null, /substitute|imitation|alternative|non-?dairy|powder|\bdry\b|whey|human|goat, fluid|sheep, fluid|filled|sauce|fondue|coated|fried/i],
  ['cheese-camembert', /^cheese, (brie|camembert|soft, white mould)/i],
  ['cheese-blue', /^cheese, (blue|roquefort|gorgonzola)/i],
  ['cheese-feta', /^cheese, fett?a/i],
  ['cheese-parmesan', /^cheese, parmesan(?!.*grated)/i],
  ['cheese-mozzarella', /^cheese, (mozzarella|bocconcini)/i],
  ['cheese-halloumi', /haloumi/i],
  ['cheese-swiss', /^cheese, swiss/i],
  ['cheese-gouda', /^cheese, (gouda|edam)/i],
  ['cheese-cottage', /^cheese, cottage(?!.*(fruit|flavoured))/i],
  ['cheese-ricotta', /^cheese, ricotta/i],
  ['cheese-cream', /^cheese, cream(,|$)(?!.*(fruit|herb))|^cheese spread, cream cheese/i],
  ['cheese-hard', /^cheese, (cheddar(?!.*(processed|flavoured))|colby|blended)/i],
  ['butter', /^butter, (?!whipped|clarified)/i],
  ['sour-cream', /^cream, sour/i],
  ['cream', /^cream, .*whipped/i],
  [null, /condensed/i],
  [null, /evaporated|buttermilk|eggnog/i],
  ['milk-chocolate', /^milk, chocolate(?!.*cocoa)|^milk,.*flavou?red, chocolate/i],
  ['milk', /^milk, (cow|reduced|lowfat|nonfat|whole|fluid|producer)/i],
  ['yoghurt-fruit', /^yog(h)?urt,.*(added fruit|fruit variety|strawberry|apricot|, fruit)/i],
  ['yoghurt', /^yog(h)?urt, (natural|greek style|greek, plain|plain)/i],
];

const BREAD: readonly Rule[] = [
  ['garlic-bread', /garlic/i],
  ['bread-sourdough', /sour dough(?!.*toasted)/i],
  ['toast', /white.*sour dough, toasted/i],
  [null, /\b(dough|dry mix|uncooked|crumbs|breadcrumbs|croutons|pizza base|damper|corn|pumpkin|stuffing|banana)\b/i],
  ['bagel', /^bagels?,/i],
  [null, /focaccia/i],
  ['english-muffin', /^(muffin, english|english muffins)/i],
  ['croissant', /^croissants?, (plain|butter)/i],
  ['hot-cross-bun', /hot cross/i],
  ['fruit-bread', /^bread,.*(added dried fruit|raisin)/i],
  ['naan', /\bnaan\b/i],
  ['flatbread', /pita/i],
  ['tortilla', /\b(tortillas?|wrap)\b(?!.*(corn|taco shell))/i],
  [null, /\b(flat|chapatti|roti|injera|paratha|turkish|brioche|panettone)\b/i],
  ['baguette', /baguette|french or vienna(?!.*toasted)/i],
  ['bread-roll', /^bread roll,(?!.*(wholemeal|grain|topped))|^rolls, dinner, (plain|white)/i],
  [null, /\brolls?\b|topped/i],
  ['toast', /^bread, (?!.*(rye|spelt)).*toasted/i],
  [null, /toasted/i],
  ['bread-rye', /\brye\b|pumpernickel/i],
  ['bread-wholemeal', /wholemeal|whole-wheat/i],
  ['bread-grain', /mixed grain|multi-grain|with added grains/i],
  ['bread-white', /^bread, (white|from white flour|commercial, not|organic)/i],
];

const CEREALS: readonly Rule[] = [
  ['porridge', /^porridge,.*(oat|gluten free)|oatmeal.*(cooked|prepared)|oats.*cooked with/i],
  ['oats', /^oats, rolled/i],
  [null, /beverage|chocolate|cocoa|frosted|fruit flavours|infant/i],
  ['cornflakes', /flakes of corn|corn, flakes, (added|gluten)|corn flakes/i],
  ['wheat-biscuits', /whole wheat, biscuit/i],
  ['bran-cereal', /bran, flakes(?!.*honey)|bran flakes/i],
  ['rice-puffs', /puffed or popped rice|rice, puffed/i],
  ['granola', /granola|muesli.*\btoasted\b/i],
  ['muesli', /^muesli/i],
];

const GRAINS: readonly Rule[] = [
  ['rice-brown', has('^rice, brown', '\\b(cooked|boiled)\\b')],
  ['rice-white-raw', has('^rice, white', 'uncooked|raw|dry')],
  ['rice-white', /^rice, white.*(boiled|cooked|microwaved)(?!.*coconut)/i],
  ['noodles-instant', /^noodles?, wheat, instant.*boiled/i],
  [null, /fresh, uncooked|gluten free|legume|hemp|spinach|konjac|soba|filled|infant|vegetable|recipes|homemade/i],
  ['pasta', /^pasta, .*(boiled|cooked)|^spaghetti, .*cooked/i],
  ['pasta-raw', /^pasta, .*\bdry\b|^spaghetti,.*dry/i],
  ['flour', /^flour, wheat, white|^wheat flour, white/i],
];

const DISHES: readonly Rule[] = [
  [null, /dry mix|dried powder|^infant|^meat, |^mixed vegetables, for/i],
  ['pizza-hawaiian', /^pizza, ham & pineapple/i],
  ['pizza-supreme', /^pizza,.*supreme/i],
  ['pizza-pepperoni', /^pizza, meat|^pizza,.*pepperoni/i],
  ['pizza-vegetable', /^pizza, vegetable/i],
  ['pizza-cheese', /^pizza, cheese/i],
  ['breakfast-muffin', /^muffin, english style, (bacon|beef)/i],
  ['chicken-burger', /^chicken burger/i],
  ['fish-burger', /^fish burger/i],
  ['vegetable-burger', /^(vegetable|vegan)( or lentil)? burger/i],
  ['cheeseburger', /^hamburger,.*cheese(?!\/)/i],
  ['hamburger', /^hamburger,(?!.*(pork|lamb))/i],
  ['burrito', /^mexican wrap/i],
  ['nachos', /^nachos/i],
  ['taco-hard', /^taco, hard/i],
  ['taco-soft', /^taco, soft/i],
  ['kebab-wrap', /^kebab wrap, (chicken|meat)/i],
  ['wrap', /^(wrap, salad|chicken wrap)/i],
  ['hot-dog', /^hot dog/i],
  ['toasted-sandwich', /^sandwich or roll, .*cheese.*toasted/i],
  ['sandwich', /^sandwich or roll, (ham|cheese & salad|chicken & salad|roast meat & salad|salad)(?!.*toasted)/i],
  ['sushi-nigiri', /^sushi, nigiri or aburi, (salmon|tuna|fish)/i],
  ['sushi-roll', /^sushi, (?!nigiri|fried bean)/i],
  ['lasagne', /lasagne(?!.*vegetable)/i],
  ['macaroni-cheese', /^macaroni (&|and) cheese/i],
  ['bolognese', /^(pasta dish|ready meal, pasta)(?!.*vegan).*bolognese/i],
  ['pasta-creamy', /^(pasta dish|ready meal, pasta).*(carbonara|dairy based sauce$|creamy)/i],
  ['pasta-tomato', /^(pasta dish|ready meal, pasta).*(tomato (based )?sauce(, added vegetables)?$)/i],
  ['ravioli', /^pasta,.*filled/i],
  ['gnocchi', /^gnocchi,/i],
  ['fried-rice', /fried rice|^rice, white, fried/i],
  ['risotto', /risotto/i],
  ['paella', /^paella/i],
  ['stir-fry-noodles', /^stir-fry.*noodles/i],
  ['stir-fry-vegetable', /^stir-fry, \w+, vegetables?(?!.*(rice|legumes))/i],
  ['stir-fry-meat', /^stir-fry, \w+, (beef|chicken)(?!.*(rice|satay|nuts))/i],
  ['dhal', /lentils \(dhal\)/i],
  ['curry-chicken', /^curry, \w+, chicken/i],
  ['curry-meat', /^curry, \w+, (beef|lamb|goat)/i],
  ['curry-vegetable', /^curry, \w+, vegetable/i],
  ['stew', /^casserole, \w+, (beef|lamb)(?!.*cream)/i],
  ['meatballs', /^meatball or rissole,.*cooked/i],
  ['schnitzel', /^(?!ready meal).*schnitzel(?!.*(parmigiana|meal|alternative))/i],
  ['chicken-nuggets', /nugget, purchased(?!.*grilled)/i],
  ['fried-chicken', /^chicken piece,.*coated|^chicken, drumstick, coated/i],
  ['fish-fingers', /^fish finger.*grilled/i],
  ['fish-battered', /battered.*(deep fried|deep-fried|baked)/i],
  ['calamari', /^squid or calamari, (coated|crumbed)/i],
  ['falafel', /^falafel/i],
  [null, /^potato, mashed, with gravy/i],
  ['mashed-potato', /^potato, mashed/i],
  ['baked-potato', /^potato, filled/i],
  ['onion-rings', /^onion rings?/i],
  ['quiche', /^quiche/i],
  ['meat-pie', /^pie, savoury, meat(?!.*(potato|kidney))/i],
  ['sausage-roll', /^sausage roll/i],
  ['samosa', /^samosa/i],
  ['spring-rolls', /^spring roll/i],
  ['rice-paper-rolls', /^rice paper roll/i],
  ['bao', /^(bao bun|steamed bun)/i],
  ['dumplings', /^dumpling, savoury(?!.*fried)/i],
];

const SALADS: readonly Rule[] = [
  ['greek-salad', /^salad, greek/i],
  ['caesar-salad', /^salad, (chicken )?caesar/i],
  ['coleslaw', /coleslaw/i],
  ['potato-salad', /^salad, potato/i],
  ['tabbouleh', /tabbouleh/i],
  ['garden-salad', /^salad, garden(, no added|, added (cheese|nuts|bacon), no| ?$)/i],
];

const SOUPS: readonly Rule[] = [
  [null, /condensed|broth, ready|dry,? mix(?!, prepared)|dry$|dehydrated|undiluted/i],
  ['soup-tomato', /^soup, tomato\b(?!.*(beef|rice|bisque))/i],
  ['soup-pumpkin', /^soup, pumpkin/i],
  ['soup-pea', /^soup, pea & ham/i],
  ['soup-lentil', /^soup, lentil/i],
  ['soup-chicken', /^soup, chicken( &|,| noodle)/i],
  ['soup-vegetable', /^soup, (vegetable|minestrone)/i],
];

const CAKES: readonly Rule[] = [
  [null, /batter|dry mix|\bdough\b|\bmix\b/i],
  ['banana-bread', /^(bread, banana|cake or bread, banana)/i],
  ['cheesecake', /cheesecake/i],
  ['tiramisu', /tiramisu/i],
  ['chocolate-cake', /^cake, (chocolate|mud, dark)/i],
  ['carrot-cake', /^cake, carrot/i],
  ['lamington', /lamington/i],
  ['sponge-cake', /^cake, sponge, .*(filled|jam)/i],
  ['muffin-chocolate', /^muffin, cake-style, chocolate/i],
  ['muffin', /^muffin, cake-style, berry/i],
  ['scone', /^scone, (plain|fruit|dried fruit)/i],
  ['pancakes', /pancake, (plain|with butter)|^pancake, plain|^pikelet, plain|^pikelet or pancake/i],
  ['waffle', /^waffles?,/i],
  ['doughnut-jam', /^doughnut, jam/i],
  ['doughnut', /^doughnut.*(glazed|iced)/i],
  ['brownie', /brownie/i],
  ['shortbread', /^biscuit, sweet, shortbread/i],
  ['cookie-chocolate-chip', /^biscuit, sweet, chocolate chip|^cookies, chocolate chip/i],
  ['biscuit-chocolate', /^biscuit, sweet, (?!.*(wafer|mint|caramel)).*chocolate-coated/i],
  ['apple-pie', /^pie, sweet, apple/i],
  ['pavlova', /^pavlova/i],
  ['custard-tart', /^tart, custard/i],
  ['baklava', /^baklava/i],
  ['jelly', /^jelly,.*prepared$/i],
];

const SWEETS: readonly Rule[] = [
  [null, /topping|icing|syrup|dry mix|powder|baking|frosting/i],
  ['chocolate-dark', /^chocolate, dark(?!.*(with|filled))|^candies, .*dark chocolate( bar)?$/i],
  ['chocolate-milk', /^chocolate, milk(?!.*(&|with|filled))|^candies, milk chocolate$/i],
  ['marshmallows', /^marshmallow|^candies, marshmallows/i],
  ['lollies', /^lolly, (jelly|fruit flavoured, chewy)|^candies, (gumdrops|jellybeans)/i],
];

const SPREADS: readonly Rule[] = [
  ['honey', /^honey\b/i],
  ['maple-syrup', /^syrup, maple, pure|^syrups, maple$/i],
  ['jam', /^jam, (?!fig|stone)|^jams and preserves/i],
  ['marmalade', /^marmalade, (orange|all)|^marmalade, orange/i],
  ['sugar-brown', /^sugars?, brown/i],
  ['sugar-white', /^sugars?,? (white, granulated|granulated)/i],
];

const SAUCES: readonly Rule[] = [
  [null, /dry|\bmix\b|powder/i],
  ['tomato-sauce', /^sauce, tomato|^catsup/i],
  ['mayonnaise', /mayonnaise, (traditional|homemade|low fat|regular)/i],
  ['mustard', /^mustard, (cream|prepared)/i],
  ['soy-sauce', /^(sauce, soy|soy sauce)/i],
  ['pesto', /pesto/i],
  ['salsa', /salsa/i],
  ['pasta-sauce', /^sauce, pasta, tomato/i],
  ['guacamole', /guacamole/i],
  ['hummus', /hummus/i],
];

const DRINKS: readonly Rule[] = [
  [null, /powder|\bdry\b|concentrate|\bmix\b|cooked|canned coffee/i],
  ['espresso', /^coffee, espresso/i],
  ['iced-coffee', /^iced coffee/i],
  ['latte', /^coffee, flat white/i],
  ['coffee-black', /^coffee, (long black|black, from)|^beverages, coffee, brewed, prepared with tap/i],
  ['hot-chocolate', /drinking chocolate|cocoa powder & cow/i],
  ['tea-green', /^tea, green/i],
  ['tea', /^tea, (regular, )?black/i],
  ['iced-tea', /^ice tea/i],
  ['milkshake', /^milkshake|^thickshake/i],
  ['smoothie', /^smoothie/i],
  ['juice-orange', /^juice, orange(?! &)/i],
  ['juice-apple', /^juice, apple(?! &)/i],
  ['juice-pineapple', /^juice, pineapple/i],
  ['cola', /^soft drink, cola/i],
  ['cider', /^cider, (apple|not)/i],
  ['beer', /^(alcoholic )?(beer|beverage, beer),/i],
  ['wine-sparkling', /^wine, white, sparkling/i],
  ['wine-red', /^wine, red(?!.*sparkling)/i],
  ['wine-white', /^wine, white/i],
  ['water', /^water, (tap|filtered|rainwater|bottled, still)|^mineral water, natural/i],
];

const SNACKS: readonly Rule[] = [
  ['popcorn', /^popcorn, (plain|commercial|butter)|^snacks, popcorn, (air|oil)/i],
  ['corn-chips', /^(corn|tortilla) chips/i],
  ['crisps', /^potato crisps(?!.*(puffed|reformed))|^snacks, potato chips(?!.*(made from|fabricated))/i],
  ['rice-cakes', /^biscuit, savoury, rice cake/i],
  ['crackers', /^biscuit, savoury, (from white wheat flour, (water|plain|flaky)|wheat, plain)/i],
  ['crispbread', /^biscuit, savoury, .*rye.*crispbread/i],
  ['muesli-bar', /^bar, muesli(?!.*(coated|chocolate|yoghurt))/i],
];

const OILS: readonly Rule[] = [
  ['butter', /^butter, (plain|not|salted|without)/i],
];

const FROZEN: readonly Rule[] = [
  ['ice-cream-cone', /cone, soft serve|soft serve, fast food/i],
  ['sorbet', /sorbet(?!, milk)/i],
  ['ice-cream', /^ice creams?, (vanilla|all flavours)/i],
];

/** One entry per kind of category. FSANZ names are precise, so its categories come first; the US ones reuse the same rules. */
const SECTIONS: readonly Section[] = [
  { category: /^beef and veal$|^beef products$/i, rules: BEEF },
  { category: /^lamb and mutton$|^lamb, veal, and game products$/i, rules: LAMB },
  { category: /^pork$|^pork products$/i, rules: [...DELI.slice(1, 3), ...PORK] },
  { category: /^kangaroo$|^other mammalian game$/i, rules: MINCE },
  { category: /^chicken$|^other poultry$|^poultry products$/i, rules: POULTRY },
  { category: /^(bacon|ham|sausages|frankfurts and saveloys|fermented, comminuted meats.*)$/i, rules: DELI },
  { category: /^(fin fish, fresh, frozen|smoked fish)$/i, rules: FISH },
  { category: /^(packed fin fish|crustacea, fresh, frozen|molluscs, fresh, frozen)$/i, rules: SHELLFISH },
  { category: /^(eggs, chicken|egg dishes, savoury|savoury pastry products, quiches and flans)$/i, rules: EGGS },
  { category: /^(milk\b(?!-based|.*(human|powder))|cheese|cream\b|yoghurt|butter|custard|dairy and egg products)/i, rules: [...EGGS.filter(([p]) => p?.startsWith('egg')), ...DAIRY] },
  {
    category: /^(apples|pears|berry fruit|oranges|lemons and limes|other citrus fruit|other stone fruit|peaches and nectarines|other fruit|other pome fruit|tropical and subtropical fruit, (in)?edible peel|dried vine fruit|other dried fruit.*|mixtures of two or more groups of fruit|fruits and fruit juices)$/i,
    rules: FRUIT,
  },
  { category: /^peaches and nectarines, commercially sterile$/i, rules: FRUIT.filter(([p]) => p === 'peach-canned') },
  {
    category:
      /^(beans|broccoli, broccolini and cauliflower|cabbage and similar brassica vegetables|carrots|leaf vegetables|mushrooms|onion, leek and garlic|other fruiting vegetables|other root vegetables|other vegetables|peas and edible-podded peas|potato products|potatoes|pumpkin|squash and zucchini|stalk vegetables|sweetcorn|tomato|tomato products|vegetable-based pickles, chutneys and relishes|vegetables and vegetable products)$/i,
    rules: VEGETABLES,
  },
  { category: /^(herbs, fresh|herbs \(dried\) and spices|spices and herbs)$/i, rules: HERBS },
  { category: /^(other nuts and nut products and dishes|peanut products|peanuts|mixed nuts or nuts and seeds|dried fruit and nut mixes|seeds|seed products|nut and seed products)$/i, rules: NUTS_AND_SEEDS },
  { category: /^(mature legumes and pulses.*|legume and pulse products|legume based dips|tofu and tempeh|legumes and legume products)$/i, rules: LEGUMES },
  { category: /^(breads?,|flat breads|english-style muffins|crumpets|fried bread products|sweet breads, buns and scrolls|pastry, plain)/i, rules: BREAD },
  { category: /^(breakfast cereal|porridge style)/i, rules: CEREALS },
  { category: /^(grains \(other than rice\)|rice and rice grain|cereal flours|pasta and noodles|instant noodles|cereal grains and pasta)/i, rules: [...CEREALS.slice(1, 2), ...GRAINS] },
  { category: /^salads,/i, rules: SALADS },
  { category: /^soup/i, rules: SOUPS },
  { category: /^(cakes,|muffins, cake|scones|pancakes|doughnuts|sweet biscuits|sweet pastry|slices, biscuit|other milk, cheese|sugar-based desserts|dairy desserts|egg dishes, sweet|mixed dishes where fruit|custard pudding)/i, rules: CAKES },
  { category: /^(ice cream|frozen dairy desserts|water ice)/i, rules: FROZEN },
  { category: /^(chocolate|lollies|sweets$)/i, rules: SWEETS },
  { category: /^(honey and sugar syrups|jams and conserves|yeast extracts|sugar$)/i, rules: SPREADS },
  { category: /^(savoury sauces|mayonnaise|gravies|vegetable based dips|dairy based dips)/i, rules: SAUCES },
  { category: /^(coffee beverage|tea, regular|mixed tea|(non-)?dairy based milkshakes|milk-based fruit drinks|fruit juices|vegetable juices|soft drinks, cola|ciders?$|beers, (>|1)|wines, (red|white) |domestic water|purchased packaged water including|unfortified beverage flavourings, prepared)/i, rules: DRINKS },
  { category: /^(popcorn|corn chips|potato crisps|savoury biscuits|other snacks|muesli or cereal style bars)/i, rules: SNACKS },
  { category: /^(monounsaturated oils|salt)$/i, rules: OILS },
  {
    category:
      /^(pizza|burgers|sandwiches and filled rolls|tacos|sushi|savoury dumplings|savoury pastry products, pies|pasta\/noodle dishes|filled pasta|rice based dishes|potato mixed dishes|fried vegetable dishes|((beef\/veal|lamb\/mutton|poultry|pork|sausage)(,| dishes))|poultry crumbed|vegetables and sauce|dishes where mature legumes|fin fish, battered|crustacea or molluscs, battered)/i,
    rules: DISHES,
  },
];

export function photoFor(food: { name: string; category: string | null; chain: string | null }): PhotoType | null {
  const category = food.category ?? '';
  const rules = food.chain ? FAST_FOOD : SECTIONS.find((s) => s.category.test(category))?.rules;
  return rules?.find(([, name]) => name.test(food.name))?.[0] ?? null;
}

/** One photo for a group of foods: the kind most of them have, the first of these if tied. */
export function photoForFamily(family: Family): PhotoType | null {
  const counts = new Map<PhotoType, number>();
  for (const { food } of family.rows.flatMap((r) => r.chips)) {
    const photo = photoFor(food);
    if (photo) counts.set(photo, (counts.get(photo) ?? 0) + 1);
  }
  return [...counts].reduce<[PhotoType | null, number]>((best, next) => (next[1] > best[1] ? next : best), [null, 0])[0];
}

/** A piece of an official name. A hidden piece only shows when two names would otherwise be the same. */
interface Part {
  text: string;
  place: 'cook' | 'front' | 'head' | 'tail' | 'hidden';
}

const DRY_HEAT = /\b(?:deep fried|baked|roasted|fried|stir-fried|grilled)(?:(?:, | or )(?:baked|roasted|fried|stir-fried|grilled|deep fried|BBQ'd))+/g;
const MOIST_HEAT = /\b(?:purchased )?(?:boiled|steamed|poached|microwaved)(?:(?:, | or )(?:boiled|casseroled|microwaved|poached|steamed|stewed))+/g;

const dryHeat = (methods: string) =>
  /grilled|stir-fried/.test(methods) ? 'dry-heated' : /baked|roasted/.test(methods) ? (/fried/.test(methods) ? 'baked or fried' : 'baked') : 'fried';

const REWORDED: [RegExp, string][] = [
  [/^Milk, (.*)regular fat/, 'Milk, $1full cream'],
  [/^Milk, cow, (fluid, )?/, 'Milk, '],
  [/fetta \(feta\)/, 'feta'],
  [/^Lasagne \(Lasagna\)/, 'Lasagne'],
  [/^Muffin, English style/, 'English muffin'],
  [/^(Soy|Almond|Oat|Rice|Hazelnut|Macadamia|Cashew|Quinoa|Nut|Seed) beverage/, '$1 milk'],
  [/^Coconut beverage/, 'Coconut milk drink'],
  [/^Beverage base/, 'Drink mix'],
  [/^Beverage\b/, 'Drink'],
  [/^Breakfast cereal, (?!beverage).*\(([A-Z](?![^()]*style)[^()]+)\)$/, '$1'],
  [/^Breakfast cereal, whole wheat, biscuit/, 'Wheat biscuits (Weet-Bix style)'],
  [/^Breakfast cereal, wheat bran, pellets/, 'Bran sticks (All-Bran style)'],
  [/^Breakfast cereal, wheat bran, flakes/, 'Bran flakes'],
  [/^Bran flakes, sultanas/, 'Bran flakes, with sultanas'],
  [/^Breakfast cereal, rice, puffed or popped, cocoa coating/, 'Cocoa rice puffs (Coco Pops style)'],
  [/^Breakfast cereal, rice, puffed or popped/, 'Rice puffs (Rice Bubbles style)'],
  [/^Breakfast cereal, (flakes of corn|corn, flakes)/, 'Cornflakes'],
  [/^Bar, muesli slice/, 'Muesli slice'],
  [/^Bar, muesli or snack/, 'Muesli or snack bar'],
  [/^Bar, muesli/, 'Muesli bar'],
  [/^Bar, snack/, 'Snack bar'],
  [/^Salad, garden, added /, 'Garden salad, with '],
  [/^Intense sweetener, containing ([^,]+)/, '$1 sweetener'],
  [/^Gnocchi dish, (.+) sauce/, 'Gnocchi, with $1 sauce'],
  [/^Egg, chicken, scrambled or omelette/, 'Scrambled eggs or omelette'],
  [/^(Omelette), chicken egg/, '$1'],
  [/^Breakfast cereal, beverage/, 'Breakfast drink'],
  [/^(Corn|Sweetcorn), fresh( or frozen)? on cob/, '$1 on the cob'],
  [/^Corn, kernels/, 'Corn kernels'],
  [/^Mango, pulped/, 'Mango pulp'],
  [/^Passionfruit, pulp/, 'Passionfruit pulp'],
  [/^Rhubarb, stalk/, 'Rhubarb'],
  [/^Wasabi, root/, 'Wasabi root'],
  [/^Maize, grits/, 'Corn grits'],
  [/^Flour, cornflour/, 'Cornflour'],
  [/^Falafel, chickpea patty/, 'Falafel'],
  [/^(Eggs benedict), poached chicken egg/, '$1'],
  [/^Coconut, fresh, mature fruit/, 'Coconut, fresh'],
  [/^Quandong, fruit/, 'Quandong'],
  [/^Milk, human\/breast/, 'Breast milk'],
  [/^Potato, scallop/, 'Potato scallops'],
  [/^Potato, fries/, 'Fries'],
  [/^Potato straws, French fries/, 'Potato straws'],
  [/^Sandwick/, 'Sandwich'],
  [/^Bun, sweet, hot cross bun/, 'Hot cross bun'],
  [/^Beef, corned/, 'Corned beef'],
  [/^Cous cous/, 'Couscous'],
  [/^Wine, (white|red), (chardonnay|riesling|sauvignon blanc|semillon|cabernet sauvignon|merlot|pinot noir|shiraz)/, '$2 ($1 wine)'],
  [/^Wine, white, sweet dessert style/, 'Dessert wine, white'],
  [/^Wine, fortified, (port|sherry)/, '$1'],
  [/^Lolly, (hard|jelly) varieties/, '$1 lollies'],
  [/^Hamburger, (?:white roll, )?(\w+) patty(?:, with | & |, )/, '$1 burger, with '],
  [/^Meat alternative, bacon/, 'Plant based bacon'],
  [/^Tamarind, paste, pure/, 'Tamarind paste'],
  [/^Gravy, purchased prepared/, 'Gravy, ready made'],
  [/^Spinach, Mature English/, 'Spinach, English'],
  [/\bpurchased as 'instant'/, 'instant'],
  [/\bpurchased par-cooked/, 'par-cooked'],
  [/\b(brown|red|white) skinned/, '$1'],
  [/^Fish, white flesh/, 'White fish'],
  [/\bsteamed with no added fat/, 'steamed, no added fat'],
  [/\bfillet baked/, 'fillet, baked'],
  [/\bboiled from dry/, 'boiled'],
  [/\bboiled or rice cooker/, 'boiled'],
  [/\bsliced? sandwich/, 'sandwich'],
  [/\bcooked in water/, 'cooked'],
  [/\bcooked from raw/, 'cooked'],
  [/\bfrom white (wheat )?flour/, 'white'],
  [/\bfrom wholemeal (wheat )?flour/, 'wholemeal'],
  [/\bwhite wheat flour\b/, 'white'],
  [/\bsour dough/, 'sourdough'],
  [/\bintense sweetened or diet|\bintense sweetened/, 'artificially sweetened'],
  [/\bsugar & artificially sweetened/, 'sugar & sweetener'],
  [/\bwith beverage whitener/, 'with whitener'],
  [/\bseparable lean\b/, 'lean'],
  [/\bseparable fat\b/, 'fat only'],
  [/\blean flesh, skin & fat/, 'with skin & fat'],
  [/\blean, skin & fat/, 'with skin & fat'],
  [/\blean flesh & skin/, 'with skin'],
  [/\blean flesh/, 'lean'],
  [/\bflesh, skin & fat/, 'with skin & fat'],
  [/\bno fat removed/, 'untrimmed'],
  [/\bsome fat removed/, 'semi-trimmed'],
  [/\bde-alcoholised/, 'alcohol-free'],
  [/\bpurchased frozen, raw/, 'frozen, raw'],
  [/\b(packaged|purchased) frozen/, 'frozen'],
  [/\bpurchased cooked/, 'cooked'],
  [/\bdeep-fried\b/, 'deep fried'],
  [/\bdairy milk alternative\b/, 'plant milk'],
  [/\bcow's milk\b/, 'milk'],
  [/\b(prepared|made) with\b/, 'made with'],
  [/\b(coated in|with) chocolate coating|\bchocolate[- ]coat(ed|ing)/, 'chocolate-coated'],
  [/\bfruit flavour(ed)?\b/, 'fruit-flavoured'],
  [/\bchocolate flavour(ed)?\b/, 'chocolate-flavoured'],
  [/\bvanilla flavour(ed)?\b/, 'vanilla-flavoured'],
  [/\bcoffee flavour(ed)?\b/, 'coffee-flavoured'],
  [/\bfast food (chain|outlet|style)/, 'fast food'],
  [/\btakeaway (outlet|style)/, 'takeaway'],
  [/\b(flavoured)\/added fruit/, 'fruit or flavoured'],
  [/\bregular fat and high fat/, 'full fat'],
  [/ \(soy bean curd\)| \(fermented soy beans\)| \(chili\)| \(donut\)| \(halloumi\)| \(hommus\)| \(native\)| \(cummin\)| \(yabbie\)/, ''],
  [/\bfresh or frozen\b/, 'fresh'],
  [/\bfruit flavoured\b/, 'fruit-flavoured'],
];

const COOKING = new Set(
  `raw|cooked|boiled|steamed|baked|roasted|fried|stir-fried|dry-fried|deep fried|grilled|BBQ'd|poached|toasted|microwaved|casseroled|scrambled|hard-boiled|smoked|barbecued|dry-heated|baked or fried|boiled or steamed|uncooked|stewed`.split('|'),
);

/** Left out unless they tell two foods apart. None of them changes what is in the food much. */
const MINOR =
  /^(fresh|aquacultured|drained|undrained|fillet|regular fat|heated|no added fat|no fat added|peeled|common|mature|fluid|commercial|as purchased|not further defined|flesh|plain|natural|cow|cow's|chicken egg|all flavours|all types|all varieties|regular|unflavoured|dry powder|uncoated|wheat|dairy|processed meat|processed luncheon meat|all cuts|composite|unfilled|uniced|unfortified|ready to eat|standard dilution|recommended dilution|commercially packaged|pre-packaged|packaged|prepared|grain|bread roll|hulled|boneless or bone-in|energy controlled portion|ready to drink|blended oil|all meats|all fillings|cooked unfilled pasta|biscuit base)$/;

const FRONT = new Set(
  `full cream|homemade|sweet|savoury|flavoured|lactose free|gluten free|dairy free|organic|dried|frozen|canned|pickled|stewed|mashed|ground|instant|skim|evaporated|condensed|sweetened|sugar sweetened|artificially sweetened|baby|white|wholemeal|mixed grain|salted|unsalted|decaffeinated|alcohol-free|crumbed|battered|coated|marinated|whipped|iced|sparkling|takeaway|fast food|reduced fat|low fat|high fat|reduced salt|reduced sugar|lean|diced|sourdough|whole|puffed|glazed|cured|thickened|plant based|whey based|soy based|reduced alcohol|chocolate-coated|milk chocolate-coated|dark chocolate-coated`.split('|'),
);

/** From far to near the name of the food: "Homemade reduced fat frozen sweet apple pie". */
const RANKS = [/^(homemade|takeaway|fast food)$/, /fat$|free$|salt$|sugar$|skim|organic|decaffeinated|sweetened|salted/, /^(frozen|canned|dried|instant|pickled|iced|sparkling)$/, /./];
const rank = (s: string) => RANKS.findIndex((r) => r.test(s));

/** Shapes and forms, which read better after the name. */
const FORM = /^(flakes|biscuit|stick|extruded|pellets|beverage|bar|cone|tub|sandwich|dry mix|powder|paste|granules|liquid|tablet|strips|dry|skinless|sashimi style|instant dry mix|snack|topped|whole|unpeeled|unprocessed|concentrate|with .*)$/;
/** Foods that are a mix, where one piece would not describe the whole. */
const MIX = /^(mixed|ready meal|coffee$|mixed dish|hamburger|meat alternative|medical|snack pack|spread$|water$|soft drink$|energy drink|seafood|fat$|fat or oil|intense sweetener|infant|toddler|oral|protein drink|protein powder|.*burger$|chicken wrap$|snack bar$|muesli or snack bar$)/i;
/** Products of a food, which follow its name: "Tomato paste". */
const PRODUCT = /^(chips|paste|puree|milk|cream|wedges|water or juice|powder|white \(albumen\)|white|yolk|straws|gems|hash brown)$/;
const HAS_PRODUCTS = /^(coconut|tomato|potato|sweet potato|egg|milk|acai)$/i;
const CUT = /^(steak|roast|chop|roasting piece|cutlet|medallion)$/;
const BIG_FRUIT = /^(apple|apricot|banana|date|fig|mandarin|mango|nectarine|peach|pear|plum|prune)$/i;

/** Foods whose details follow, as in "Beef rump steak". */
const MEAT =
  /^(beef|meat pigeon|lamb|pork|pork & beef|veal|chicken|turkey|duck|goat|mutton|kangaroo|camel|buffalo|emu|ostrich|venison|crocodile|rabbit|quail|goose|pheasant|pigeon|guinea fowl|ham|bacon|turtle|dugong|echidna|possum|wallaby|goanna|snake|mutton-bird|pig \(pork\)|bandicoot)( \(.*\))?$/i;

/** Words that only sort foods into kinds, so the next piece is the real name. */
const KIND_ONLY = /^(nut|confectionery|confectionary|savoury snack|snack)$/i;
/** Details that are a name of their own, as in "Fish, eel". */
const COMPLETE =
  /^(cheesecake|brownie\b.*|lamington|eel|cabanossi|chorizo|bratwurst|rosella|mettwurst|coconut ice|rocky road|truffle|almond meal|damper|focaccia|ciabatta|naan|pita|pumpernickel|watermelon|rockmelon|honey dew|nashi|hummus|taramosalata|tzatziki|bircher|muesli|california roll|liverwurst|scone|tabasco|aioli|tahini|caramels|lasagne|chicken egg|gingerbread|shortbread|lollies|butterscotch|marshmallow|ghee|margarine|copha|dripping|lard|edamame|allsorts|creaming soda|mocha|espresso|macchiato|long black|short black|scallopini|kabana|bruschetta|lemonade|dry ginger ale.*|energy drink, v|lucozade|tonic water|soda water)$/i;

const PLURAL: Record<string, string> = Object.fromEntries(
  `Bean,Pea,Chickpea,Lentil,Prawn,Scallop,Mussel,Oyster,Olive,Cherry,Grape,Blueberry,Raspberry,Strawberry,Blackberry,Cranberry,Mulberry,Seed,Snow pea,Sugar snap pea,Brussels sprout,Sprout,Currant,Almond,Cashew,Hazelnut,Macadamia,Peanut,Pecan,Pistachio,Walnut,Chestnut,Lupin,Sausage,Dumpling,Goji berry,Vine leaf,Onion ring,Raisin,Sultana,Potato,Carrot,Mushroom,Sardine,Nut,Noodle`
    .split(',')
    .map((w) => [w.toLowerCase(), w.replace(/([^aeiou])y$/, '$1ie').replace(/(to)$/, '$1e').replace(/leaf$/, 'leave').replace(/$/, 's').toLowerCase()]),
);
PLURAL.brazil = 'brazil nuts';
PLURAL.pine = 'pine nuts';

const NUTRIENT = /^(?:(?:added )?(?:vitamins? (?=[A-Z]))?(?:vitamins?|minerals|calcium|folate|iron|phytosterols|fibre|protein|caffeine|omega 3 polyunsaturates|omega-3 fatty acids|B\d+|[ACDE]|Ca|Fe|Zn|Mg)(?: & | and |$))+$/;

const ADDED = /^(with )?added (?:(?:sugars?|salt|milk solids|fruit juice|fibre)(?:,| &| and) )?(?=.*\b(vitamins?|minerals|calcium|folate|iron|phytosterols|fibre|protein|caffeine|omega|Ca|Fe|Zn)\b)[^()]*$/;

/** "added vitamins B1", "B2", "E & folate", "Fe & Zn" is one fact, split by its own commas. */
function joinNutrients(segments: string[]): string[] {
  const out: string[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length) out.push(run.join(', '));
    run = [];
  };
  for (const s of segments) {
    const [, bare, brand] = s.match(/^(.+) (\([^()]+\))$/) ?? [undefined, s];
    if (run.length ? NUTRIENT.test(bare) : ADDED.test(bare)) run.push(bare);
    else {
      flush();
      out.push(s);
      continue;
    }
    if (brand) {
      flush();
      out.push(brand);
    }
  }
  flush();
  return joinLists(out);
}

/** "ham", "cheese & tomato" is one list. */
const joinLists = (segments: string[]) =>
  segments.reduce<string[]>((out, s) => {
    const last = out.at(-1);
    if (last && !/^(with|added|in|no|made|filled) /.test(s) && /^[a-z]+( [a-z]+)?( or | & )[a-z]+$/.test(s) && /^[a-z]+$/.test(last) && !COOKING.has(s) && !FRONT.has(last) && !COOKING.has(last) && !MINOR.test(last) && !FORM.test(last)) out[out.length - 1] = `${last}, ${s}`;
    else out.push(s);
    return out;
  }, []);

function addedNutrients(segment: string): string {
  const words = segment.replace(/added |vitamins? (?=[A-Z])/g, '');
  const kinds = [
    /\bsugars?\b/.test(words) && 'sugar',
    /\bsalt\b/.test(words) && 'salt',
    /milk solids/.test(words) && 'milk solids',
    /fruit juice/.test(words) && 'fruit juice',
    /vitamin|\b(B\d+|[ACDE]|folate)\b/.test(words) && 'vitamins',
    /\b(Fe|Zn|Mg|minerals|iron)\b/.test(words) ? 'minerals' : /\b(Ca|calcium)\b/.test(words) && 'calcium',
    /fibre/.test(words) && 'fibre',
    /protein/.test(words) && 'protein',
    /caffeine/.test(words) && 'caffeine',
    /phytosterols/.test(words) && 'plant sterols',
    /omega/.test(words) && 'omega-3',
  ].filter(Boolean);
  return `with added ${kinds.length > 1 ? `${kinds.slice(0, -1).join(', ')} & ${kinds.at(-1)}` : kinds[0]}`;
}

/** Splits at commas that are not inside brackets. */
const split = (name: string) => name.split(/, (?![^(]*\))/).map((s) => s.trim()).filter(Boolean);

const isAdjective = (s: string) => s.split(' ').length <= (s.includes('&') ? 5 : 3) && !/\d|[()]|\b(with|without|added|from|in|and|or|for|of|made|no|only|free|flavours|centre|filling|filled|sauce|oil|topped|containing|various|type|brand)\b/i.test(s);

function parse(name: string): Part[] {
  const text = REWORDED.reduce((s, [from, to]) => s.replace(from, to), name.replace(DRY_HEAT, dryHeat).replace(MOIST_HEAT, (methods) => (/boiled/.test(methods) ? 'boiled or steamed' : 'steamed')));
  const canned = text.match(/^(\w+(?: salad)?), (?:(\w+), )?canned in (.+), (syrup|juice) only$/);
  if (canned) return [{ text: `${canned[4]} from ${canned[2] ? `${canned[2]} ` : ''}${canned[1].toLowerCase()} canned in ${canned[3]}`, place: 'head' }];
  const [first, ...rest] = split(text);
  const isEgg = first === 'Egg';
  const segments = joinNutrients(rest);
  const isMeat = MEAT.test(first);
  const isMinor = (s: string) => MINOR.test(s) && !(isMeat && /^(fillet|processed luncheon meat)$/.test(s));
  const isPulse = /^(bean|pea|chickpea|lentil)$/i.test(first) && segments.some((s) => COOKING.has(s) && s !== 'raw' && s !== 'uncooked');
  const parts: Part[] = [{ text: first, place: 'head' }];
  let named = false;
  let kind = '';
  let cooked = false;

  for (const segment of segments) {
    const bracket = !named && !isMeat && !MIX.test(first) && !/(\d%|fat)\)$/.test(segment) ? segment.match(/^([^()]+) (\([^()]+\))$/) : null;
    const s = bracket && isAdjective(bracket[1]) ? bracket[1] : segment;
    const add = (place: Part['place'], t = s) => parts.push({ text: t, place });
    const fat = s.match(/^((?:regular|reduced|low|high|skim|full cream|extra light|light)(?: fat)?) \(([<>~]*)([\d.-]+)%(?: fat)?\)$/);
    if (COOKING.has(s)) {
      add(cooked ? 'tail' : 'cook');
      cooked = true;
    } else if (ADDED.test(s)) {
      add('tail', addedNutrients(s));
      add('hidden');
    } else if (fat) {
      add(/^regular/.test(fat[1]) ? 'hidden' : 'front', fat[1]);
      add('tail', `${fat[2].replace('~', '')}${fat[3]}% fat`);
    } else if (HAS_PRODUCTS.test(first) && PRODUCT.test(s) && !named) {
      named = true;
      parts.push({ text: s.replace(' (albumen)', ''), place: 'head' });
    } else if (isEgg && (s === 'chicken' || s === 'whole')) add('hidden');
    else if (/^yoghurt$/i.test(first) && s === 'natural') add('front');
    else if (isMeat && named && CUT.test(parts[1]?.place === 'head' ? parts[1].text : '') && isAdjective(s) && !FRONT.has(s) && !isMinor(s) && !/^(untrimmed|semi-trimmed|boneless|fat only|rind)/.test(s)) {
      parts[1].text = `${s} ${parts[1].text}`;
    } else if (isMinor(s) || (isPulse && s === 'dried')) add('hidden');
    else if (isMeat && !named && isAdjective(s) && !FRONT.has(s) && !isMinor(s) && !/^(with|fat only|untrimmed|semi-trimmed|boneless|all |wild caught|farmed|processed|fully-trimmed)/.test(s)) {
      named = true;
      parts.push({ text: s, place: 'head' });
    } else if (KIND_ONLY.test(first) && !named) {
      named = true;
      parts[0].place = 'hidden';
      add('head');
    } else if (COMPLETE.test(s) && !named) {
      named = true;
      parts[0].place = 'hidden';
      for (const p of parts) if (/^(sweet|savoury)$/.test(p.text)) p.place = 'hidden';
      add('head');
    } else if (FRONT.has(s)) add(isMeat ? 'tail' : 'front');
    else if (!isMeat && !named && !MIX.test(first) && !FORM.test(s) && isAdjective(s)) {
      named = true;
      kind = s;
    } else if (/^added (?!fat$)/.test(s) || s === 'added fat') add('tail', `with ${s}`);
    else add('tail');
    if (bracket && s === bracket[1]) parts.push({ text: bracket[2], place: /sodium|albumen|rumball/.test(bracket[2]) ? 'hidden' : 'tail' });
  }
  if (kind) parts.push({ text: kind, place: 'front' });
  return parts;
}

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Keeps capitals only where they belong to a proper name or an abbreviation. */
const lowerFirst = (s: string) => (/^([A-Z][a-z&]+( [&a-z(]|$|-|\/)|[A-Z][a-z]+ [a-z])/.test(s) && !PROPER.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const PROPER = /^(Asian|Atlantic|Australian|Pacific|Chinese|French|Greek|Italian|Indian|Lebanese|Mexican|Turkish|Spanish|Japanese|Thai|Milo|Nesquik|Queensland|Sydney|Brussels|King|Mature English|Packham|Moreton|Yorkshire|Worcestershire|Anzac|Western|Danish|Swiss|Swedish|Edam|Vegemite|Promite|Hawaiian|English|African|Salada|John|Spam|Kabana|Tarte)\b/;

function write(parts: Part[], extra: string[]): string {
  const at = (place: Part['place']) => parts.filter((p) => p.place === place).map((p) => p.text);
  const named = at('front');
  const all = parts.map((p) => p.text).join(' ');
  const heads = at('head');
  const plural = (h: string) => (BIG_FRUIT.test(h) && /canned|dried|stewed|frozen/.test(all) ? lowerFirst(`${h}${/ch$/i.test(h) ? 'es' : /mango$/i.test(h) ? 'es' : 's'}`) : PLURAL[h.toLowerCase()]);
  const head = heads.map((h, i) => (i ? h : ((heads.length === 1 ? plural(h) : undefined) ?? lowerFirst(h)))).join(' ');
  const lead = [...at('cook').map((c) => (c === 'dry-heated' ? 'roasted, fried or grilled' : c)), ...named.toSorted((a, b) => rank(a) - rank(b)).map(lowerFirst), head].join(' ');
  const start = lead.replace(/\b(\w{4,})s? \1\b/i, '$1');
  return [...at('tail'), ...extra.map(lowerFirst)].reduce((s, t, i) => s + (t.startsWith('(') || (!i && /^(with|without|in|from|made|canned in|for|topped with|filled with)\b/.test(t)) ? ' ' : ', ') + t, upperFirst(start));
}

/**
 * Everyday names for the official ones, such as "Boiled haricot beans" for "Bean, haricot, dried, boiled, drained".
 * Two different official names never come out the same: a detail left out comes back where it tells two foods apart, or else the official name stays.
 */
export function plainNames(foods: { id: string; name: string }[], handwritten: Record<string, string>): Map<string, string> {
  const parsed = foods.map((f) => ({ ...f, parts: parse(f.name) }));
  const names = new Map(parsed.map((f) => [f.id, handwritten[f.name] ?? write(f.parts, [])]));
  for (const clash of clashes(parsed, names)) {
    const hidden = clash.map((f) => f.parts.filter((p) => p.place === 'hidden').map((p) => p.text));
    clash.forEach((f, i) => {
      const telling = hidden[i].filter((t) => !hidden.every((h) => h.includes(t)));
      const nutrients = telling.find((t) => ADDED.test(t));
      const parts = nutrients ? f.parts.map((p) => (p.text === addedNutrients(nutrients) ? { ...p, text: nutrients.replace(/^(with )?/, 'with ') } : p)) : f.parts;
      if (!handwritten[f.name]) names.set(f.id, write(parts, telling.filter((t) => t !== nutrients)));
    });
  }
  for (const clash of clashes(parsed, names)) for (const f of clash) if (!handwritten[f.name]) names.set(f.id, f.name);
  return names;
}

function clashes<T extends { id: string; name: string }>(foods: T[], names: Map<string, string>): T[][] {
  return Object.values(Object.groupBy(foods, (f) => names.get(f.id)!.toLowerCase())).filter((g): g is T[] => new Set(g!.map((f) => f.name)).size > 1);
}

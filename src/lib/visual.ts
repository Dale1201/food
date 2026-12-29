import { formatAmount } from './format';
import type { FoodDetail, Portion } from './types';

export type PieceShape = 'egg' | 'slice' | 'long' | 'round';
export type Visual =
  | { type: 'spoons'; ml: number; count: number; size: 'tablespoon' | 'teaspoon' }
  | { type: 'cups'; cups: number }
  | { type: 'pieces'; count: number; unit: string; unitGrams: number; shape: PieceShape }
  | { type: 'plate'; areaCm2: number };

// Australian metric measures.
export const TABLESPOON_ML = 20;
export const TEASPOON_ML = 5;
export const CUP_ML = 250;
export const CARD_CM2 = 8.8 * 6.3;

const MIN_TABLESPOONS_ML = 18;
const MAX_SPOONS_ML = 80;
const MAX_PIECES = 12;
const MIN_PIECES = 0.2;
const MAX_CUPS = 12;
const MAX_PLATE_CM2 = 300;
const CUT_THICKNESS_CM = 2;
// Whole meat and fish; the source densities are for diced or flaked pieces with air gaps.
const FLESH_DENSITY = 1.05;

const CUT_CATEGORY =
  /^(beef and veal|lamb and mutton|pork|chicken|other poultry|kangaroo|feathered game|other mammalian game|wild harvested mammalian meat|liver|kidney|fin fish, fresh, frozen|wild caught finfish|smoked fish|eel|tofu and tempeh|(beef|pork|poultry|lamb, veal, and game|finfish and shellfish) products)$/i;
const NOT_A_CUT =
  /mince|ground|diced|shredded|strips?\b|crustaceans|mollusks|broth|canned|giblets|bacon|\broe\b|caviar|jellyfish|crackling|chitterlings|separable fat|, (fat|skin)(,|$)/i;
const NOT_SCOOPED =
  /bread|burger|sandwich|\bsubs\b|pizza|pastr|pancake|muffin|cake|scone|doughnut|crumpet|biscuit|baked products|\bbars?\b|sushi|dumpling|taco|burrito|egg dishes|crumbed|battered|sausage|frankfurt|bacon|\bham\b|delicatessen|luncheon|comminuted|cone varieties|fast foods/i;
const PIECE = new RegExp(
  `\\b(${[
    'almond|apple|apricot|avocado|bagel|baguette|ball|banana|bar|beetroot|berry|biscuit|brownie|bun|burger|burrito|capsicum|carrot|cherry|chip|chocolate',
    'cob|cookie|cracker|crispbread|croissant|crumpet|cube|cucumber|cupcake|date|donut|doughnut|drumstick|dumpling|ear|eclair|egg|eggplant|falafel|fig',
    'frankfurt|frankfurter|friand|fritter|fruit|gherkin|grape|grapefruit|kebab|kiwifruit|lamington|leek|lemon|lime|link|lolly|lychee|mandarin|mango',
    'marshmallow|meatball|meringue|muffin|mushroom|nectarine|nugget|nut|olive|onion|orange|oyster|pancake|parsnip|patty|peach|peanut|pear|pepper|pie',
    'pikelet|pita|plum|potato|prawn|pretzel|prune|radish|rasher|roll|samosa|sandwich|sardine|sausage|scallop|schnitzel|scone|slice|slider|spear|square',
    'taco|tangerine|tart|toast|tomato|tortilla|waffle|wafer|wing|wrap|zucchini',
  ].join('|')})\\b`,
  'i',
);
const NOT_A_PIECE = /yield|\bjar\b|bowl|packet|package|serve|family|split|dough|skin|liquid|\brow\b/i;
// USDA names fresh produce and eggs by size alone, such as "1 medium".
const BARE_SIZE = /^(extra |very )?(small|medium|large)$/i;
const SIZED_CATEGORY = /^(vegetables and vegetable products|fruits and fruit juices|dairy and egg products)$/i;

const unitName = (p: Portion) => p.label.slice(2).replace(/\s*[(\d].*$/, '').replace(/,/g, '').trim();

function pieceUnit(name: string, category: string, portions: Portion[], grams: number, isCut: boolean): Portion | null {
  const units = portions.filter((p) => {
    if (!p.label.startsWith('1 ') || NOT_A_PIECE.test(p.label)) return false;
    const unit = unitName(p);
    if (BARE_SIZE.test(unit)) return SIZED_CATEGORY.test(category);
    // A drumstick says little about a food that is the whole bird, so a cut only counts in units it is named after.
    return PIECE.test(unit) && (!isCut || /slice|rasher|patty/i.test(unit) || name.toLowerCase().includes(unit.split(' ')[0].toLowerCase()));
  });
  if (!units.length) return null;
  const chosen = units.find((p) => p.grams === grams) ?? units.find((p) => p.isDefault) ?? units.find((p) => /medium|regular/i.test(p.label));
  return chosen ?? [...units].sort((a, b) => a.grams - b.grams)[Math.floor((units.length - 1) / 2)];
}

function shapeOf(unit: string, name: string): PieceShape {
  const text = BARE_SIZE.test(unit) ? name : unit;
  if (/^eggs?\b(?! roll)/i.test(text)) return 'egg';
  if (/slice|square|toast|cracker|waffle|sandwich|ravioli/i.test(text)) return 'slice';
  if (/\bbars?\b|finger|sausage|frankfurt|\blink|banana|carrot|rasher|cob|baguette|wrap|spear|zucchini|cucumber|wedge|chip|kebab|spring roll|sausage roll|burrito|\bear\b/i.test(text)) return 'long';
  return 'round';
}

export function visualFor(food: Pick<FoodDetail, 'name' | 'category' | 'chain' | 'density' | 'portions'>, grams: number): Visual | null {
  const category = food.category ?? '';
  // Menus have sections with the same names as cuts, such as "Chicken".
  const isCut = !food.chain && CUT_CATEGORY.test(category);
  const unit = pieceUnit(food.name, category, food.portions, grams, isCut);
  if (unit) {
    const count = grams / unit.grams;
    const label = unitName(unit);
    if (count >= MIN_PIECES && count <= MAX_PIECES) return { type: 'pieces', count, unit: label, unitGrams: unit.grams, shape: shapeOf(label, food.name) };
  }
  if (isCut && !NOT_A_CUT.test(food.name)) {
    const areaCm2 = grams / FLESH_DENSITY / CUT_THICKNESS_CM;
    return areaCm2 <= MAX_PLATE_CM2 ? { type: 'plate', areaCm2 } : null;
  }
  if (!food.density || NOT_SCOOPED.test(category)) return null;
  const ml = grams / food.density;
  if (ml < MIN_TABLESPOONS_ML) return { type: 'spoons', ml, count: ml / TEASPOON_ML, size: 'teaspoon' };
  if (ml < MAX_SPOONS_ML) return { type: 'spoons', ml, count: ml / TABLESPOON_ML, size: 'tablespoon' };
  const cups = ml / CUP_ML;
  return cups <= MAX_CUPS ? { type: 'cups', cups } : null;
}

const FRACTIONS: [number, string][] = [[0, ''], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'], [1, '']];

const nearest = (n: number): [value: number, glyph: string] => {
  if (n >= 5) return [Math.round(n), ''];
  const least = Math.max(0.25, n);
  const whole = Math.floor(least);
  const gap = ([value]: [number, string]) => Math.abs(value - (least - whole));
  const [value, glyph] = FRACTIONS.reduce((best, f) => (gap(f) < gap(best) ? f : best));
  return [whole + value, glyph];
};

/** The amount a caption names, so the drawing beside it shows the same. */
export const roundMeasure = (n: number) => nearest(n)[0];

export function formatFraction(n: number): string {
  const [value, glyph] = nearest(n);
  return `${Math.floor(value) || ''}${glyph}`;
}

export function describeVisual(v: Visual): string {
  const about = (n: number, word: string) => {
    const amount = formatFraction(n);
    return `${n < 0.125 ? 'Less than' : 'About'} ${amount} ${word}${n < 1 || amount === '1' ? '' : 's'}`;
  };
  switch (v.type) {
    case 'spoons':
      return about(v.count, v.size);
    case 'cups':
      return about(v.cups, 'cup');
    case 'pieces':
      return `About ${formatFraction(v.count)} × ${v.unit} (${formatAmount(v.unitGrams)} g each)`;
    case 'plate':
      return `${about(v.areaCm2 / CARD_CM2, 'playing card')} in size, ${CUT_THICKNESS_CM} cm thick`;
  }
}

/** Fill height of a half-sphere spoon, 0-1, for a share of its volume. */
export function spoonLevel(share: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const h = (lo + hi) / 2;
    if ((h * h * (3 - h)) / 2 < share) lo = h;
    else hi = h;
  }
  return (lo + hi) / 2;
}

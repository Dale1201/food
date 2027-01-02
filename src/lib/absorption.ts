import { referenceTarget } from './nrv';
import type { NutrientKey } from './nutrients';
import { priorityWeights } from './priority';
import type { Diet, Profile } from './profile';
import type { FoodDetail } from './types';

const SOURCES = {
  ironDiet: { title: 'Iron and vegetarian diets, Med J Aust 2013', url: 'https://www.mja.com.au/journal/2013/199/4/iron-and-vegetarian-diets' },
  tea: { title: 'Tea drinking and iron status, J Hum Nutr Diet 2004', url: 'https://pubmed.ncbi.nlm.nih.gov/14718031/' },
  coffee: { title: 'Coffee and iron absorption, Am J Clin Nutr 1983', url: 'https://pubmed.ncbi.nlm.nih.gov/6402915/' },
  oxalate: { title: 'Oxalate content of foods, Asia Pac J Clin Nutr 1999', url: 'https://pubmed.ncbi.nlm.nih.gov/24393738/' },
  oil: { title: 'Oil and salad vitamins, Am J Clin Nutr 2017', url: 'https://pubmed.ncbi.nlm.nih.gov/28814399/' },
} as const;

export type TipId = 'add-vitamin-c' | 'vitamin-c-helps-iron' | 'iron-without-tea' | 'tea' | 'coffee' | 'oxalate' | 'add-fat';

export interface Tip {
  id: TipId;
  title: string;
  text: string;
  source: { title: string; url: string };
}

type Amounts = Partial<Record<NutrientKey, number>>;
type TipFood = Pick<FoodDetail, 'name' | 'category' | 'nutrients'>;

interface Context {
  name: string;
  category: string;
  diet: Diet;
  amounts: Amounts;
  cholesterolPer100: number | undefined;
}

interface Rule {
  id: TipId;
  nutrient: NutrientKey;
  source: keyof typeof SOURCES;
  /** `nutrient` replaces the rule's own when the tip turns out to be about another. */
  tip: (c: Context) => { title: string; text: string; nutrient?: NutrientKey } | null;
}

const MAX_TIPS = 3;
const MEANINGFUL_SHARE = 0.1;
const IRON_RICH_SHARE = 0.25;
const FAT_SOLUBLE_SHARE = 0.2;
// About 30 mg in a meal offsets the phytate in it (Siegenberg 1991).
const HELPFUL_VITAMIN_C_MG = 30;
const LOW_FAT_G = 3;
// Meat, fish, egg and most dairy dishes exceed this, so what is left has only plant or added iron.
const MAX_PLANT_CHOLESTEROL_MG = 2;

const oneOf = (starts: string[]) => new RegExp(`^(${starts.join('|')})`, 'i');

const PLANT_IRON = oneOf([
  'beans', 'mature legumes', 'legume and pulse products', 'legumes and legume products', 'dishes where mature legumes', 'legume based dips',
  'tofu and tempeh', 'protein based meat substitutes', 'vegetable and legume based meat', 'leaf vegetables', 'peas and edible',
  'mixtures of two or more vegetables', 'vegetables and (vegetable products|sauce)', 'salads, vegetable based$', 'breads?, and bread rolls',
  'flat breads', 'english-style muffins', 'breakfast cereal(?! beverages)', 'porridge', 'grains \\(other', 'cereal grains and pasta',
  'pasta and noodles', 'nut and seed products', 'mixed nuts', 'other nuts', 'peanuts$', 'seeds$',
]);
const EATEN_WITH_FRUIT = oneOf(['breakfast cereal', 'porridge', 'nut and seed products', 'mixed nuts', 'other nuts', 'peanuts$', 'seeds$']);
const VEGETABLES = [
  'leaf vegetables', 'broccoli', 'cabbage', 'other fruiting vegetables', 'other root vegetables', 'squash and zucchini', 'stalk vegetables',
  'peas and edible', 'sprouts', 'tomato$', 'mixtures of two or more vegetables', 'salads, vegetable based$', 'vegetables and vegetable products',
];
const FAT_SOLUBLE_SOURCE = oneOf([...VEGETABLES, 'carrots', 'pumpkin', 'beans', 'other vegetables']);
const VITAMIN_C_SOURCE = oneOf([
  ...VEGETABLES, 'potatoes', 'vegetable juices', 'vegetables and sauce', 'berry fruit', 'oranges', 'lemons and limes', '(other )?citrus fruit', 'other fruit$',
  'other (stone|pome) fruit', 'tropical and subtropical fruit', 'mixtures of two or more groups of fruit', 'fruit juices', 'fruit and(/or)? vegetable juice',
  'fruits and fruit juices', 'wild harvested (fruits|vegetables)',
]);
// Cooking ingredients, seasonings and infant food, which are not eaten as a serving with a meal.
const NOT_A_SERVING =
  /^(?!bread|pasta|noodle|.*\bfrom\b.*flour).*flour|starch|\b(soy|seed|almond) meal\b|cornmeal|breadcrumbs|gluten(?! free)|isolate|(protein|juice) concentrate|undiluted|powder|dehydrated|dry form|semolina|tapioca|arrowroot|bran, (crude|unprocessed)|wheat germ|seaweed|spirulina|\bpaste\b|pickle|chilli \(|peppers, (chili|hot|jalapeno|serrano|ancho)|garlic,|wasabi|lemon (peel|grass)|parsley|preserved|pie mix|relish|^tomato (products|sauce)|^(fungi|pepeao|radishes).*dried|for use in|\binfant\b|meat extender/i;

const shareOf = (key: NutrientKey, amount = 0) => amount / (referenceTarget(key) ?? Infinity);

const hasPlantIron = (c: Context, share: number) =>
  PLANT_IRON.test(c.category) &&
  !NOT_A_SERVING.test(c.name) &&
  c.cholesterolPer100 !== undefined &&
  c.cholesterolPer100 <= MAX_PLANT_CHOLESTEROL_MG &&
  shareOf('iron', c.amounts.iron) >= share;

const givesVitaminC = (c: Context) => (c.amounts.vit_c ?? 0) >= HELPFUL_VITAMIN_C_MG;

function highOxalatePlant(name: string): string | null {
  if (/^chard, swiss/i.test(name)) return 'Silverbeet';
  return /^(spinach|silverbeet|rhubarb|new zealand spinach)\b(?!, (water|wild)| souffle)/i.exec(name)?.[1] ?? null;
}

const RULES: Rule[] = [
  {
    id: 'oxalate',
    nutrient: 'calcium',
    source: 'oxalate',
    tip: (c) => {
      const plant = highOxalatePlant(c.name);
      if (!plant || shareOf('calcium', c.amounts.calcium) < MEANINGFUL_SHARE) return null;
      const uptake = /^spinach/i.test(plant) ? 'only about 5%' : 'only a little';
      const others = c.diet === 'vegan' ? 'tofu set with calcium, fortified soy drink or kale' : 'milk, yoghurt or tofu set with calcium';
      return {
        title: 'Its calcium is hard to absorb',
        text: `${plant} is high in oxalate, which binds its calcium, so you absorb ${uptake}. Better sources include ${others}.`,
      };
    },
  },
  {
    id: 'add-vitamin-c',
    nutrient: 'iron',
    source: 'ironDiet',
    tip: (c) => {
      if (givesVitaminC(c) || !hasPlantIron(c, MEANINGFUL_SHARE)) return null;
      const partners = EATEN_WITH_FRUIT.test(c.category) ? 'strawberries, kiwifruit or an orange' : 'capsicum, broccoli or an orange';
      return {
        title: 'Add vitamin C for the iron',
        text: `The iron in this is non-haem, a type the body absorbs less easily. Vitamin C in the same meal helps, for example from ${partners}.`,
      };
    },
  },
  {
    id: 'vitamin-c-helps-iron',
    nutrient: 'vit_c',
    source: 'ironDiet',
    tip: (c) =>
      VITAMIN_C_SOURCE.test(c.category) && !NOT_A_SERVING.test(c.name) && givesVitaminC(c)
        ? {
            title: 'Have it with plant foods that contain iron',
            text: 'The vitamin C in this helps you absorb more iron from foods such as lentils, tofu or wholegrain bread in the same meal.',
          }
        : null,
  },
  {
    id: 'add-fat',
    nutrient: 'vit_a',
    source: 'oil',
    tip: (c) => {
      const { fat, vit_a: vitA = 0, retinol = 0, vit_k: vitK } = c.amounts;
      if (!FAT_SOLUBLE_SOURCE.test(c.category) || NOT_A_SERVING.test(c.name) || /juice/i.test(c.name) || fat === undefined || fat >= LOW_FAT_G) return null;
      const hasA = shareOf('vit_a', vitA - retinol) >= FAT_SOLUBLE_SHARE;
      const hasK = shareOf('vit_k', vitK) >= FAT_SOLUBLE_SHARE;
      if (!hasA && !hasK) return null;
      const vitamins = hasA && hasK ? 'vitamins A and K' : hasA ? 'vitamin A' : 'vitamin K';
      return {
        nutrient: hasA ? 'vit_a' : 'vit_k',
        title: 'Eat it with some fat',
        text: `Fat helps you absorb the ${vitamins} in this food, which has little fat itself. Add olive oil, avocado or ${c.diet === 'vegan' ? 'nuts' : 'egg'}.`,
      };
    },
  },
  {
    id: 'iron-without-tea',
    nutrient: 'iron',
    source: 'ironDiet',
    tip: (c) =>
      hasPlantIron(c, IRON_RICH_SHARE)
        ? {
            title: 'Keep tea and coffee for later',
            text: 'Tea and coffee reduce how much of this iron you absorb. If your iron tends to be low, have them between meals.',
          }
        : null,
  },
  {
    id: 'tea',
    nutrient: 'iron',
    source: 'tea',
    tip: (c) =>
      (/^tea, regular, prepared/i.test(c.category) && !/chai mix/i.test(c.name)) || /^beverages, tea, (black|green), brewed/i.test(c.name)
        ? {
            title: 'To absorb more iron, drink it between meals',
            text: 'Tea with a meal reduces the iron you absorb from plant foods. If your iron tends to be low, wait at least an hour after eating.',
          }
        : null,
  },
  {
    id: 'coffee',
    nutrient: 'iron',
    source: 'coffee',
    tip: (c) =>
      /^coffee beverage/i.test(c.category) || /^beverages, coffee, (brewed|instant.*prepared with water)/i.test(c.name)
        ? {
            title: 'To absorb more iron, drink it before a meal',
            text: 'Coffee with a meal, or an hour after it, reduces the iron you absorb. In one small study, coffee an hour before the meal had no effect.',
          }
        : null,
  },
];

/** Shares are of an average adult's target, so people who need more iron are not shown fewer iron tips. */
export function tipsFor(food: TipFood, amounts: Amounts, profile: Profile): Tip[] {
  const estimated = new Set<string>(food.nutrients.filter((n) => n.quality === 'estimated').map((n) => n.key));
  const context: Context = {
    name: food.name,
    category: food.category ?? '',
    diet: profile.diet,
    amounts: Object.fromEntries(Object.entries(amounts).filter(([key]) => !estimated.has(key))),
    cholesterolPer100: food.nutrients.find((n) => n.key === 'cholesterol' && n.quality !== 'estimated')?.per100,
  };
  const weights = priorityWeights(profile);
  const matches = RULES.flatMap((rule) => {
    const tip = rule.tip(context);
    if (!tip) return [];
    const { nutrient = rule.nutrient, ...copy } = tip;
    return [{ rule, nutrient, copy }];
  }).sort((a, b) => weights[b.nutrient] - weights[a.nutrient]);
  // One tip per nutrient comes first, then second tips on the same nutrient.
  const isRepeat = ({ nutrient }: (typeof matches)[number], i: number) => matches.findIndex((m) => m.nutrient === nutrient) < i;
  return [...matches.filter((m, i) => !isRepeat(m, i)), ...matches.filter(isRepeat)]
    .slice(0, MAX_TIPS)
    .map(({ rule, copy }) => ({ id: rule.id, ...copy, source: SOURCES[rule.source] }));
}

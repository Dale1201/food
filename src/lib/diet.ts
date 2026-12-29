import type { Diet } from './profile';

const PLANT = new Set([
  'Apples', 'Beans', 'Berry fruit', 'Berry fruit, commercially sterile', 'Breakfast cereal, wheat based', 'Breakfast cereal, wheat based, fortified',
  'Broccoli, broccolini and cauliflower', 'Cabbage and similar brassica vegetables', 'Carrots', 'Cereal-based milk substitute, plain',
  'Cereal-based milk substitute, plain, fortified', 'Citrus fruit, commercially sterile', 'Dairy milk substitute, yoghurt, unflavoured',
  'Dried fruit and nut mixes', 'Dried vine fruit', 'Grains (other than rice) and grain fractions', 'Leaf vegetables', 'Legume and pulse products',
  'Legume based dips', 'Legume-based milk substitute, plain', 'Legume-based milk substitute, plain, fortified', 'Lemons and limes',
  'Mature legumes and pulses', 'Mature legumes and pulses, commercially sterile', 'Mixed nuts or nuts and seeds', 'Mushrooms',
  'Nut-based milk substitute, plain', 'Nut-based milk substitute, plain, fortified', 'Onion, leek and garlic', 'Oranges', 'Other citrus fruit',
  'Other dried fruit including mixed dried fruit', 'Other fruit', 'Other fruiting vegetables', 'Other milk substitute, plain',
  'Other milk substitute, plain, fortified', 'Other nuts and nut products and dishes', 'Other pome fruit', 'Other root vegetables', 'Other stone fruit',
  'Other stone fruit, commercially sterile', 'Other vegetables', 'Pasta and noodles (other than instant noodles), wheat based',
  'Pasta and noodles, not wheat based', 'Peaches and nectarines', 'Peaches and nectarines, commercially sterile', 'Peanut products', 'Peanuts', 'Pears',
  'Peas and edible-podded peas', 'Pome fruit, commercially sterile', 'Porridge style, oat based', 'Potatoes', 'Pumpkin', 'Rice and rice grain fractions',
  'Seaweeds', 'Seed products', 'Seeds', 'Sprouts', 'Squash and zucchini', 'Stalk vegetables', 'Sweetcorn', 'Tofu and tempeh', 'Tomato', 'Tomato products',
  'Tropical and subtropical fruit, commercially sterile', 'Tropical and subtropical fruit, edible peel', 'Tropical and subtropical fruit, inedible peel',
]);

// Bread and mixed cereals can hold milk or honey, and meat substitutes egg, without the name saying so.
const VEGETARIAN = /^(breads?,|flat breads|english-style muffins|breakfast cereal|eggs,|milk, cow, fluid|milk, non-bovine|cheese, (hard|unripened)|yoghurt, natural|protein based meat substitutes|vegetable and legume based meat substitutes)/i;

const CHEESE_WITHOUT_ANIMAL_RENNET = /cheddar|colby|mozzarella|bocconcini|cottage|cream|quark|ricotta/i;

const PLANT_NAMES = /peanut butter|\b(lima or )?butter\b(?=, (fresh|canned))|coconut milk|honey dew|dairy milk alternative|cream style|^yoghurt(?=,? (almond|cashew|coconut|oat|soy))/gi;
const ANIMAL =
  /\b(meats?|beef|veal|lamb|mutton|pork|ham|bacon|sausages?|chicken|poultry|turkey|duck|fish|salmon|tuna|sardines?|anchov(y|ies)|prawns?|shrimp|crab|oysters?|gelatine?|lard|dripping|suet|omega.?3)\b/i;
const VEGETARIAN_NAME = /^(meat alternative|sausage, vegetarian style)\b/i;
/** Seasoning, frying fat and recipe mixes hide what they are made from. */
const UNSURE = /(?<!un)flavour|(?<!no )added fat|refried|^salad|not further defined|for (use in|making|pasta|homemade)/i;
const EGG_DAIRY_HONEY = /\b(eggs?|milk|dairy|cheese|cream(ed|y)?|butter|ghee|yoghurt|whey|casein|honey|chocolate)\b/i;

export interface DietFacts {
  name: string;
  category: string | null;
  /** Per 100 g. Plants have none, so any amount gives away egg or dairy that the name leaves out. */
  cholesterol: number | undefined;
}

/**
 * The database has no diet data, so this works from the category, the name and cholesterol.
 * It leaves out anything uncertain, so `false` can also mean "not known".
 */
export function suitsDiet(diet: Diet, food: DietFacts): boolean {
  if (diet === 'omnivore') return true;
  const category = food.category ?? '';
  const name = food.name.replace(PLANT_NAMES, '');
  const plant = PLANT.has(category);
  if (!plant && !VEGETARIAN.test(category)) return false;
  if (UNSURE.test(name) || (ANIMAL.test(name) && !VEGETARIAN_NAME.test(name) && !category.startsWith('Eggs'))) return false;
  if (/^cheese/i.test(category) && !CHEESE_WITHOUT_ANIMAL_RENNET.test(name)) return false;
  return diet === 'vegetarian' || (plant && food.cholesterol === 0 && !EGG_DAIRY_HONEY.test(name));
}

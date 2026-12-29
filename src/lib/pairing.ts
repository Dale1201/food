import type { Diet } from './profile';
import { aminoScore, EAA_PATTERN, isAnimalCategory, mixtureScore, type EaaGroup, type EaaProfile } from './protein';
import { scale } from './serving';
import type { FoodDetail } from './types';

type Role = 'legume' | 'grain' | 'nuts' | 'dairy' | 'egg' | 'meat' | 'soy';

interface Amount {
  label: string;
  grams: number;
}

interface PartnerFood {
  id: string;
  name: string;
  role: Role;
  /** Also suits sweet foods, breakfast cereals and snacks. */
  sweet?: true;
  /** Ordinary amounts, smallest first. */
  amounts: Amount[];
}

export interface PairingPartner extends PartnerFood {
  profile: EaaProfile;
  proteinPer100: number;
}

// Ready to eat, and none that food safety advice tells pregnant women to avoid, such as tahini.
// Listed in the order they are offered.
export const PAIRING_PARTNERS: PartnerFood[] = [
  { id: 'fsanz-F005177', name: 'Cooked lentils', role: 'legume', amounts: [{ label: '½ cup', grams: 100 }, { label: '1 cup', grams: 200 }] },
  { id: 'usda-173801', name: 'Canned chickpeas', role: 'legume', amounts: [{ label: '½ cup', grams: 80 }, { label: '1 cup', grams: 160 }] },
  { id: 'fsanz-F000448', name: 'Canned kidney beans', role: 'legume', amounts: [{ label: '1 small can', grams: 125 }] },
  { id: 'fsanz-F007641', name: 'Cooked brown rice', role: 'grain', amounts: [{ label: '½ cup', grams: 85 }, { label: '1 cup', grams: 170 }] },
  { id: 'fsanz-F001404', name: 'Wholemeal pita', role: 'grain', amounts: [{ label: '1 small', grams: 28 }, { label: '1 regular', grams: 66 }] },
  { id: 'usda-168917', name: 'Cooked quinoa', role: 'grain', amounts: [{ label: '½ cup', grams: 90 }, { label: '1 cup', grams: 185 }] },
  { id: 'fsanz-F006088', name: 'Cashews', role: 'nuts', sweet: true, amounts: [{ label: '1 handful', grams: 36 }] },
  { id: 'usda-170185', name: 'Pistachios', role: 'nuts', sweet: true, amounts: [{ label: '1 handful', grams: 30 }] },
  { id: 'usda-170557', name: 'Pumpkin seeds', role: 'nuts', sweet: true, amounts: [{ label: '1 tablespoon', grams: 10 }, { label: '3 tablespoons', grams: 30 }] },
  { id: 'usda-171265', name: 'Milk', role: 'dairy', sweet: true, amounts: [{ label: '½ cup', grams: 130 }, { label: '1 cup', grams: 260 }] },
  { id: 'usda-171284', name: 'Plain yoghurt', role: 'dairy', sweet: true, amounts: [{ label: '1 tub', grams: 170 }] },
  { id: 'fsanz-F002414', name: 'Cheddar', role: 'dairy', amounts: [{ label: '1 slice', grams: 21 }, { label: '2 slices', grams: 42 }] },
  { id: 'usda-173424', name: 'Boiled egg', role: 'egg', amounts: [{ label: '1 egg', grams: 50 }, { label: '2 eggs', grams: 100 }] },
  { id: 'fsanz-F009300', name: 'Canned tuna', role: 'meat', amounts: [{ label: '1 small can', grams: 95 }] },
  { id: 'fsanz-F002804', name: 'Roast chicken thigh', role: 'meat', amounts: [{ label: '1 thigh', grams: 110 }] },
  { id: 'usda-172448', name: 'Firm tofu', role: 'soy', amounts: [{ label: '½ cup', grams: 130 }, { label: '1 cup', grams: 260 }] },
];

const MIN_SERVING_PROTEIN = 2.5;
const MAX_SUGGESTIONS = 5;
// A partner only helps an unmeasured food if it clearly has amino acid to spare.
const RICH = 1.1;

const NOT_VEGETARIAN: Role[] = ['meat'];
const NOT_VEGAN: Role[] = ['meat', 'dairy', 'egg'];

function suitsDiet({ role }: PartnerFood, diet: Diet): boolean {
  switch (diet) {
    case 'vegan':
      return !NOT_VEGAN.includes(role);
    case 'vegetarian':
      return !NOT_VEGETARIAN.includes(role);
    case 'omnivore':
      return true;
  }
}

const SWEET_CATEGORY = /\bsweets?\b|cake|confectionery|breakfast cereal|muesli|porridge|\bfruits?\b|\bbars\b|\bsnacks?\b/i;
const SWEET_NAME = /\b(cakes?|cookies?|doughnuts?|muffins?|danish|pies?|pancakes?|waffles?|toaster pastries|sweet rolls?|ice cream cones?|oats|muesli|granola)\b/i;
const NOT_SWEET_NAME = /\b(bread|english|bagels?|savoury|pot pie)\b/i;
// Baby food must not come with advice to add nuts, and nobody pairs a drink.
// USDA keeps whole fruit and juice in one category, so there the name decides.
const SKIPPED_CATEGORY = /infant|baby|beverage|coffee|(?<!^fruits and fruit )juice|drinks|milk substitute/i;
const SKIPPED_NAME = /soymilk|^[^,]*\b(juice|nectar)\b/i;

const isSweet = (category: string, name: string) => SWEET_CATEGORY.test(category) || (SWEET_NAME.test(name) && !NOT_SWEET_NAME.test(name));

type PlantGroup = 'legume' | 'grain' | 'nuts' | 'vegetable';

function plantGroup(category: string, name: string): PlantGroup | null {
  if (/legume|pulse|\bbeans?\b|\bpeas\b/i.test(category)) return /peanut/i.test(name) ? 'nuts' : 'legume';
  if (/grain|cereal|bread|biscuit|\brice\b|pasta|noodle|flour|corn|cake|pastry|doughnut|baked products/i.test(category)) return 'grain';
  if (/\bnuts?\b|seed|peanut/i.test(category)) return 'nuts';
  return /vegetable|potato|^(broccoli|carrots|mushrooms|onion|pumpkin|sprouts|squash|tomato( products)?$|sides$)/i.test(category) ? 'vegetable' : null;
}

/** What each group is usually short on; vegetables vary. */
const TYPICAL_GAP: Record<PlantGroup, EaaGroup | null> = { legume: 'saa', grain: 'lys', nuts: 'lys', vegetable: null };

export interface Suggestion {
  id: string;
  name: string;
  amount: Amount;
  score: number;
}

export type Pairing =
  | { kind: 'measured'; gap: EaaGroup; suggestions: Suggestion[] }
  | { kind: 'typical'; basis: 'food_type' | 'estimated'; gap: EaaGroup | null; partners: Pick<PartnerFood, 'id' | 'name'>[] };

type PairedFood = Pick<FoodDetail, 'id' | 'name' | 'category' | 'proteinType' | 'proteinBasis' | 'weakestAa' | 'aminoProfile' | 'proteinPer100'>;

/** One of each role in turn, so the list offers variety. */
function varied<T extends { role: Role }>(partners: T[]): T[] {
  const nth = new Map<Role, number>();
  return partners
    .map((partner) => {
      const round = nth.get(partner.role) ?? 0;
      nth.set(partner.role, round + 1);
      return { partner, round };
    })
    .sort((a, b) => a.round - b.round)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ partner }) => partner);
}

export function pairingFor(food: PairedFood, grams: number, diet: Diet, all: PairingPartner[]): Pairing | null {
  const category = food.category ?? '';
  // Meat and dairy measured just under the pattern reflect the assay, not a gap that needs filling.
  if (food.proteinType !== 'incomplete' || isAnimalCategory(category) || SKIPPED_CATEGORY.test(category) || SKIPPED_NAME.test(food.name)) return null;
  const protein = scale(food.proteinPer100 ?? 0, grams);
  if (protein < MIN_SERVING_PROTEIN) return null;
  const sweet = isSweet(category, food.name);
  const group = plantGroup(category, food.name);
  const partners = all.filter((p) => p.role !== group && suitsDiet(p, diet) && (!sweet || p.sweet));

  const { aminoProfile, weakestAa } = food;
  if (aminoProfile && weakestAa) {
    const complete = partners.flatMap((p) => {
      for (const amount of p.amounts) {
        const mix = mixtureScore([
          { profile: aminoProfile, protein },
          { profile: p.profile, protein: scale(p.proteinPer100, amount.grams) },
        ]);
        if (mix.complete) return [{ id: p.id, name: p.name, role: p.role, amount, score: mix.score }];
      }
      return [];
    });
    return { kind: 'measured', gap: weakestAa, suggestions: varied(complete) };
  }

  if (!weakestAa && !group) return null;
  const basis = food.proteinBasis === 'estimated' ? 'estimated' : 'food_type';
  const gap = weakestAa ?? (group && TYPICAL_GAP[group]);
  const rich = partners.filter((p) => (gap ? p.profile[gap] >= EAA_PATTERN[gap] * RICH : aminoScore(p.profile).complete));
  return rich.length ? { kind: 'typical', basis, gap, partners: varied(rich) } : null;
}

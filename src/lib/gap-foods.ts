import type { ItemPortion } from './day';

/**
 * Foods "Fill my gaps" may suggest, by exact database name, each with a serve people eat.
 * Every profile shares the list, so keep out foods that pregnancy guidance warns about:
 * liver, high-mercury fish, raw or chilled seafood, soft cheese, deli meat, raw sprouts and rockmelon.
 * Foods of one kind are alternatives to each other, and only one is suggested at a time.
 */
const FOODS = {
  greens: [
    ['Spinach, baby, fresh, raw', '2 cups', 85],
    ['Spinach, Mature English, fresh, boiled, drained', '½ cup', 58],
    ['Silverbeet, fresh, boiled, drained', '½ cup', 58],
    ['Kale, fried, no added fat', '½ cup', 72],
    ['Rocket, fresh, raw', '1 packet single serve', 60],
    ['Bok choy, steamed', '1 bok choy', 115],
  ],
  brassica: [
    ['Broccoli, fresh, boiled, drained', '1 cup', 165],
    ['Broccolini, fresh, boiled, drained', '½ bunch', 86],
    ['Brussels sprout, fresh, boiled, drained', '6 brussels sprouts', 126],
    ['Cauliflower, fresh, boiled, drained', '3 pieces medium/large', 132],
  ],
  orange_veg: [
    ['Carrot, mature, peeled, fresh, raw', '1 carrot medium', 129],
    ['Pumpkin, peeled, fresh, baked, no added fat', '2 pieces small', 150],
    ['Sweet potato, orange flesh, peeled, fresh, baked, no added fat', '1 piece medium/large', 94],
  ],
  salad_veg: [
    ['Capsicum, red, fresh, raw', '½ capsicum small', 112],
    ['Tomato, common, raw', '1 tomato medium', 116],
    ['Beetroot, fresh, purple, peeled, boiled, drained', '1 beetroot small/medium', 76],
    ['Asparagus, green, boiled, drained', '1 bunch', 110],
  ],
  peas_beans: [
    ['Pea, green, frozen, boiled, drained', '½ cup', 84],
    ['Bean, green, fresh, boiled, drained', '1 cup', 140],
    ['Corn, fresh on cob, boiled, drained', '1 cob', 157],
  ],
  potato: [['Potato, unpeeled, baked, roasted, fried, stir-fried, grilled or BBQ\'d, no added fat', '1 potato medium', 176]],
  mushroom: [
    ['Mushroom, common, vitamin D enhanced, fresh, fried, no added fat', '½ cup', 80],
    ['Mushroom, common, fresh, fried, no added fat', '½ cup', 82],
  ],
  avocado: [['Avocado, hass, raw', '½ avocado medium', 80]],
  seaweed: [['Seaweed, nori, dried', '2 sheets', 5]],
  legumes: [
    ['Lentil, dried, boiled, drained', '½ cup', 102],
    ['Chickpea, canned, drained', '1 can small', 125],
    ['Bean, red kidney, canned, drained', '1 can small', 125],
    ['Bean, haricot or cannellini, canned, drained', '1 can small', 125],
    ['Bean, black, canned, drained', '1 can small', 125],
    ['Bean, mixed, canned, drained', '1 can small', 125],
    ['Baked beans, canned in tomato sauce, reduced salt', '1 can small', 220],
  ],
  soy: [
    ['Tofu (soy bean curd), firm, as purchased', '4 slices', 140],
    ['Bean, edamame, canned, drained', '1 can small', 125],
    ['Tempeh (fermented soy beans), fried', '1 slice', 50],
  ],
  nuts: [
    ['Nut, almond, with skin, raw, unsalted', '1 handful', 28],
    ['Nut, cashew, raw, unsalted', '1 handful', 36],
    ['Nut, hazelnut, raw, unsalted', '1 handful', 36],
    ['Nut, peanut, without skin, roasted, with oil, unsalted', '1 handful', 36],
    ['Nut, pecan, raw, unsalted', '1 handful', 30],
    ['Nut, pistachio, raw, unsalted', '1 box snack size', 30],
    ['Nut, walnut, raw, unsalted', '1 handful', 30],
    ['Peanut butter, smooth & crunchy, no added sugar or salt', '1 tablespoon', 24],
  ],
  brazil_nuts: [['Nut, brazil, raw or blanched, unsalted', '2 nuts', 7]],
  seeds: [
    ['Seed, pumpkin, hulled & dried', '2 tablespoons', 23],
    ['Seed, sunflower', '1 box snack size', 30],
    ['Seed, chia, dried', '1 tablespoon', 14],
    ['Seed, linseed or flaxseed', '1 tablespoon', 14],
    ['Seed, hemp, dried', '2 tablespoons', 22],
    ['Tahini, sesame seed pulp', '1 tablespoon', 20],
  ],
  citrus: [
    ['Orange, peeled, raw', '1 fruit small/medium', 123],
    ['Mandarin, peeled, raw', '2 mandarins large', 144],
  ],
  berries: [
    ['Strawberry, raw', '1 cup', 150],
    ['Raspberry, raw', '1 punnet', 125],
    ['Blueberry, raw', '1 punnet', 125],
    ['Blackberry, raw', '1 punnet', 125],
  ],
  tropical_fruit: [
    ['Kiwifruit, green (hayward), peeled, raw', '1 kiwifruit', 78],
    ['Kiwifruit, gold, peeled, raw', '1 kiwifruit', 78],
    ['Banana, cavendish, peeled, raw', '1 banana medium', 127],
    ['Mango, peeled, raw', '½ mango medium', 147],
    ['Pineapple, peeled, raw', '2 slices round', 112],
  ],
  orchard_fruit: [
    ['Apple, red skin, unpeeled, raw', '1 apple medium', 166],
    ['Pear, green skin, unpeeled, raw', '1 pear medium', 175],
    ['Peach, yellow, unpeeled, raw', '1 peach small/medium', 119],
    ['Apricot, raw', '3 apricots', 120],
  ],
  dried_fruit: [
    ['Prune (dried plum)', '4 prunes', 32],
    ['Apricot, dried', '1 box snack size', 40],
  ],
  grains: [
    ['Quinoa, cooked in water, no added salt', '1 cup', 192],
    ['Rice, brown, boiled, no added salt', '1 cup', 168],
    ['Barley, pearl, boiled, no added fat or salt', '¾ cup', 142],
    ['Pasta, wholemeal wheat flour, boiled from dry, no added salt', '1 cup', 155],
  ],
  cereal: [
    ['Breakfast cereal, whole wheat, biscuit, added vitamins & minerals (Sanitarium Weet Bix)', '2 biscuits', 34],
    ["Breakfast cereal, wheat bran, pellets, added vitamins & minerals (Kellogg's All Bran)", '1 box single serve', 45],
    ["Breakfast cereal, wheat bran, flakes, added vitamins & minerals (Kellogg's Bran Flakes)", '1 cup', 45],
    ['Muesli, commercial, untoasted or natural, nuts & seeds', '1 cup or sachet single serve', 60],
    ['Porridge, rolled oats, prepared with water', '1 cup or sachet single serve', 198],
  ],
  bread: [
    ['Bread, from wholemeal flour', '2 slices regular', 64],
    ['Bread, mixed grain', '1 slice thick', 48],
    ['Bread, rye, dark, commercial', '1 slice', 40],
    ['Muffin, English style, wholemeal, commercial, toasted', '1 muffin whole', 67],
  ],
  milk: [
    ['Milk, cow, fluid, regular fat (~3.5%)', '1 cup', 257],
    ['Milk, cow, fluid, reduced fat (~1%)', '1 cup', 260],
    ['Milk, cow, fluid, skim (~0.15% fat)', '1 cup', 260],
    ['Soy beverage, regular fat (~3%), added Ca & vitamins A, B1, B2 & B12', '1 cup', 257],
    ['Soy beverage, reduced fat (~1%), added Ca & vitamins A, B1, B2 & B12', '1 cup', 257],
    ['Oat beverage, fluid, added Ca', '1 cup', 262],
    ['Almond beverage, added sugar & vitamins B1, B2, B12, C & Ca', '1 cup', 262],
  ],
  yoghurt: [
    ['Yoghurt, natural, regular fat (~3%)', '1 tub or container', 170],
    ['Yoghurt, natural, reduced fat (~2%)', '1 tub or container', 170],
    ['Yoghurt, natural, low fat (<0.5%)', '1 tub or container', 170],
  ],
  cheese: [
    ['Cheese, cheddar, natural, regular fat', '1 slice sandwich size', 21],
    ['Cheese, cheddar, natural, reduced fat (~25%)', '2 slices sandwich size', 42],
    ['Cheese, cottage, reduced fat', '½ cup', 126],
    ['Cheese, edam', '1 slice sandwich size', 21],
  ],
  egg: [['Egg, chicken, whole, hard-boiled', '2 eggs', 94]],
  seafood: [
    ['Salmon, Atlantic, fillet, grilled, no added fat', '1 fillet small', 98],
    ['Salmon, pink, canned in brine, drained', '1 can individual serve', 95],
    ['Salmon, red, canned in brine, drained', '1 can individual serve', 95],
    ['Sardine, canned in water, drained', '1 can', 125],
    ['Mackerel, canned, drained', '1 fillet large', 106],
    ['Trout, rainbow, aquacultured, baked, no added fat', '1 fillet medium', 102],
    ['Tuna, unflavoured, canned in water, drained', '1 can individual serve', 95],
    ['Barramundi, aquacultured, fillet, grilled, no added fat', '1 fillet medium', 91],
    ['Flathead, fillet, baked, no added fat', '1 fillet medium', 91],
    ['Snapper, fillet, baked, no added fat', '1 fillet medium', 110],
    ['Whiting, King George, fillet, baked, no added fat', '1 fillet medium', 105],
    ['Blue grenadier (hoki), fillet, baked, no added fat', '1 fillet small', 105],
    ['Mussel, blue, steamed', '8 mussels', 96],
    ['Squid or calamari, fried, no added fat', '5 calamari rings', 100],
  ],
  red_meat: [
    ['Beef, rump steak, lean, grilled, no added fat', '1 steak small', 100],
    ['Beef, silverside roast, lean, roasted, no added fat', '2 slices', 104],
    ['Beef, mince, lower fat, stir-fried, no added fat', '100 g', 100],
    ['Lamb, leg roast, lean, roasted, no added fat', '2 slices', 104],
    ['Lamb, steak, boneless, lean, grilled, no added fat', '1 steak small', 100],
  ],
  pork: [
    ['Pork, butterfly steak, lean, grilled, no added fat', '1 steak', 120],
    ['Pork, fillet, fully-trimmed, baked, no added fat', '100 g', 100],
  ],
  poultry: [
    ['Chicken, breast, lean flesh, baked, no added fat', '1 breast small', 133],
    ['Chicken, thigh, lean flesh, baked, no added fat', '1 thigh small', 95],
    ['Turkey, breast, lean flesh, baked, no added fat', '100 g', 100],
  ],
} as const satisfies Record<string, readonly (readonly [name: string, serve: string, grams: number])[]>;

export type GapFoodKind = keyof typeof FOODS;

export interface GapFood {
  name: string;
  kind: GapFoodKind;
  portion: ItemPortion;
}

export const GAP_FOODS: GapFood[] = (Object.keys(FOODS) as GapFoodKind[]).flatMap((kind) =>
  FOODS[kind].map(([name, label, grams]) => ({ name, kind, portion: { label, grams } })),
);

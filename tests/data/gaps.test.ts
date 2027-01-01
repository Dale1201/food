import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { suitsDiet, type DietFacts } from '@/lib/diet';
import { GAP_FOODS } from '@/lib/gap-foods';
import { findGaps, fitsDay, suggestFoods, type Amounts } from '@/lib/gaps';
import type { Goals } from '@/lib/goals';
import { targetsFor } from '@/lib/nrv';
import { DEFAULT_PROFILE, type Diet, type Profile } from '@/lib/profile';
import { gapCandidates, getFood } from '@/lib/queries';
import { kj } from '@/lib/serving';
import { totalsFor } from '@/lib/totals';
import { CUP_ML, TABLESPOON_ML } from '@/lib/visual';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));
const australian = db.all<DietFacts & { id: string; retinol: number; b12: number; omega3: number }>(
  `SELECT f.id, f.name, f.category, max(iif(n.key = 'cholesterol', n.per_100g, NULL)) AS cholesterol, max(iif(n.key = 'retinol', n.per_100g, 0)) AS retinol,
      max(iif(n.key = 'vit_b12', n.per_100g, 0)) AS b12, max(iif(n.key = 'lc_omega3', n.per_100g, 0)) AS omega3
    FROM foods f JOIN food_nutrients n ON n.food_id = f.id WHERE f.region = 'au' GROUP BY f.id`,
);

test('every listed food is in the database once, with energy and measured values', () => {
  const all = gapCandidates(db, 'omnivore');
  expect(all.map((c) => getFood(db, c.id)!.name)).toEqual(GAP_FOODS.map((f) => f.name));
  expect(new Set(all.map((c) => c.id)).size).toBe(all.length);
  expect(all.filter((c) => !c.amounts.energy_kj)).toEqual([]);
});

test('serves in cups and spoons match the density of the food', () => {
  const MEASURES: Record<string, number> = { '½': 0.5, '¾': 0.75 };
  const off = gapCandidates(db, 'omnivore').filter((c) => {
    const [, n, unit] = /^(\S+) (cup|tablespoon)s?$/.exec(c.portion.label) ?? [];
    const density = getFood(db, c.id)!.density;
    if (!unit || !density) return false;
    const grams = (MEASURES[n] ?? Number(n)) * (unit === 'cup' ? CUP_ML : TABLESPOON_ML) * density;
    return Math.abs(grams / c.portion.grams - 1) > 0.1;
  });
  expect(off).toEqual([]);
});

test('nothing on the list is unsafe in pregnancy, alcoholic, raw meat or an ingredient', () => {
  const BAD =
    /\bliver|\bkidney\b(?!, canned)|shark|swordfish|marlin|broadbill|orange roughy|catfish|smoked|prawn|oyster|brie|camembert|fett?a|ricotta|\bham\b|salami|^sprout|rockmelon|wine|beer|^flour|powder|yeast|infant|concentrate|kangaroo|\bemu\b|crocodile/i;
  expect(GAP_FOODS.filter((f) => BAD.test(f.name))).toEqual([]);
  expect(GAP_FOODS.filter((f) => ['seafood', 'red_meat', 'pork', 'poultry', 'egg'].includes(f.kind) && /\braw\b/.test(f.name))).toEqual([]);
});

// Independent of the name rules: these nutrients come only from animals, algae or fortification.
test('no Australian food that passes as vegan or vegetarian has the nutrients of meat or fish', () => {
  const vegan = australian.filter((f) => suitsDiet('vegan', f));
  const vegetarian = australian.filter((f) => suitsDiet('vegetarian', f));
  expect(vegan.length).toBeGreaterThan(500);
  expect(vegetarian.length).toBeGreaterThan(vegan.length + 150);
  expect(vegan.filter((f) => f.cholesterol !== 0 || (f.b12 > 0.5 && !/added|soba/.test(f.name)) || (f.retinol > 10 && !/added|acai/i.test(f.name)))).toEqual([]);
  const eggOrButter = /^(eggs|milk|cheese|yoghurt|pasta|breads|other nuts)/i;
  expect(vegetarian.filter((f) => (f.cholesterol ?? 0) > 15 && !eggOrButter.test(f.category!)).map((f) => f.name)).toEqual([]);
  expect(vegetarian.filter((f) => f.omega3 > 60 && !/^(eggs|seaweeds|cheese)/i.test(f.category!)).map((f) => f.name)).toEqual([]);
});

test('no Australian food from a meat, fish or mixed category passes a restricted diet', () => {
  const ANIMAL = /beef|lamb|pork|poultry|^chicken$|game|fish|crustacea|mollusc|seafood|sausages|ham$|bacon|liver|kidney|organ|insects|reptiles|gelatin|dishes, |prepared (at|outside)|soup|infant savoury/i;
  expect(australian.filter((f) => ANIMAL.test(f.category ?? '') && suitsDiet('vegetarian', f)).map((f) => f.name)).toEqual([]);
});

const MENU = {
  'fast food': ['mcdonalds-au-big-mac', 'mcdonalds-au-fries-medium', 'kfc-au-wicked-wings'],
  vegan: ['Porridge, rolled oats, prepared with water', 'Banana, cavendish, peeled, raw', 'Pasta, white wheat flour, boiled from dry, no added salt', 'Avocado, hass, raw'],
  vegetarian: ['Milk, cow, fluid, reduced fat (~1%)', 'Bread, from white flour', 'Cheese, cheddar, natural, regular fat', 'Tomato, common, raw'],
  toast: ['Bread, from white flour'],
  meat: ['Beef, rump steak, lean, grilled, no added fat', 'Potato, peeled, boiled, microwaved or steamed, drained', 'Bacon, streaky, cooked'],
  liver: ['Beef, liver, cooked', 'Bread, from white flour'],
  'soft drink': ['Soft drink, cola flavour', 'Chocolate, milk'],
};
const lookup = (idOrName: string) => {
  const id = db.all<{ id: string }>("SELECT id FROM foods WHERE id = ?1 OR (name = ?1 AND region = 'au')", [idOrName])[0]?.id;
  return getFood(db, id ?? idOrName);
};
const PROFILES: Partial<Profile>[] = [
  {},
  { sex: 'female', age: 35 },
  { sex: 'female', lifeStage: 'pregnant' },
  { sex: 'female', lifeStage: 'breastfeeding' },
  { age: 15, sex: 'female' },
  { age: 75 },
];
const GOALS: Goals[] = [{}, { energy_kj: kj(1500) }, { energy_kj: kj(2200), protein: 150, fat: 60, carbs: 150 }];
const DIETS: Diet[] = ['omnivore', 'vegetarian', 'vegan'];

test.each(Object.entries(MENU))('suggestions for a %s day keep to the diet, goals and limits for every profile', (_, names) => {
  const foods = names.map(lookup).filter((f) => f !== null);
  expect(foods.length).toBe(names.length);
  for (const grams of [30, 150, 500]) {
    const totals = totalsFor(foods.map((f) => ({ grams, nutrients: f.nutrients })));
    for (const diet of DIETS) {
      const candidates = gapCandidates(db, diet);
      for (const p of PROFILES) {
        for (const goals of GOALS) {
          const profile = { ...DEFAULT_PROFILE, ...p, diet };
          const { gaps } = findGaps(totals, foods.length, profile, goals);
          const day = { eaten: totals.amounts as Amounts, gaps, targets: targetsFor(profile), goals };
          const suggestions = suggestFoods(day, candidates, new Set());
          expect(new Set(suggestions.map((s) => s.food.kind)).size).toBe(suggestions.length);
          for (const { food, fills } of suggestions) {
            expect(fitsDay(day, food.amounts)).toBe(true);
            expect(fills.length).toBeGreaterThan(0);
            for (const f of fills) expect(f.from).toBeLessThan(1);
            if (diet !== 'omnivore') expect(['seafood', 'red_meat', 'pork', 'poultry']).not.toContain(food.kind);
            if (diet === 'vegan') expect(['egg', 'yoghurt', 'cheese', 'bread']).not.toContain(food.kind);
            if (diet === 'vegan') expect(food.plainName).not.toMatch(/^milk/i);
          }
          if (grams < 500) expect(suggestions.length).toBeGreaterThan(2);
        }
      }
    }
  }
});

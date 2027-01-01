import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { scaleFor, stackDots } from '@/components/map/layout';
import { openDb } from '@/lib/db';
import { dailyTargets, GAINS, LIMITS, loadMapFoods, measureOf, mixTotals, rankGroups, summarise, type Measure } from '@/lib/food-map';
import { MAP_GROUPS, type MapGroup } from '@/lib/food-map-groups';
import { DEFAULT_PROFILE } from '@/lib/profile';
import { getFood } from '@/lib/queries';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));
const foods = loadMapFoods(db);
const groups = summarise(foods, dailyTargets(DEFAULT_PROFILE));
const top = (measure: Measure, count: number): MapGroup[] => rankGroups(groups, measure).slice(0, count).map((g) => g.key);
const groupOf = (name: string) => [...foods].find(([, list]) => list.some((f) => f.plainName === name))?.[0];

test('every group has enough foods for a typical one to mean something', () => {
  expect(groups.map((g) => g.key).sort()).toEqual(Object.keys(MAP_GROUPS).sort());
  for (const g of groups) expect(g.foods.length, g.key).toBeGreaterThanOrEqual(10);
});

test('nearly every scored food is on the map, and the rest are drinks and extracts that fit no group', () => {
  const placed = new Set([...foods.values()].flat().map((f) => f.id));
  const left = db
    .all<{ id: string; category: string }>("SELECT id, category FROM foods WHERE region = 'au' AND kind != 'fast_food' AND score IS NOT NULL AND list_name IS NOT NULL")
    .filter((f) => !placed.has(f.id));
  expect([...new Set(left.map((f) => f.category))].sort()).toEqual([
    'Coffee beverage, decaffeinated, prepared with water',
    'Coffee beverage, prepared with water',
    'Coffee-based mixes, beverage',
    'Gelatine',
    'Human breast milk',
    'Vegetable and meat extracts',
  ]);
});

test.each([
  ['Hazelnut & chocolate spread', 'sweets'],
  ['Banana bread', 'baked'],
  ['Yoghurt, coconut, fruit or flavoured, with additions', 'plant_milk'],
  ['Flat white, cappuccino or latte with soy milk', 'milk_drinks'],
  ['Cream cheese', 'dairy'],
  ['Flavoured cheddar cheese', 'dairy'],
  ['Homemade beef lasagne', 'meals'],
])('%s is in %s', (name, group) => {
  expect(groupOf(name)).toBe(group);
});

test('the score is the sum of its parts, so the reasons shown for a group are the real ones', () => {
  for (const f of [...foods.values()].flat()) {
    const points = Object.values(f.parts).reduce((a, b) => a + b, 0);
    const onCurve = points < 6 + 6.5 * Math.log(4) ? 100 / (1 + Math.exp((6 - points) / 6.5)) : 100 - 20 * Math.exp((6 + 6.5 * Math.log(4) - points) / 18);
    if (Math.abs(f.score - onCurve) > 0.01) expect(f.score, f.plainName).toBe(79);
  }
});

test('amounts are those of the food page, for one usual serve', () => {
  for (const key of ['fish', 'greens', 'baked'] as const) {
    const food = foods.get(key)![0];
    const page = getFood(db, food.id)!;
    for (const nutrient of GAINS) expect(food.amounts[nutrient], `${food.plainName} ${nutrient}`).toBeCloseTo((page.nutrients.find((n) => n.key === nutrient)!.per100 * food.grams) / 100, 6);
  }
});

test('the map teaches what nutrition guides say', () => {
  expect(top('vit_b12', 3)).toEqual(expect.arrayContaining(['organ_meat', 'shellfish', 'fish']));
  expect(top('lc_omega3', 2)).toEqual(expect.arrayContaining(['fish', 'shellfish']));
  expect(top('vit_c', 2)).toContain('greens');
  expect(top('fibre', 2)).toContain('legumes');
  expect(top('calcium', 3)).toEqual(expect.arrayContaining(['yoghurt', 'dairy']));
  expect(top('free_sugars', 1)).toEqual(['soft_drinks']);
});

test('a group is called a good source only when a label could say so', () => {
  const sourcesOf = (key: MapGroup) => groups.find((g) => g.key === key)!.sources;
  expect(groups.filter((g) => g.sources.includes('lc_omega3')).map((g) => g.key).sort()).toEqual(['eggs', 'fish', 'shellfish']);
  expect(sourcesOf('legumes')).toEqual(expect.arrayContaining(['fibre', 'iron']));
  expect(sourcesOf('red_meat')).toEqual(expect.arrayContaining(['protein', 'vit_b12']));
  expect(sourcesOf('soft_drinks')).toEqual([]);

  const woman = summarise(foods, dailyTargets({ ...DEFAULT_PROFILE, sex: 'female' }));
  expect(woman.filter((g) => g.sources.includes('ala')).map((g) => g.key)).toEqual([]);
});

test('plants alone leave vitamin B12 empty, and adding fish fills it', () => {
  const plants = { greens: 2, vegetables: 2, fruit: 2, legumes: 2, nuts: 1, wholegrains: 4 };
  expect(mixTotals(groups, plants).share.vit_b12).toBeLessThan(5);
  expect(mixTotals(groups, { ...plants, fish: 2 }).share.vit_b12).toBeGreaterThan(100);
});

test.each([328, 976])('at %ipx wide every food has its own dot, on the right side of each tick', (width) => {
  const targets = dailyTargets(DEFAULT_PROFILE);
  for (const group of groups)
    for (const measure of ['score', ...GAINS, ...LIMITS] as const) {
      const scale = scaleFor(group.foods.map((f) => measureOf(f, measure, targets)), measure);
      const { dots, height } = stackDots(group.foods, measure, targets, width, scale);
      const at = `${group.key} by ${measure}`;
      const values = new Map(group.foods.map((f) => [f.id, measureOf(f, measure, targets)]));
      const gap = scale.max / (scale.ticks.length - 1);
      const misplaced = dots.filter((d) => {
        const between = Math.min(scale.ticks.length - 2, Math.floor(values.get(d.key)! / gap));
        return d.x - d.r < (between / (scale.ticks.length - 1)) * width || d.x + d.r > ((between + 1) / (scale.ticks.length - 1)) * width || d.y - d.r < 0 || d.y + d.r > height;
      });
      expect(misplaced, at).toEqual([]);
      expect(new Set(dots.map((d) => `${d.x.toFixed(2)},${d.y.toFixed(2)}`)).size, at).toBe(group.foods.length);
      expect(height, at).toBeLessThan(320);
    }
});

import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { openDb } from '@/lib/db';
import { BY_HAND } from '@/lib/plain-names-by-hand';
import { searchFoods } from '@/lib/queries';

const db = await openDb(new Uint8Array(readFileSync('public/food.db')));
const foods = db.all<{ name: string; plain: string; source: string }>("SELECT name, plain_name AS plain, source FROM foods WHERE source IN ('afcd', 'ausnut')");

test('every Australian food has a plain name, and no two foods share one', () => {
  expect(foods.filter((f) => !f.plain)).toEqual([]);
  const byPlain = Map.groupBy(foods, (f) => f.plain.toLowerCase());
  expect([...byPlain.values()].filter((g) => new Set(g.map((f) => f.name)).size > 1)).toEqual([]);
});

test('menu and US names are left as they are', () => {
  expect(db.all("SELECT name FROM foods WHERE source NOT IN ('afcd', 'ausnut') AND plain_name IS NOT NULL")).toEqual([]);
});

test('every handwritten name belongs to a food', () => {
  const names = new Set(foods.map((f) => f.name));
  expect(Object.keys(BY_HAND).filter((name) => !names.has(name))).toEqual([]);
});

/** What the official name says, and how the plain name has to say it. A brand name stands for the whole product. */
const KEPT: [string, RegExp, RegExp][] = [
  ['raw', /(?<!from )\b(raw|uncooked)\b(?! or blanched)/, /\b(raw|uncooked)\b/i],
  ['cooked', /, (cooked|boiled|fried|grilled|poached|toasted|steamed|microwaved|casseroled)(,|$)/, /cooked|boiled|fried|grilled|poached|toasted|steamed|microwaved|casseroled/i],
  ['skin eaten', /flesh & skin|skin & fat/, /skin/i],
  ['no added salt', /no added (sugar or |fat or )?salt/, /no added (sugar or |fat or )?salt/],
  ['added salt', /(?<!no )added (sugar & )?salt/, /salt/],
  ['no added sugar', /no added sugar/, /no added sugar/],
  ['added sugar', /(?<!no )added sugar/, /sugar/],
  ['added fat', /(?<!no )added fat/, /added fat/],
  ['reduced fat', /(reduced|low|lower) fat/, /(reduced|low|lower) fat/i],
  ['reduced salt', /reduced salt|salt reduced/, /reduced salt|salt reduced|& salt/i],
  ['fortified', /added (vitamin|calcium|Ca\b|Fe\b|folate|iron)/, /(with|and) added/],
  ['sweetened', /intense sweetened/, /artificially sweetened|diet|sweetener/i],
  ['which cut', /^(Beef|Lamb|Pork|Chicken|Turkey), (fillet|breast|thigh|loin|leg|rump|mince|liver)/, /fillet|breast|thigh|loin|leg|rump|mince|liver/],
  ['wild', /^Rice, wild/, /wild/],
  ['processed', /^(Chicken|Turkey|Cheese), .*processed/, /processed/],
  ['alcohol', /de-alcoholised|reduced alcohol/, /alcohol/i],
];
const BRAND = /^(Kellogg's|Sanitarium|Uncle Toby's|Be Natural) /;

test.each(KEPT)('a plain name still says %s', (_, official, plain) => {
  const about = foods.filter((f) => official.test(f.name) && !BRAND.test(f.plain));
  expect(about.length).toBeGreaterThan(1);
  expect(about.filter((f) => !plain.test(f.plain)).map((f) => `${f.name} -> ${f.plain}`)).toEqual([]);
});

test.each([
  ['all-bran', /All.Bran/],
  ['wheat bran', /bran/i],
  ['poached egg', /^Poached egg$/],
  ['egg chicken whole poached', /^Poached egg$/],
  ['vegemite', /Vegemite/],
  ['flat white', /^Flat white/],
  ['weet-bix', /Weet.Bix/],
  ['milk', /^Milk$/],
  ['bread', /^Bread$/],

])('searching %j finds it first', (q, want) => {
  expect(searchFoods(db, q)[0].plainName).toMatch(want);
});

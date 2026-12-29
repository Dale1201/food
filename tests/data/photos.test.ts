import { readdirSync, readFileSync, statSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';
import { photoFor } from '../../src/lib/photo';
import { PHOTO_CREDITS, PHOTO_LICENCES, photoSource } from '../../src/lib/photo-credits';
import { PHOTO_LABELS } from '../../src/lib/photo-types';

const DIR = 'public/photos';
const files = readdirSync(DIR);
const credits = Object.entries(PHOTO_CREDITS);
const foods = new Database('public/food.db', { readonly: true, fileMustExist: true }).prepare('SELECT name, category, chain, region FROM foods').all() as {
  name: string;
  category: string | null;
  chain: string | null;
  region: string;
}[];

test('every photo has a credit and a label, and every credit a photo', () => {
  expect(files.sort()).toEqual(Object.keys(PHOTO_CREDITS).map((t) => `${t}.webp`).sort());
  expect(Object.keys(PHOTO_LABELS).sort()).toEqual(Object.keys(PHOTO_CREDITS).sort());
});

test('every licence allows use without ShareAlike, NonCommercial or NoDerivatives', () => {
  for (const [name, url] of Object.entries(PHOTO_LICENCES)) {
    expect(name).toMatch(/^(Public domain|CC0|CC BY \d\.\d( [a-z]{2})?)$/);
    expect(url).toMatch(/^https:\/\/creativecommons\.org\/(publicdomain\/(mark|zero)\/1\.0|licenses\/by\/\d\.\d(\/[a-z]{2})?)\/$/);
  }
});

test.each(credits)('%s has a complete credit', (_, { file, author, licence }) => {
  expect(file).toMatch(/\.(jpe?g|png)$/i);
  expect(author.trim()).not.toBe('');
  expect(author).not.toMatch(/^(own work|unknown|see below)|https?:/i);
  expect(PHOTO_LICENCES).toHaveProperty([licence]);
  expect(photoSource(file)).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:\S+$/);
});

test('photos are 320 px square WebP, small enough to ship in the app', () => {
  for (const f of files) {
    const b = readFileSync(`${DIR}/${f}`);
    expect(b.toString('latin1', 8, 15), f).toBe('WEBPVP8');
    if (b.toString('latin1', 12, 16) === 'VP8 ') expect([b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff], f).toEqual([320, 320]);
    expect(b.length, f).toBeLessThan(45_000);
  }
  expect(files.reduce((sum, f) => sum + statSync(`${DIR}/${f}`).size, 0)).toBeLessThan(5_000_000);
});

test('every photo is used by a food', () => {
  const used = new Set(foods.map(photoFor));
  expect(Object.keys(PHOTO_CREDITS).filter((t) => !used.has(t as keyof typeof PHOTO_CREDITS))).toEqual([]);
});

test('no food called raw has a photo of cooked food, or the other way round', () => {
  const wrong = foods.filter((f) => {
    const label = PHOTO_LABELS[photoFor(f) ?? 'water'];
    return (/\braw\b(?<!cooked from raw)/i.test(f.name) && /^(cooked|roast|boiled|fried)/i.test(label)) || (/\b(cooked|boiled|roasted|grilled|fried)\b/i.test(f.name) && /^(raw|uncooked)/i.test(label));
  });
  expect(wrong.map((f) => f.name)).toEqual([]);
});

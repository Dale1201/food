import { expect, test } from 'vitest';
import { toFtsQuery } from './search';

test.each([
  ['wicked wings', '"wicked"* AND "wings"*'],
  ["macca's cheeseburger", '"maccas"* AND "cheeseburger"*'],
  ["McDonald's", '"mcdonalds"*'],
  ['  Spinach,  RAW ', '"spinach"* AND "raw"*'],
  ['c++', '"c"*'],
  ['crème brûlée', '"creme"* AND "brulee"*'],
])('%j', (q, want) => {
  expect(toFtsQuery(q)).toBe(want);
});

test.each(['', '   ', '"', '()', '*', '-'])('unusable input %j gives null', (q) => {
  expect(toFtsQuery(q)).toBeNull();
});

test('FTS keywords are quoted, not operators', () => {
  expect(toFtsQuery('fish AND chips')).toBe('"fish"* AND "and"* AND "chips"*');
});

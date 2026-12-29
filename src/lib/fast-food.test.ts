import { expect, test } from 'vitest';
import { fastFoodHref, hasFilters, parseFastFoodFilters, parseLimit, relaxations, sizeRule } from './fast-food';

const parse = (query: string) => parseFastFoodFilters(new URLSearchParams(query), ['kfc-au', 'subway-au']);

test('reads every filter from the URL', () => {
  expect(parse('kcal=600&protein=30&sodium=900&chain=kfc-au&sort=protein')).toEqual({ kcal: 600, protein: 30, sodium: 900, chain: 'kfc-au', sort: 'protein' });
});

test('no filters: an empty object, not zeros', () => {
  expect(parse('')).toEqual({});
  expect(hasFilters(parse(''))).toBe(false);
});

test.each(['kcal=abc', 'kcal=-5', 'kcal=', 'kcal=1e3', 'protein=NaN', 'sodium=Infinity', 'chain=nope', 'sort=price'])('ignores %s', (query) => {
  expect(parse(query)).toEqual({});
});

test('one bad value does not discard the others', () => {
  expect(parse('kcal=abc&protein=30')).toEqual({ protein: 30 });
});

test('a limit of 0 is a real limit', () => {
  expect(hasFilters(parse('kcal=0'))).toBe(true);
});

test('typed limits allow spaces and decimals, and are capped', () => {
  expect(parseLimit('protein', ' 12.5 ')).toBe(12.5);
  expect(parseLimit('kcal', '123456789')).toBe(9999);
  expect(parseLimit('sodium', '600mg')).toBeNull();
});

test('filters survive a round trip through the URL', () => {
  const filters = { kcal: 600, protein: 12.5, chain: 'subway-au', sort: 'density' } as const;
  expect(parse(fastFoodHref(filters).split('?')[1])).toEqual(filters);
  expect(fastFoodHref({ kcal: undefined })).toBe('/chains');
});

test('most protein shows the largest size only under an upper limit', () => {
  expect(sizeRule({ sort: 'protein', kcal: 600 })).toBe('largest');
  expect(sizeRule({ sort: 'protein', sodium: 600 })).toBe('largest');
  expect(sizeRule({ sort: 'protein', protein: 30 })).toBe('usual');
  expect(sizeRule({ kcal: 600 })).toBe('usual');
});

test('relaxations drop one filter at a time and keep the sort', () => {
  const options = relaxations({ kcal: 100, protein: 50, chain: 'kfc-au', sort: 'kcal' });
  expect(options.map((o) => o.dropped)).toEqual(['kcal', 'protein', 'chain']);
  expect(fastFoodHref(options[0].filters)).toBe('/chains?protein=50&chain=kfc-au&sort=kcal');
});

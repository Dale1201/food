import { expect, test } from 'vitest';
import { formatMix, median, parseMapGroup, parseMix, isMeasure } from './food-map';

test('a mix survives the trip through a link, and a broken link keeps its good parts', () => {
  expect(parseMix(formatMix({ fish: 1, red_meat: 2 }))).toEqual({ fish: 1, red_meat: 2 });
  expect(parseMix('fish-1.pizza-2.greens-0.eggs-44.nuts.constructor-1')).toEqual({ fish: 1 });
  expect(parseMix(null)).toEqual({});
  expect(formatMix({ fish: 0 })).toBe('');
});

test('unknown groups and measures in a link are ignored', () => {
  expect(parseMapGroup('fish')).toBe('fish');
  expect(parseMapGroup('toString')).toBeNull();
  expect(isMeasure('iron')).toBe(true);
  expect(isMeasure('vit_k')).toBe(false);
});

test('median of odd and even lists', () => {
  expect(median([9, 1, 5])).toBe(5);
  expect(median([4, 1, 2, 9])).toBe(3);
});

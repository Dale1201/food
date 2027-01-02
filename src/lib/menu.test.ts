import { expect, test } from 'vitest';
import { macroSource, menuSummary } from './menu';

test('an item says whether its macros are official or third party', () => {
  expect(macroSource([{ key: 'energy_kj', quality: 'official' }, { key: 'iron', quality: 'estimated' }])).toMatch(/official nutrition guide/);
  expect(macroSource([{ key: 'energy_kj', quality: 'reported' }])).toBe('Macros from CalorieKing.');
});

test('a menu says how much of it is official', () => {
  expect(menuSummary({ count: 24, official: 24 })).toBe('24 items · official');
  expect(menuSummary({ count: 49, official: 45 })).toBe('49 items · 45 official');
  expect(menuSummary({ count: 13, official: 0 })).toBe('13 items · 3rd-party');
});

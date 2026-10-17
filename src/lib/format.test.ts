import { expect, test } from 'vitest';
import { formatAmount, formatPct, formatUnit } from './format';

test.each([[0, '0'], [0.0234, '0.023'], [0.5, '0.5'], [3.456, '3.5'], [12.6, '13'], [1234, '1,234']])('formatAmount(%s)', (v, s) => {
  expect(formatAmount(v)).toBe(s);
});

test('formatPct', () => {
  expect(formatPct(0.004)).toBe('<1%');
  expect(formatPct(0.456)).toBe('46%');
  expect(formatPct(2.5)).toBe('250%');
});

test('formatUnit shows micrograms with the micro sign', () => {
  expect(formatUnit('ug')).toBe('µg');
  expect(formatUnit('mg')).toBe('mg');
});

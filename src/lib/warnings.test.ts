import { expect, test } from 'vitest';
import { warningsFor } from './warnings';
import { targetsFor } from './nrv';
import { DEFAULT_PROFILE } from './profile';

const t = targetsFor(DEFAULT_PROFILE);

test('high when a serve exceeds a third of the daily limit', () => {
  expect(warningsFor({ sodium: 700 }, t)).toEqual([{ key: 'sodium', level: 'high' }]);
  expect(warningsFor({ sodium: 600 }, t)).toEqual([]);
});

test('over_ul when above the upper limit', () => {
  expect(warningsFor({ zinc: 45 }, t)).toEqual([{ key: 'zinc', level: 'over_ul' }]);
});

test('vitamin A upper limit applies to preformed retinol only', () => {
  expect(warningsFor({ vit_a: 3500 }, t)).toEqual([]);
  expect(warningsFor({ vit_a: 3500, retinol: 200 }, t)).toEqual([]);
  expect(warningsFor({ vit_a: 3500, retinol: 3200 }, t)).toEqual([{ key: 'vit_a', level: 'over_ul' }]);
});

test('energy and protein never warn', () => {
  expect(warningsFor({ energy_kj: 8000, protein: 200 }, t)).toEqual([]);
});

test('a whole day is only "high" above the full daily limit', () => {
  expect(warningsFor({ sodium: 1500 }, t, 1)).toEqual([]);
  expect(warningsFor({ sodium: 2100 }, t, 1)).toEqual([{ key: 'sodium', level: 'high' }]);
});

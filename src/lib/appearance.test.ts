import { expect, test } from 'vitest';
import { parseAppearance } from './appearance';

test.each([['dark', 'dark'], ['light', 'light'], ['system', 'system'], [undefined, 'system'], ['neon', 'system'], [3, 'system']])('%j is %s', (raw, want) => {
  expect(parseAppearance(raw)).toBe(want);
});

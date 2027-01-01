import { expect, test } from 'vitest';
import { parseFinder, patchParams } from './finder';

const parse = (q: string) => parseFinder(new URLSearchParams(q));

test('an empty or unknown link falls back to the health score of Australian foods', () => {
  const start = { ranking: { by: 'overall', mixed: true }, basis: '100kcal', region: 'au', conditions: [], limit: 50 };
  expect(parse('')).toEqual(start);
  expect(parse('n=bogus&b=cup&s=x&k=y&r=z&c=%25%25')).toEqual(start);
});

test('fast food is always Australian', () => {
  expect(parse('k=fast_food&r=us').region).toBe('au');
  expect(parse('r=us').region).toBe('us');
  expect(parse('r=all').region).toBeUndefined();
});

test('a patch sets and clears only the parameters it names', () => {
  expect(patchParams(new URLSearchParams('n=zinc&k=dish&c=protein-min-5'), { k: '', b: 'serve' }).toString()).toBe('n=zinc&c=protein-min-5&b=serve');
});

test('a link can ask for a longer list, never a shorter one', () => {
  expect(parse('l=150').limit).toBe(150);
  for (const bad of ['l=10', 'l=-5', 'l=lots', 'l=1e9', 'l=']) expect(parse(bad).limit, bad).toBe(50);
});

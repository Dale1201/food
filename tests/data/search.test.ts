import { expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { searchFoods, findHigh, getFood } = await import('@/lib/queries');

test.each([
  ['wicked wings', 'kfc-au-wicked-wings'],
  ['kfc wings', 'kfc-au-wicked-wings'],
  ["macca's cheeseburger", 'mcdonalds-au-cheeseburger'],
])('%j finds %s in the top 3', (q, id) => {
  expect(searchFoods(q).slice(0, 3).map((r) => r.id)).toContain(id);
});

test('spinach raw: an Australian raw spinach in the top 5', () => {
  expect(searchFoods('spinach raw').slice(0, 5).some((r) => r.region === 'au' && /spinach.*raw/i.test(r.name))).toBe(true);
});

test('AU results outrank US for a generic term', () => {
  expect(searchFoods('cheeseburger')[0].region).toBe('au');
});

test.each(['', '"', 'AND', 'c++', '***'])('never throws on %j', (q) => {
  expect(() => searchFoods(q)).not.toThrow();
});

test('finder iron per 100 kcal skips zero-energy foods', () => {
  const rows = findHigh({ key: 'iron', basis: '100kcal', limit: 20 });
  expect(rows.length).toBe(20);
  expect(rows.every((r) => (r.food.energyKjPer100 ?? 0) >= 40)).toBe(true);
});

test('raw spinach has a density grade', () => {
  expect(getFood('fsanz-F008761')!.grade).toMatch(/^[A-E]$/);
});

test('finder never ranks estimated values', () => {
  for (const key of ['vit_k', 'iron', 'biotin'] as const) {
    expect(findHigh({ key, basis: '100g', region: 'au' }).filter((r) => r.quality === 'estimated'), key).toEqual([]);
  }
});

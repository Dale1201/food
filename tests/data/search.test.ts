import { expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const { searchFoods, findHigh, findBestOverall, getFood } = await import('@/lib/queries');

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

test('score sort keeps only real sources and orders by overall score', () => {
  const rows = findHigh({ key: 'iron', basis: 'serve', sort: 'score', minValue: 1.3 });
  expect(rows.length).toBeGreaterThan(10);
  expect(rows.every((r) => r.value >= 1.3)).toBe(true);
  const scores = rows.map((r) => r.food.nrf!);
  expect(scores.every((x) => typeof x === 'number')).toBe(true);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});

test('best overall lists foods by score with filters applied', () => {
  const rows = findBestOverall({ kind: 'fast_food', region: 'au', limit: 10 });
  expect(rows.length).toBe(10);
  expect(rows.every((r) => r.food.kind === 'fast_food' && r.food.region === 'au')).toBe(true);
  const scores = rows.map((r) => r.value);
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
});

test.each(['complete', 'incomplete'] as const)('protein finder can be limited to %s protein', (proteinType) => {
  const rows = findHigh({ key: 'protein', basis: '100g', proteinType });
  expect(rows.length).toBe(50);
  expect(rows.every((r) => r.food.proteinType === proteinType)).toBe(true);
});

import { expect, test, vi } from 'vitest';
import { getDb } from './db';

test('a missing database names the commands that build it', () => {
  vi.stubEnv('FOOD_DB', '/nonexistent/food.db');
  expect(() => getDb()).toThrow(/npm run fetch-data.*npm run import/);
  vi.unstubAllEnvs();
});

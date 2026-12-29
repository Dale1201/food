import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    environment: 'node',
    include: process.env.DATA_TESTS ? ['tests/data/**/*.test.ts'] : ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    // Data tests check every food, which is slow on CI.
    testTimeout: process.env.DATA_TESTS ? 60_000 : 5_000,
  },
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: 'http://localhost:3123' },
  webServer: { command: 'npm run build && npx serve out --no-compression -l 3123', url: 'http://localhost:3123', timeout: 240_000, reuseExistingServer: false },
});

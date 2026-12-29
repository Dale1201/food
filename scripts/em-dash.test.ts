import { spawnSync } from 'node:child_process';
import { expect, test } from 'vitest';

// AGENTS.md is excluded because `next dev` writes em dashes into its managed block.
test('no em dash in code, copy, data or docs: use "-"', () => {
  const r = spawnSync('git', ['grep', '--untracked', '-nI', '\u2014', '--', '.', ':!AGENTS.md', ':!*lock*'], { encoding: 'utf8' });
  expect(r.status, r.stderr || 'git grep failed').not.toBeGreaterThan(1);
  expect(r.stdout).toBe('');
});

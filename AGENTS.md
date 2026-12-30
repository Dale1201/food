- Never run `git commit` without the user's explicit permission.
- Releases publish the app and its food data. Keep the FSANZ credit on the Profile page, and check the licence of any new data source before adding it.
- Before calling work done, run `npm run check` and `npm run test:e2e`. `npm test` alone skips the lint rules and data tests.
- When a test fails, fix the product, not the expectation, unless the expectation is demonstrably wrong.
- Check UI changes in light and dark mode at 1280px, 1024px and 360px (phone) wide.
- Read `docs/decisions.md` before changing features or how nutrient values are shown, and `data/chains/README.md` before editing chain menus.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Testing Strategy

## Arcade release checks

Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm validate:tracks`, `pnpm build`, `pnpm standalone:check` and `pnpm test:e2e`. Install Chromium with `pnpm --filter @soap/game exec playwright install chromium` before running the browser suite.

- Vitest covers fixed-step steering, sliding, throws, road film, rails, collisions, takeoffs, input edges, timing, all six circuits, opponent behavior, medal thresholds, ghost validation, saved preferences, saves from v0.0.1 and cup scoring.
- `apps/game/src/arcade/standIn.ts` holds scripted players that press on and off keys with a reaction time. They check that holding W never wins or earns a medal, that harder rivals finish higher and that nobody gets stuck on a rail. They show that the rules hold, not that a race is fun. The game never imports them.
- Playwright enters through the public menu. It checks keyboard and mouse input, persistence, focus loss, pause, leaving a race, saved cups and a solo grid. One full trial advances the browser clock in 250 ms frames, checks the record at the flag, checks adaptive resolution and the reduced-motion podium and verifies the ghost after a reload. The offline test opens the checked-in HTML without network access. A bookmark test checks that old URLs still open the desktop menu.
- For a release, open the HTML directly in a fresh profile with networking disabled. Start a race, set a personal record, reload and check the ghost split. Complete a full cup with a reload between rounds. Check results and unlocks.
- Open the same edition in two tabs. Finish a trial in one and press M in the older tab. Check that the time and ghost still match. Exercise the quota fallback and competing championship updates with the shared profile tests.
- Try Chase, Wide, Soap Cam, rear view and reduced motion. Look for blocked turns, unreadable HUD labels and misplaced scenery at different aspect ratios. Test on hardware-accelerated desktop Chromium, Firefox and WebKit.

# Testing Strategy

## Arcade release checks

Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm validate:tracks`, `pnpm build`, `pnpm standalone` and `pnpm test:e2e`. Install Chromium with `pnpm --filter @soap/game exec playwright install chromium` before running the browser suite.

- Vitest covers fixed-step steering, collisions, takeoffs, drift rewards, input edges, timing, all six circuits, opponent behavior, medal thresholds, ghost validation, saved preferences and cup scoring.
- Playwright enters through the public menu. It checks keyboard and mouse input, persistence, focus loss, pause, leaving a race, saved cups and a solo grid. One full trial advances the browser clock in 250 ms frames, checks the record at the flag, checks adaptive resolution and the reduced-motion podium and verifies the ghost after a reload. The original lab specs use `?lab=1` and existing deep links. The touch sequence steps the browser clock in 50 ms intervals and samples the respawn before the soap slides past the checkpoint.
- For a release, open the HTML directly in a fresh profile with networking disabled. Start a race, set a personal record, reload and check the ghost split. Complete a full cup with a reload between rounds. Check results and unlocks.
- Open the same edition in two tabs. Finish a trial in one and press M in the older tab. Check that the time and ghost still match. Exercise the quota fallback and competing championship updates with the shared profile tests.
- Try Chase, Wide, Soap Cam, rear view and reduced motion. Look for blocked turns, unreadable HUD labels and misplaced scenery at different aspect ratios. Test on hardware-accelerated desktop Chromium, Firefox and WebKit.

---

# Track lab testing

## Unit tests

Test:

- vector and handling calculations;
- configuration validation;
- track-schema validation;
- checkpoint order;
- respawn selection;
- surface modifiers.

## Physics regression tests

Use fixed test scenes for:

- acceleration;
- speed cap;
- lateral drift decay;
- steering;
- countersteering;
- upright recovery;
- collision stability;
- timestep consistency.

Use tolerances rather than exact floating-point equality.

## Integration tests

Test:

- loading a valid track;
- rejecting invalid tracks;
- initializing physics and rendering;
- completing checkpoint sequence;
- respawning after falling.

## End-to-end tests

Use Playwright for:

- startup;
- menu navigation;
- loading a test track;
- keyboard control smoke test;
- pause/resume;
- local best-time storage.

## Device testing

Browser automation does not replace real iPhone testing.

Maintain a lightweight manual checklist for:

- touch control;
- safe area;
- orientation;
- audio activation;
- backgrounding;
- heat and battery behavior;
- sustained performance.

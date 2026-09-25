# Testing Strategy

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

## Track bot

`apps/game/src/sim/trackBot.test.ts` drives every track in
`tracks/index.json` headlessly: Babylon `NullEngine` + Havok in Node
(`apps/game/src/sim/headless.ts`), the same `RaceSim` fixed step as
the game, the track loaded from disk through the loader's
`instantiateTrack` seam, and a pure autopilot
(`apps/game/src/track/autopilot.ts`) steering and braking like a player
along a racing line planned through the collision geometry
(`apps/game/src/track/racingLine.ts`). A track passes when one of a
few driving styles finishes it within the time limit and respawn
budget; a track no style can finish is a track bug and is listed with
its reason (skipped) until fixed. The printed best times feed medal
times. Each run reports respawns by reason and where they happened.

The driver itself (`apps/game/src/sim/botDriver.ts`: line planning,
sensing, stuck recovery) has no Node imports, so the browser can run
it too: `?track=<id>&autopilot=1` (or `=racer|careful|steady|coast`)
lets the bot drive a real race, and `?attract=1` runs the
self-restarting, never-recording demo loop (`GameOptions.attract`).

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

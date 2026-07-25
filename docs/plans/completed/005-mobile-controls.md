# Plan 005: Mobile Controls and Device Pass

## Status (2026-07-18)

Implementation complete and Codex-reviewed (two rounds; all findings
fixed). First real-device session done on the VPS deliverable; results in
`docs/technical/DEVICE_CHECKLIST.md`.

2026-07-25: COMPLETED. Second device pass on the named reference iPhone
(iPhone 17 Pro, deliverable b78310d): pinch and double-tap zoom both
retested clean after the gesture-guard fix, all checklist rows filled,
owner signed off. The `?debug=1` FPS number was not recorded this pass;
capture it next device session (PERFORMANCE.md budgets anchor to the
iPhone 17 Pro).

Follow-ups queued for later plans (not blocking):

- auto-landscape via rotated canvas in portrait (platform cannot lock
  orientation; see `docs/technical/MOBILE.md`);
- handling-model exploration from device feedback:
  `docs/game-design/HANDLING_EXPLORATION.md`;
- /code-review cleanups: assert touch-e2e respawn via `race().passed`
  instead of a tuned sleep; extract a shared e2e readiness helper (10
  duplicated call sites); prune untested zoom-guard listeners
  (`gestureend`, and `dblclick` pending the double-tap retest).

## Goal

Make the game playable on the primary target — iPhone Safari in landscape —
with touch controls, correct screen behavior, and a first real-device
performance reading on the test track.

## In scope

- touch controls overlaid on the canvas, multitouch-safe and DOM-based:
  - steer left / steer right zones on the left side;
  - throttle and brake/grip buttons on the right side;
  - respawn and restart reachable without blocking driving controls;
  - large touch targets per `docs/technical/MOBILE.md`, no precision
    gestures, no hover dependency;
- keyboard input continues to work unchanged (both sources merge);
- portrait orientation overlay asking the player to rotate;
- screen behavior: safe-area insets for the HUD and controls, dynamic
  viewport height, no scrolling, zooming, or text selection during play;
- pause when the document is hidden, resume cleanly on return: the fixed
  timestep must not spiral or jump the race timer after backgrounding;
- render-resolution cap for high-DPI phones (limit effective device pixel
  ratio; measure before further tuning);
- debug/performance overlay behind `?debug=1`: FPS, physics step time,
  active body count, draw calls (`docs/technical/PERFORMANCE.md`);
- Playwright coverage using mobile emulation (iPhone viewport, touch):
  drive via touch controls, portrait overlay appears/disappears;
- `docs/technical/DEVICE_CHECKLIST.md`: the manual iPhone checklist from
  `docs/technical/TESTING.md`, ready to fill in during the device pass;
- README: how to reach the dev server from a phone over Tailscale.

## Out of scope

- audio (no audio exists yet; unlock handling arrives with it);
- menus, loading polish, PWA packaging, haptics;
- gamepad support;
- automatic acceleration (`docs/game-design/CORE_GAMEPLAY.md` allows it
  later if device testing shows it helps — this plan gathers that
  evidence, it does not implement it);
- performance optimization beyond the resolution cap; budgets get tuned
  after the first real-device numbers exist.

## Human decisions required with this plan

- **Reference iPhone**: name the model (presumably your own phone) —
  `docs/technical/PERFORMANCE.md` anchors its budgets to it;
- touch layout approval after trying it: zones/buttons proposed here are a
  starting point, expected to change with feel.

## Acceptance criteria

- in Playwright mobile emulation: the soap drives, steers, brakes, and
  respawns using only touch input, including simultaneous steer+throttle;
- portrait viewport shows the rotate overlay; landscape hides it;
- the page does not scroll, zoom, or select text during play;
- simulating `visibilitychange` pauses stepping; on return the race timer
  has not advanced and physics resumes stably;
- `?debug=1` shows the performance overlay; it is absent otherwise;
- all existing unit, validation, and e2e tests stay green;
- manual: the game runs on the reference iPhone over Tailscale with the
  checklist filled in — this criterion is yours to sign off.

## Implementation sequence

1. Touch input source merged with keyboard in `KeyboardInput` (rename to
   `PlayerInput`) → verify: unit-testable input merge + emulated-touch e2e.
2. Control overlay DOM/CSS with safe areas → verify: touch e2e drives.
3. Orientation overlay + scroll/zoom prevention → verify: portrait e2e.
4. Visibility pause/resume → verify: e2e with visibility emulation.
5. DPR cap + debug overlay → verify: `?debug=1` e2e assertion.
6. Device checklist doc + README Tailscale note; manual device pass.
7. Update docs; move plan to completed after your sign-off.

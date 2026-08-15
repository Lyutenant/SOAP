# Plan 009: Portrait One-Hand Prototype (Temple-Run Layout)

## Closed (2026-08-15)

Portrait verdict: **keep** — "portrait is the way to go" (owner,
recorded in `HANDLING_EXPLORATION.md` and `DEVICE_CHECKLIST.md`),
following the round-2 on-device pad sign-off of 2026-07-27. Together
with the same-day Model B keep verdict this green-lights the
"portrait as the real mode" acceptance plan the out-of-scope section
defined — design-doc rewrites, default switch, and the corner
look-ahead camera item — which still needs owner scope sign-off. The
checklist detail rows stay unfilled, superseded by the round-2
device-feedback loop.

## Status round 2 (2026-07-27): analog thumb pad

Owner direction: analog steering is necessary ("designed great, it can
make this game stupidly funny"). iPhones have no pressure sensing
(3D Touch is dead hardware), so the analog signal is thumb position.
The two half-zones became one continuous 2D surface (`#analog-pad`):
horizontal distance from the center seam = that side's steer/brake
force, depth below the top quarter = symmetric brake force — which
Model B already turns into proportionally faster soap wear, no physics
change. Center-top is the neutral dead zone; the boost GO button moved
there so hard-braking can never fat-thumb a charge away; a translucent
dot follows the thumb. Input merge: pad steer sums-and-clamps with the
digital keyboard, pad brake takes the strongest source
(`resolvePadPosition` / extended `resolveSoapInput` in
`apps/game/src/input.ts`, both unit-tested). This also fixed the
round-1 wart where a thumb sliding across the midline kept its
original half's brake. Round-4/5 physics constants unchanged —
analog feathering is expected to read gentler on device, judged at
the verdict.

First-build owner feedback applied: the pad shrank to the bottom
fifth of the screen (20dvh) and is now visibly delineated (bordered
panel, dashed center seam, edge arrows); the GO button became a box
sitting on top of the pad instead of a circle inside it; and the
commanded forces are visible live — a green steer bar grows from the
seam toward the thumb side and a red-tinted brake fill rises from the
pad bottom (CSS `--steer`/`--brake` custom properties set by
`PlayerInput`, pinned by e2e). A second feedback pass made the pad a
dark gradient scrim (12% → 50%, deepening toward the hard-brake
bottom) with brighter seam/arrows/border, visible without blocking
the track view. Round-2 verdict (owner, 2026-07-27): **the control
feels good** — the analog pad stands as the portrait control surface.

## Status round 1 (2026-07-26)

Scope approved by the owner (portrait direction, built on Model B,
prototype behind a flag, touch-halves controls). Builds directly on
the plan-008 Model B prototype: a portrait-orientation, one-handed
control layout behind `?layout=portrait`, so the owner can judge on
the reference iPhone whether soap racing works as a thumb-driven
portrait game. Like plan 008 this changes no accepted design
documents, no defaults, and no track format; the plan-006
auto-landscape mode stays the default and `mobile.spec.ts` must stay
green unmodified. Acceptance (or rejection) of the portrait direction
is a separate decision this plan only prepares.

## Goal

Both existing tracks playable one-handed in portrait under
`?layout=portrait`: the game renders un-rotated filling the portrait
viewport, the lower screen is split into two touch halves that drive
Model B's left/right brakes (both halves = straight brake), a small
bottom-center button spends boost charges, and the camera is retuned
for the tall aspect — while every existing URL behaves exactly as
today.

## In scope

- **Flag**: `?layout=portrait`, parsed inline like `?model=b` and
  `?touch=1`. The flag **implies Model B** — with no self-throttle
  there is nothing for a one-hand portrait layout to drive under
  Model A — so the game selects the consumable controller when either
  flag is present. `main.ts` adds `body.layout-portrait` at startup,
  next to the `force-touch` class.
- **Rotation bypass**: the two plan-006 rotation selectors in
  `index.html` gain `:not(.layout-portrait)` on `body`, so with the
  flag on `#game-root` keeps `inset: 0` and no transform and the
  canvas fills the portrait viewport; without the flag, rotation
  behaves exactly as today.
- **Touch halves (no new input plumbing)**: a `#portrait-zones`
  container inside `#touch-controls` (inheriting the coarse-pointer /
  `force-touch` visibility gate), shown only under
  `body.layout-portrait`; the four corner buttons hide under the same
  class. The zones are two transparent fixed divs covering the bottom
  ~42dvh, split at 50% width, carrying the existing
  `data-control="steerLeft"` / `"steerRight"` attributes —
  `PlayerInput.attachTouchControls` wires them multitouch-safe as-is,
  and Model B already reads steer left/right as the left/right
  brakes. Faint `:active` highlight as the only affordance.
- **Both halves = straight brake**: today the input merge cancels
  left+right to `steer 0, brake 0`. The merge math moves into a pure
  exported function (unit-testable under the node vitest environment)
  and `PlayerInput` gains an opt-in `comboBrake` option, set from the
  portrait flag: both sides held emits `steer 0, brake 1`.
  Default-mode behavior is pinned by a regression test. Keyboard
  keeps working in portrait for desktop debugging.
- **Boost**: a small round `#ctl-boost` button with
  `data-control="throttle"`, bottom-center at the seam between the
  halves (reachable by either thumb, above the safe-area inset). The
  plan-008 edge-triggered charge spend works unchanged. A gesture
  (swipe/double-tap) is rejected: it would be the first gesture
  recognizer in the codebase for something a button covers.
  `#ctl-respawn`, `#ctl-restart`, `#ctl-menu` stay top-right.
  `#debug-overlay` (bottom-center) moves above the zones under
  `body.layout-portrait`.
- **Camera**: the chase constants become mode-selected tuning
  objects — landscape keeps today's values untouched; portrait starts
  at radius 1.7, beta 0.95, followRate 3.5, fov 1.0: further back and
  more overhead so corridor length reads vertically, wider vertical
  FOV to recover forward view lost to the narrow horizontal aspect
  (Babylon's FOV is vertical-fixed, so a 390×844 frame shows ~0.46×
  the horizontal angle), faster follow because corners exit the
  narrow frame sooner. Explicitly expected to change during the
  on-device feel pass.
- **Menu toggle**: a second checkbox next to the Model B toggle
  ("Portrait one-hand prototype") that flips `?layout=portrait` and
  rewrites card hrefs, per the plan-008 pattern — no hand-typed query
  strings on the phone. Portrait checked means Model B runs
  regardless of the other checkbox.
- **Tests**: unit — the pure merge: left/right/both with and without
  `comboBrake` (default pinned by regression), keyboard+touch merge,
  throttle passthrough. e2e — new `portrait.spec.ts` (viewport
  390×844, `hasTouch`, `?touch=1&layout=portrait`): un-rotated
  `#game-root` and full-viewport canvas, corner buttons hidden and
  zones visible, `stepStats().mass` non-null (Model B implied), a
  zone press yaws the path, both zones held drop `horizontalSpeed`,
  `#ctl-boost` decrements `stepStats().charges`, respawn still works.
  `mobile.spec.ts` and the rest of the suite pass unmodified.
- **Docs**: `HANDLING_EXPLORATION.md` gains portrait-prototype notes
  and a verdict slot; `DEVICE_CHECKLIST.md` gains portrait pass rows.
  No other design docs change.

## Out of scope

- accepting portrait as a supported or default mode: rewriting
  `PRODUCT.md`/`OVERVIEW.md`/`CORE_GAMEPLAY.md`/`MOBILE.md`, removing
  the plan-006 auto-landscape, or changing any default — separate
  plan after the verdict;
- new tracks or retuning existing tracks for portrait — corner
  readability findings are verdict data, not bugs to fix here;
- analog steering (pressure/position within a zone), tilt input,
  swipe gestures, or any touch-UI redesign beyond the two halves and
  the boost button;
- orientation-change handling beyond the existing `engine.resize()`;
- track format and editor work (unchanged from plan 008's scoping).

## Human decisions required with this plan

- scope sign-off on this plan document (given 2026-07-26);
- boost-button placement check on the first build (bottom-center seam
  vs. a side edge) — CSS-only to move, decided by thumb feel;
- the portrait verdict itself on the reference iPhone — keep, reject,
  or iterate — recorded in `HANDLING_EXPLORATION.md`; if kept, a
  green light to draft the "portrait as the real mode" plan
  (orientation design docs, camera/track authoring for portrait, and
  only then any default change).

## Acceptance criteria

- bare URLs, `?track=`, `?model=b`, and `?touch=1` behave exactly as
  today: the input-merge regression unit test passes and the full
  existing e2e suite (including both `mobile.spec.ts` rotation
  assertions) is green unmodified;
- `?layout=portrait` plays test-flat, bathroom-01, and office-01:
  the game fills the portrait viewport un-rotated, launch happens
  without input (Model B implied), left/right halves brake-steer,
  both halves brake straight, the boost button spends a charge, and
  respawn/restart/menu remain reachable top-right;
- new unit tests pass; `portrait.spec.ts` green in the full chained
  suite (the plan-007 worst-case standard: unit suite then e2e,
  three consecutive runs);
- owner one-hand device pass done on both real tracks, verdict
  written down.

## Implementation sequence

1. Flag + layout shell: `?layout=portrait` parsing,
   `body.layout-portrait` in `main.ts`, `:not(.layout-portrait)` on
   both rotation selectors, zone/boost markup and CSS (corners
   hidden, zones shown, debug overlay lifted) → verify:
   `mobile.spec.ts` green; manual portrait check at 390×844.
2. Input: pure merge extraction + `comboBrake` option + unit tests;
   wire the portrait flag into `PlayerInput` construction → verify:
   unit suite incl. the default-mode regression.
3. Camera tuning objects + portrait starting values; Model B
   implication in `game.ts` → verify: manual drive on bathroom-01 in
   portrait; existing e2e green.
4. Menu toggle + `portrait.spec.ts` → verify: full chained suite ×3.
5. Device pass: checklist rows, prototype notes, verdict slot →
   owner one-hand pass on the reference iPhone.

# Plan 007: Office Track

## Status (2026-07-25)

Scope approved by the owner; implementation landed the same day. Closes
the last open MVP scope item in `docs/PRODUCT.md` ("one office test
environment"), picking up the explicit handoff from plan 006.
Content-only: no `soaptrack` format change, no new runtime systems.

All five slices are in: cylinder builder primitive (existing GLBs
byte-identical), office-01 generator + manifest + index entry,
surfaces/checkpoints/respawns, e2e + menu-spec update, docs. Full suite
green (lint, typecheck, 61 unit, validate:tracks, 21 e2e ×2 runs).

Two findings worth keeping:

- Driving _on_ a cylinder cap picks up lateral ghost-edge impulses from
  the cap's triangle fan (soap veered ~0.36 m over 8 m and stalled
  against a wall; bathroom-baseline drift is ~0.008 m). The coaster
  became a box; cylinders remain fine side-on (pen divider) and as
  decor (mug). Noted in the generator comment.
- The in-suite office e2e was flaky though it passed standalone: late
  in the suite the headless browser stalls for whole seconds, so
  wall-clock `setInterval` sampling can miss the entire boost window.
  Added a per-step `stepStats()` accumulator to `__SOAP_DEBUG__` and
  asserted on that. `bathroom.spec.ts` still uses wall-clock sampling
  and shares this fragility (it survives by running first, on a fresh
  browser); migrating it to `stepStats()` is a cheap follow-up.

COMPLETED same day: owner desktop pass on the MacBook (120 FPS) and
device pass on the iPhone 17 Pro via the VPS deliverable — 60 FPS on
target despite the highest part count so far, all checklist rows PASS,
layout/feel signed off with no tuning round. `DEVICE_CHECKLIST.md` and
`PERFORMANCE.md` record the numbers. This closes the last MVP scope
item in `docs/PRODUCT.md`.

Codex review round (after sign-off, same day): three findings, all
addressed — `stepStats` accumulation made allocation-free (seen-map
preallocated from the declared surface ids), menu spec now asserts the
Desk Dash card, PERFORMANCE.md corrected to 75 collision meshes / 85
generator parts. Chasing a residual in-suite e2e flake with per-step
tracing then found a third geometry lesson: flush pitched floor
_segments_ meet with a ~0.2 mm crevice (rotated boxes shorten by cos of
the pitch), and the exposed edge intermittently stalled the soap dead
at the segment seam with lateral ghost-collision kicks — input-phase
dependent, so it surfaced only under degraded-browser suite load. Both
straights are now single continuous floor boxes with the coffee patches
as 6 mm chamfered overlays (`surfaceOverlay` in the generator: feathered
lips, generous overlaps, every joint a ≤1 mm step _down_ in the travel
direction). bathroom-01 shared the latent flush-segment construction
and was migrated the same day (owner-requested follow-up): continuous
counter and mint-run floors, dab/wet-patch/boost stripes as chamfered
overlays (66 → 70 parts), lip meshes added to both surface entries, and
`bathroom.spec.ts` moved to `stepStats()` with the slow budget. The known plan-004 spawn-settle quirk (throttle during the
settle slides the soap backward) reproduces deterministically under
extreme frame starvation — pre-existing, unchanged, noted here for the
handling rework. Final state: full suite green including three
consecutive worst-case chained runs (unit suite then e2e back-to-back).

## Goal

Ship the second playable track: a hand-authored point-to-point office
desk run — coaster start, desk straight past a stadium-sized coffee
mug, coffee-spill slick, keyboard-city slalom with a notebook-ramp
shortcut, stapler tunnel, cable-guardrail bridge across a desk gap
(desk-edge fall zones on both sides), mouse-pad drift hairpin, open
drawer finish — at 1–3 minutes practiced, appearing as the third card
in the track menu.

## In scope

- **Track: `office-01` "Desk Dash"** (point-to-point across two desks,
  track width ~1.4 m, format 1.1). Design-rule mapping per
  `TRACKS_AND_ENVIRONMENTS.md`:
  - landmark: oversized coffee mug beside the route (the PRODUCT.md
    "stadium-sized landmark"), plus a monitor backdrop;
  - surface transitions: coffee-spill slick and mouse-pad drift zone
    (below);
  - comedic hazard: desk-edge fall zones — open gap between the desks
    whose floor drops below `failHeight`, same zero-new-systems
    pattern as the bathroom drain;
  - recoverable crash zone: walled open-drawer finish area with a
    paper-stack cushion;
  - optional shortcut: notebook ramp launching over keyboard city
    versus the slower keycap slalom on the deck;
  - safe respawns: flat desk positions at each checkpoint, 5
    checkpoints + finish, matching bathroom-01 conventions.
- **Surfaces (format 1.1 reuse, no schema change)**: two entries in
  `track.json` using existing fields only —
  - `coffee-spill`: low friction + `boostMultiplier` > 1 (slick liquid
    fast line, the toothpaste/wet-porcelain pattern combined);
  - `mouse-pad`: `lateralGripMultiplier` < 1 for the drift hairpin,
    per the design doc's "mouse-pad drift zone".
    Exact values are feel-pass tuning constants in the generator.
- **Geometry authoring**: `scripts/generate-office-track.mjs` built on
  `scripts/lib/track-builder.mjs`, one declarative parts table like
  the bathroom generator; `tracks/office-01/{visual,collision}.glb`
  outputs; hand-authored `track.json`. Builder gains one primitive:
  `cylinderGeometry` (mug, pen barrels) — additive export only, both
  existing generators must reproduce their GLBs byte-identically.
- **Wiring**: `office-01` added to `tracks/index.json`; root script
  `generate:office-track`; deliverable picks the track up through the
  existing publicDir layout (no packaging changes).
- **Tests**: e2e `office.spec.ts` (`?track=office-01`: straight-line
  start crosses the coffee spill asserting the `__SOAP_DEBUG__`
  surface probe and boosted speed, then reaches checkpoint 1); menu
  spec updated for the third card; `validate:tracks` green with the
  new directory + index entry (the 006 two-way check).
- **Docs**: `DEVICE_CHECKLIST.md` office-01 rows (including FPS);
  `PERFORMANCE.md` numbers if the device pass moves them.

## Out of scope

- any `soaptrack` schema/format change (stays 1.1; `hazards`,
  `bounds`, `performance` stay reserved);
- moving objects (rolling pens, swinging cables), trigger volumes,
  time penalties, audio, particles;
- kitchen or any third environment;
- generator-emitted `track.json`, thumbnails, ZIP packages;
- more than the two listed surfaces: a third (e.g. sticky-note patch)
  only if the hairpin or slalom feels wrong with defaults;
- menu changes beyond the track appearing as a card.

## Human decisions required with this plan

- scope sign-off on this plan document;
- track layout/feel sign-off after driving it (expected 1–2 rounds of
  constant tweaks in `generate-office-track.mjs`, as with bathroom-01);
- device pass on the reference iPhone 17 Pro: full run, both surface
  zones, bridge/fall-zone readability in portrait and landscape, FPS
  recorded — office-01 has more discrete meshes (keycaps) than
  bathroom-01, so FPS is the number to watch.

## Acceptance criteria

- fresh menu load lists test-flat, bathroom-01, and office-01 with
  names and stored best times; tapping office-01 plays it;
- `validate:tracks` passes with office-01 in the index and directory;
  existing tracks' GLBs are byte-identical after the builder change;
- in e2e on office-01: driving straight from the start crosses the
  coffee spill (surface probe reads it, speed exceeds the unboosted
  cap) and reaches checkpoint 1; all existing specs pass with only the
  menu card-count assertion updated;
- full suite green: lint, typecheck, unit, validate:tracks, e2e;
- manual: full run drivable to the drawer finish; riding off the desk
  edge respawns at the bridge checkpoint; notebook shortcut is faster
  but riskier than the slalom; practiced lap lands in 1–3 minutes;
- device pass rows filled on the iPhone 17 Pro, including FPS on both
  orientations.

## Implementation sequence

1. `cylinderGeometry` in track-builder → verify: unit/regen check that
   test-flat and bathroom-01 GLBs are unchanged.
2. `generate-office-track.mjs` parts table (desks, mug, keycaps,
   notebook ramp, stapler tunnel, cable rails, drawer) + hand-authored
   `track.json` + index entry → verify: `validate:tracks`; manual
   drive with `?debug=1`.
3. Surface entries + checkpoint/respawn placement → verify: manual
   full run; surface probe shows both zones.
4. `office.spec.ts` + menu spec third card → verify: e2e suite.
5. Feel tuning rounds, docs, checklist rows, deliverable rebuild →
   verify: full suite; owner device pass.

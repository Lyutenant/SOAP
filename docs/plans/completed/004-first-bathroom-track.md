# Plan 004: First Bathroom Track

## Status (2026-07-19)

Expanded from the backlog stub and approved by the owner: the plan
delivers the first playable bathroom track plus a format 1.1 `surfaces`
system (wet-porcelain drift and toothpaste boost). The moving faucet
stream, hazard volumes, time penalties, and audio are deferred.

Implementation complete same day; all six slices landed and the full
suite is green (lint, typecheck, 50 unit tests, validate:tracks, 11
e2e).

2026-07-24: on the owner's machine no track rendered at all — Babylon's
tree-shaken ES6 build was missing GPU-dependent side-effect shader
modules (rgbdDecode/postprocess for the PBR BRDF texture, color for
debug lines), so it fell back to fetching ".fx" files and got Vite's
index.html as shader source. Headless test runs (SwiftShader) never
took that GPU path, which is why e2e stayed green. Fixed with explicit
side-effect imports in game.ts and debug.ts.

Same day: the first feel-pass attempt also found the track unreadable
(flat untextured colors gave no motion parallax or corridor cues), so a
visual readability pass landed before layout tuning: meter-scaled UVs
from the track builder plus an in-app grid texture, a directional light
and blob shadow under the soap, and the chase camera pulled back with
smooth heading follow. Known quirk, deferred: throttling during the
spawn settle can slide the soap backward off the dish.

2026-07-25: COMPLETED. Owner desktop feel pass ("control is good"),
Codex review round done (both findings fixed: authored albedo textures
preserved, duplicate surface-node names rejected by validator and
loader), and the full device pass on the reference iPhone 17 Pro via
the VPS deliverable (b78310d) signed off — checklist rows filled in
`docs/technical/DEVICE_CHECKLIST.md`. FPS numbers were not recorded
this pass; capture them next session on device.

## Goal

Ship the MVP's "one complete bathroom track": a hand-authored
point-to-point run — soap dish start, counter straight, sink-basin drift
zone with a drain hazard, toothbrush ramp with an optional shortcut,
toothpaste boost straight, towel-pit finish — with two functional
surfaces that change handling, at 1–3 minutes practiced / 3–5 minutes
for a first-time player.

## In scope

- **Format 1.1 `surfaces`** (approved schema change): each entry maps
  named collision meshes to handling data — `friction` (static Havok
  material, applied at load), `lateralGripMultiplier`,
  `forwardDragMultiplier`, `steeringMultiplier`, `boostMultiplier`.
  Declaring `surfaces` requires formatVersion minor ≥ 1; 1.0 tracks
  (test-flat, unchanged) stay valid; `hazards`/`bounds`/`performance`
  stay reserved.
- **`SurfaceModifier` in `packages/physics`**: optional per-step
  modifier parameter on `controller.step` (and `SoapSim`/`SoapRig`);
  boost scales propulsion and the speed cap (no impulses), grip/drag/
  steering multipliers scale their config terms. Neutral modifier is
  bit-identical to today's behavior.
- **Surface detection in `apps/game`**: `SurfaceTracker` — one
  downward physics raycast per fixed step with preallocated result,
  body→surface map built at load. Loader fails closed when a declared
  surface mesh is missing from `collision.glb`.
- **Geometry authoring**: extract `scripts/lib/track-builder.mjs` from
  the test-track generator (boxes + per-node rotation + wedge
  primitive); `scripts/generate-bathroom-track.mjs` builds
  `tracks/bathroom-01/{visual,collision}.glb` from one declarative
  parts table. `track.json` stays hand-authored.
- **Track: `bathroom-01` "Sink Run"** (~125 m centerline, width 1.4 m,
  descending counter → basin → ramp → counter edge → floor):
  landmark faucet/mirror, wet-porcelain banked basin (surface
  transition + drift), funnel-rimmed drain hole on the fast line whose
  open shaft drops below `failHeight` (comedic hazard, zero new
  systems), toothbrush ramp with a narrow toothpaste shortcut plank,
  boost stripes, walled towel landing (recoverable crash zone), 5
  checkpoints + finish, safe flat respawns.
- **Validation**: `validate:tracks` additionally reads `collision.glb`
  node names (gltf-transform NodeIO, Node-only) and fails on surface
  mesh names missing from the GLB.
- **Tests**: physics unit tests (neutral regression, boost/grip/drag/
  steering effects), schema 1.1 + 1.0 back-compat tests, e2e
  `bathroom.spec.ts` (`?track=bathroom-01`: straight-line start hits a
  toothpaste dab then a wet patch, asserting a new
  `__SOAP_DEBUG__.surface()` probe and boosted speed > 4.5 m/s,
  then first checkpoint).
- Docs: `TRACK_FORMAT.md` (1.1 surfaces), `PHYSICS.md` (surface
  interaction as implemented), `DEVICE_CHECKLIST.md` bathroom rows.

## Out of scope

- moving faucet stream, hazard/trigger volumes, time penalties;
- surface `visual`/`audio` effect fields, particles, shaders — zone
  color comes from GLB materials;
- generator-emitted `track.json`, mesh merging, thumbnails, ZIP
  packages;
- more than one extra surface: a "towel" surface may be added only if
  the landing pit feels wrong with defaults.

## Human decisions required with this plan

- **Format 1.1 schema change** — approved 2026-07-19 with the scope
  decision;
- track layout/feel sign-off after driving it (expected 1–2 rounds of
  constant tweaks in `generate-bathroom-track.mjs`);
- device pass on the reference iPhone (FPS on the full track).

## Acceptance criteria

- neutral-modifier physics output is identical to pre-change output
  (unit-tested), and all existing tests stay green on test-flat (1.0);
- a 1.1 manifest with surfaces validates; surfaces under 1.0, unknown
  fields, duplicate ids, duplicate mesh claims, and missing GLB mesh
  names are rejected (schema/gameplay/validate:tracks as appropriate);
- in e2e on bathroom-01: driving straight from the start crosses
  toothpaste (surface probe reads it, speed exceeds the unboosted cap)
  and wet porcelain, and reaches checkpoint 1; existing specs pass;
- manual: full run drivable to the towel finish; drain swallows the
  soap and respawns it at the basin checkpoint; practiced lap lands in
  1–3 minutes; device FPS recorded in the checklist.

## Implementation sequence

1. `SurfaceModifier` + neutral default threaded through
   `controller.step`/`SoapSim` → verify: unit tests incl. neutral
   regression.
2. Schema 1.1 surfaces + manifest types + gameplay checks → verify:
   track-schema tests incl. 1.0 back-compat, `validate:tracks` green.
3. Loader friction-from-surfaces + body→surface map + `SurfaceTracker`
   raycast + `game.ts` wiring + `surface()` debug probe → verify:
   existing e2e green (probe null on test-flat).
4. Builder extraction (test-flat GLBs regenerate identically) +
   bathroom generator + hand-authored `track.json` → verify:
   `validate:tracks`; manual drive with `?debug=1`.
5. `validate:tracks` GLB mesh-name check + broken fixture → verify:
   fixture fails, real tracks pass.
6. `bathroom.spec.ts` e2e, feel tuning, docs, checklist rows → verify:
   full lint/typecheck/test/validate/e2e suite.

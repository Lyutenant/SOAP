# Plan 011: Ship v1 — a polished, complete Soap Racer

## Status

Started 2026-09-23. Resumable: this section always names the last
green state and the next step.

- Environment: project-local caches (`.pnpm-store/`, `.cache/`),
  Playwright Chromium + WebKit installed to `.cache/ms-playwright`.
- Havok + Babylon `NullEngine` run headless in Node → the track bot
  (below) needs no browser.
- Baseline: 78 unit tests green; lint/typecheck green.
- M1 code in progress: `apps/game/src/render/` (procedural textures,
  material presets, sky/IBL/shadows, post FX, soap visual, particles,
  pickups, chase camera) wired into `game.ts`; generators tag material
  presets; tracks regenerated. Audio engine landed in
  `apps/game/src/audio/` (not yet wired). Lint/typecheck/unit green.
- Blocked on visual verification: sandboxed Chromium/WebKit cannot
  launch (mach-port lookups denied). Awaiting owner choice.
- Next: screenshot review of M1, then wire audio + game flow (M2).

## Goal

A bare URL on the reference iPhone (portrait, one thumb) and on a
desktop browser opens a title screen, lets the player pick one of
several good-looking tracks, races with countdown, sound, effects and
a readable HUD, and ends on a results screen with medals and a saved
best time — at the quality bar of the owner's reference (procedural
Three.js demo games: no external assets, bloom, rich materials,
synthesized audio, mobile controls).

## Scope

### M1 — Rendering foundation (existing tracks)

- Render pipeline: ACES tone mapping, bloom, FXAA, vignette/grading,
  one soft shadow-casting sun, procedural environment (sky/room dome +
  IBL cube for reflections), distance fog.
- Material library: glTF material _names_ select procedural presets
  (tile, porcelain, chrome, wood, fabric, paper, liquid, plastic…);
  unknown names fall back to the authored base color. Visual-only —
  no format change; documented in `TRACK_FORMAT.md`.
- Soap: rounded bar mesh, glossy translucent material, wear shrink,
  squash/stretch; foam trail, bubble bursts, splash on wet surfaces,
  boost sparkle; pickups as iridescent bubbles.
- Quality tiers (high/medium/low) with automatic downshift on
  sustained low FPS.

### M2 — Game flow, feel, audio

- Title screen over a live 3D scene, track select with medal state,
  3-2-1 countdown, redesigned HUD (bar gauge, boost pips, timer,
  checkpoint split), pause, results with medals, settings (quality,
  sound, music), first-run control hints.
- Camera juice: boost FOV kick, impact shake, speed-scaled chase.
- Audio: WebAudio synthesis only — slide hiss, brake grind, boost,
  pickup, checkpoint, impact, countdown, finish fanfare, music loop.

### M3 — Content

- Track format 1.2 (additive, optional): `pickups`, `medals`.
- Generator library: rounded/lathe/torus primitives and a spline
  "ribbon" track builder with curves, banking, continuous floors.
- Re-dress bathroom-01 and office-01; add new tracks (kitchen,
  bathtub) so the menu has four real tracks plus practice.
- Track bot: headless Havok autopilot drives every track in CI-style
  unit tests → proves completion, feeds medal times.

### M4 — QA, performance, docs

- e2e updated for the new flow; iPhone-portrait WebKit screenshots.
- Performance budget pass; deliverable packed; docs current.

## Out of scope

Multiplayer, online leaderboards, track editor, AI map generation,
external asset downloads, new runtime dependencies.

## Decisions (for owner review)

| Decision         | Choice                                              | Why                                                              |
| ---------------- | --------------------------------------------------- | ---------------------------------------------------------------- |
| Visual assets    | Procedural (code-generated textures, meshes, audio) | Matches reference; no licensing or download                      |
| Material presets | Keyed by glTF material name                         | Keeps tracks declarative; no schema change                       |
| Physics testing  | Headless Havok in Node (track bot)                  | Sandbox-friendly, deterministic, fast                            |
| Format           | 1.2 additive (`pickups`, `medals`)                  | Retires hardcoded dev pickups (the planned plan-011 format work) |

## Verification

- Unit + track-bot suites green; lint/typecheck green.
- e2e green in the browsers the sandbox permits.
- Screenshots of every track reviewed at iPhone portrait size.
- Owner device pass at M1 and at the end.

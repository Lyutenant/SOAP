# Plan 003: Track Loading

## Goal

Load a declarative `.soaptrack` manifest into a playable scene with ordered
checkpoints, respawns, lap timing, and local best times.

## In scope

- `packages/track-schema`: JSON Schema validation (Ajv) with JSON-path errors;
- `packages/track-schema`: gameplay validation (checkpoint id uniqueness,
  respawn `checkpointId` references, supported `formatVersion`, start-grid
  sanity);
- typed `TrackManifest` model produced only from validated input;
- `pnpm validate:tracks` validating every `tracks/**/track.json`;
- `apps/game`: track loading from a base URL (unpacked package layout:
  `track.json` + GLB files fetched relative to it);
- visual GLB loaded for rendering; collision GLB instantiated as static
  physics bodies only (mesh shape), never rendered;
- soap placed at start-grid slot 0;
- ordered checkpoint trigger volumes; missed checkpoints do not count;
- lap/finish timing with on-screen timer;
- respawn at last passed checkpoint (replaces reset-to-start), triggered by
  `R` or by falling below the track's fail height;
- local best time per track id in `localStorage`;
- a committed test track under `tracks/test-flat/` with generated GLBs
  (flat floor plus a few walls), used by unit and e2e tests;
- e2e: load the test track, cross a checkpoint, finish a lap, respawn.

## Out of scope

- ZIP `.soaptrack` archives (loader consumes the unpacked layout; archive
  support arrives with user-generated content);
- interpretation of the reserved `surfaces`, `hazards`, `bounds`,
  `performance` sections;
- moving hazards, boost zones, and surface handling modifiers;
- track editor and AI generation;
- online storage or leaderboards;
- final art and audio.

## New dependencies (require approval with this plan)

- `ajv` (runtime, `packages/track-schema`): JSON Schema draft 2020-12
  validation;
- `@gltf-transform/core` (dev only): script to generate the test track GLBs;
- `@babylonjs/loaders` (runtime, `apps/game`): glTF import.

## Acceptance criteria

- invalid manifests are rejected before any scene mutation, with a
  human-readable message and JSON path;
- unsafe or dangling references (bad `checkpointId`, traversal paths) are
  rejected by gameplay validation;
- `pnpm validate:tracks` passes for the committed test track and fails for
  a deliberately broken fixture;
- the game loads the test track, and the soap drives on collision geometry
  that is not the visual mesh;
- checkpoints only register in order; a full lap produces a finish time;
- respawn restores the soap at the last passed checkpoint with zeroed
  velocity;
- best time persists across a reload;
- unit, integration, and e2e tests cover the above; all existing checks
  stay green.

## Implementation sequence

1. Ajv validation + typed manifest in `packages/track-schema` → verify:
   unit tests for valid minimal, valid complete, malformed, unsafe.
2. Gameplay validation → verify: unit tests for reference and version
   errors.
3. Test-track generator script and committed `tracks/test-flat/` → verify:
   `pnpm validate:tracks`.
4. Loader in `apps/game` (fetch, GLB instantiation, physics bodies) →
   verify: e2e boots the track.
5. Checkpoints, timing, respawn, best time → verify: e2e lap + respawn.
6. Update README and TRACK_FORMAT docs; move plan to completed.

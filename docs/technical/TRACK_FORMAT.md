# Soap Track Format

## Purpose

A `.soaptrack` package contains everything needed to load a race track without executing user code.

## Package structure

```text
example.soaptrack
├── track.json
├── scene.glb
├── collision.glb
├── thumbnail.webp
└── assets/
```

The package may be implemented as a ZIP archive with a custom extension.

The current runtime consumes the unpacked layout over HTTP (a directory
containing `track.json` and its assets). ZIP archive support arrives with
user-generated content.

Beside (not inside) the track packages, the site serves `index.json`:
an ordered JSON array of track ids that drives the in-game track menu
(plan 006). It is deployment inventory, not part of the `.soaptrack`
format — package contents and versioning are unaffected by it.
`pnpm validate:tracks` checks it both ways: every listed id must be a
valid track directory, and every track directory must be listed.

## Required data

`track.json` contains:

- format version;
- metadata;
- scene references;
- start grid;
- route;
- checkpoints;
- respawn points;
- surfaces;
- hazards;
- bounds;
- performance metadata.

In format version 1.0, `surfaces`, `hazards`, `bounds`, and `performance` were reserved sections. Format 1.1 defines `surfaces`; `hazards`, `bounds`, and `performance` remain reserved: the schema accepts them but does not constrain their contents, and loaders must not interpret them until a minor version defines their structure.

## Surfaces (format 1.1)

A surface maps named collision-model meshes to handling data. The geometry itself is the source of truth for where a surface applies; there are no separate region volumes.

Each entry contains:

- `id` — unique slug;
- `meshes` — node names in the collision model (each name may belong to at most one surface, must exist in the GLB on exactly one mesh-bearing node — duplicates would make surface ownership ambiguous — and must contain exactly one primitive — engines load multi-primitive nodes as split meshes, and collision models carry no materials so extra primitives have no purpose; `pnpm validate:tracks` and the runtime loader check all of this);
- `friction` — optional physics-material friction, replacing the loader default (0.05) for those meshes;
- `lateralGripMultiplier`, `forwardDragMultiplier`, `steeringMultiplier`, `boostMultiplier` — optional per-step handling multipliers, default 1 (see `docs/technical/PHYSICS.md`).

Declaring `surfaces` requires `formatVersion` 1.1 or later; 1.0 manifests without the section remain valid unchanged.

## Pickups, medals, and theme (format 1.2)

Format 1.2 adds three optional, purely additive fields. Declaring any of them requires `formatVersion` 1.2 or later; 1.0 and 1.1 manifests without them remain valid unchanged.

- `pickups` — at most 64 entries of `{ "position": [x, y, z], "kind": "boost" }`. `kind` is optional and defaults to `"boost"`, currently the only kind: driving through the pickup (within 0.25 m of `position`) grants one boost charge, up to the cap of 3. Place pickups about 0.15 m above the floor, where the soap's center passes. All pickups reset on restart.
- `medals` — `{ "gold": s, "silver": s, "bronze": s }`, target finish times in seconds; a finish at or under a time earns that medal. Validation requires `0 < gold < silver < bronze`. Shipped tracks derive them from the headless track bot's best time (gold ≈ bot × 1.05, silver × 1.25, bronze × 1.6, rounded to 0.5 s).
- `scene.theme` — one of `bathroom`, `office`, `kitchen`, `bathtub`, `studio`: the lighting and giant-room preset the game dresses the track with. Presentation only; it never changes gameplay. Without it the game picks a preset from the track id prefix (`bathroom-01` → `bathroom`) and falls back to `studio`.

## Material names

Visual-model glTF material _names_ select procedural material presets (see `apps/game/src/render/materials.ts`): `tile`, `porcelain`, `marble`, `chrome`, `mirror`, `metal`, `wood`, `fabric`, `paper`, `carpet`, `plastic`, `rubber`, `gel`, `liquid`, `glass`, `foam`, `glow`. Anything after a `#` is ignored (`wood#desk` is `wood`), and an unknown or missing name uses the default preset. The preset is tinted by the material's authored base color.

This is a presentation convention, not part of the schema: it never changes physics (collision models carry no materials), and a track that names no presets still renders from its base colors. Declared surfaces override the look on top (boost surfaces get animated chevrons in their own hue, slick ones a wet glaze with drifting glints, slow ones a matte finish).

## Conventions

- Positions are `[x, y, z]` in meters, Y-up.
- Rotations are Euler angles in degrees as `[x, y, z]`, applied in yaw (Y), pitch (X), roll (Z) order.

## Security

Track packages may not contain:

- JavaScript;
- WebAssembly;
- HTML;
- remote scripts;
- executable plugins;
- unrestricted external URLs.

All references must resolve inside the package unless explicitly allowed by the host application.

The schema rejects asset paths containing `..`, a leading slash, or any percent sign (URL parsers normalize encoded dot segments such as `%2e%2e` into `..`), but the package loader remains responsible for resolving every path and rejecting any result that escapes the package root.

## Geometry

- `scene.glb`: visual scene.
- `collision.glb`: simplified static collision geometry.
- Dynamic and kinematic prefabs are referenced declaratively.

## Validation

Validation occurs in two stages:

1. JSON Schema validation.
2. Gameplay validation.

Gameplay validation checks:

- reachable ordered checkpoints;
- valid respawn points;
- valid asset references;
- supported collider types;
- safe route widths;
- supported format version;
- performance limits.

## Versioning

- Major version: breaking changes.
- Minor version: additive compatible changes.
- Patch version: documentation or validation clarification.

See `schemas/soaptrack.schema.json`.

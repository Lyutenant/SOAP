# Soap Track Format

## Built-in arcade circuits

The six entries in `apps/game/src/arcade/circuits.json` are bundled game data. `parseCircuits` validates them with the strict Ajv schema in `packages/track-schema/src/circuit.ts` before a race is created. Each entry has a unique slug, display title, room, width, lap count and three ascending medal times in seconds (gold, silver, bronze).

- Control points are triples of horizontal X, horizontal Z and elevation. The loop joins the last point to the first. Spacing and slope are checked across that seam.
- Features are triples of kind, distance in thousandths of a lap and lateral offset in half-widths. A negative offset is left. Valid kinds are `bubble`, `pad`, `ramp`, `sticky`, `block` and `sweep`.
- The renderer selects the room's models and animation from compiled code. Circuit data cannot name a file, URL or script. There is no upload path.
- After changing a recipe, run `pnpm validate:tracks`, `pnpm test` and the browser checks. The arcade tests sample the full route, check curvature and clearance, then simulate all three laps.

The package contract below is unchanged. It governs the separate hosted lab and its existing assets.

---

# Track lab package format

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

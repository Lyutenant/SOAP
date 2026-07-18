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

In format version 1.0, `surfaces`, `hazards`, `bounds`, and `performance` are reserved sections: the schema accepts them but does not yet constrain their contents, and loaders must not interpret them until a minor version defines their structure.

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

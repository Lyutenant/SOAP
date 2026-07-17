# ADR-002: Use Havok Physics through Babylon.js

## Status

Accepted for initial implementation.

## Context

The game needs browser-compatible rigid-body physics, compound colliders, static and kinematic bodies, collision events, and mobile performance.

## Decision

Use Havok Physics through Babylon.js.

## Consequences

- Soap handling remains a custom arcade controller.
- The engine handles rigid bodies, collisions, and gravity.
- Track files remain engine-independent.
- Physics-specific tuning lives in typed configuration.
- Visual meshes are not used directly as dynamic collision meshes.

# ADR-001: Use Babylon.js

## Status

Accepted for initial implementation.

## Context

The project needs browser-based 3D rendering, camera systems and materials. [ADR 006](ADR-006-desktop-release.md) keeps the Babylon.js renderer for the desktop game.

## Decision

Use Babylon.js as the initial rendering framework.

## Consequences

- The game application may use Babylon.js types.
- Core schemas and validation packages must remain engine-independent.
- Engine-specific code should be isolated from track-domain types.
- A future engine migration would require a new ADR.

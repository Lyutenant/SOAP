# Physics Package Instructions

Scope: `packages/physics/**`

Required reading:

- `docs/game-design/SOAP_HANDLING.md`
- `docs/technical/PHYSICS.md`
- `docs/decisions/ADR-006-desktop-release.md`

Rules:

- Fixed timestep only.
- No direct velocity rotation for steering.
- No rendering dependencies.
- Avoid allocations in simulation loops.
- Expose tuning through typed configuration.
- Add regression tests for every physics bug.

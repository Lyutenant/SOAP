# Physics Specification

## Engine

Initial decision: Babylon.js Havok integration.

See `docs/decisions/ADR-002-physics-engine.md`.

## Units

- distance: meters;
- mass: kilograms;
- time: seconds;
- gravity: `[0, -9.81, 0]`.

## Fixed timestep

Target:

- 60 Hz physics;
- configurable for testing;
- bounded catch-up steps to avoid spiral-of-death behavior.

## Soap rigid body

The soap uses:

- one dynamic rigid body;
- rounded-box or convex-hull collider;
- configurable mass;
- configurable center of mass;
- constrained maximum angular speed;
- sleeping disabled while player-controlled.

## Custom soap controller

The controller provides:

- propulsion;
- steering torque;
- lateral-velocity damping;
- forward drag;
- speed-dependent grip;
- angular damping;
- upright stabilization;
- brake/grip behavior;
- limited air control;
- reset behavior.

## Velocity decomposition

Horizontal velocity is decomposed into:

- forward component;
- lateral component.

Lateral correction is applied gradually. Velocity is never rotated directly in response to steering.

## Surface interaction

Physics material friction alone is insufficient.

Each surface may modify:

- overall drag;
- lateral grip;
- steering authority;
- acceleration;
- braking;
- visual and audio feedback.

## Collision geometry

Use:

- boxes;
- spheres;
- capsules;
- cylinders;
- convex hulls;
- compound colliders.

Use static triangle meshes only where simpler colliders cannot represent the surface adequately.

Do not use detailed visual meshes as dynamic collision geometry.

## Object body types

- Static: floors, walls, fixed scenery.
- Dynamic: soap and selected loose objects.
- Kinematic: scripted moving hazards.

## Performance limits

MVP target:

- one player soap;
- fewer than 30 awake dynamic bodies near the player;
- static scenery for most objects;
- sleep inactive dynamic bodies;
- avoid per-step allocations.

## Determinism

Perfect cross-platform determinism is not required for MVP.

Required:

- stable behavior across frame rates;
- reproducible regression scenes within reasonable tolerances;
- fixed-step simulation.

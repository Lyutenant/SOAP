# Physics Specification

## Desktop arcade

The arcade uses a fixed 60 Hz controller in `packages/physics/src/slider.ts`. One unit of progress represents a metre. `Loop` samples a closed Catmull–Rom curve at approximately half-metre intervals. It stores height, tangent yaw, slope and signed curvature. Looking up a signed offset from the centreline costs constant time. Forward distance includes all completed laps.

The steering command, nose yaw and lateral velocity each have their own response. Drift lowers lateral damping. Braking raises it. The curve contributes an outward acceleration. A bounded correction for the radius of the chosen line makes inside lines shorter. The model keeps sliding forward even when the nose points across the track.

Two-bar contact uses an ellipse and relative height. Each bar receives a lateral correction and an impulse. Excess separation at a rail moves the other participant. No collision changes lap distance directly. Opponents use the same step and get ordinary steering, throttle, drift and boost inputs. The difficulty setting changes their decisions.

Each racer keeps a per-feature lap stamp. Ramps supply a gradual rise and a ballistic arc above the track. Airborne bars clear ground hazards. Hazard locations use simulation time, including the moving sweep. The render mesh never supplies collision data.

The finish time interpolates the crossing within the last fixed step. The presentation can coast past the line without advancing the player. The remaining participants finish in bounded fixed steps before cup points are assigned. See [handling intent](../game-design/SOAP_HANDLING.md).

---

# Track lab physics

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

The controller (`ConsumableSoapController`; intent in
`docs/game-design/SOAP_HANDLING.md`) provides:

- auto-cruise: fixed inherent acceleration against speed-proportional
  drag (emergent top speed, no player throttle);
- differential-brake steering torque (one-sided brake yaws toward the
  braked side, authority peaks then tapers with speed);
- weathervane align torque while coasting;
- lateral-velocity damping with both-brake grip boost;
- pad forces from boost surfaces;
- angular damping;
- upright stabilization;
- wear accounting (brake force × distance drains `massFraction`);
- reset behavior.

## Velocity decomposition

Horizontal velocity is decomposed into:

- forward component;
- lateral component.

Lateral correction is applied gradually. Velocity is never rotated directly in response to steering.

## Surface interaction

Physics material friction alone is insufficient.

Surfaces are declared in the track manifest (format 1.1) as named collision meshes with handling data. At runtime:

- static physics-material friction per mesh is applied once at load;
- a `SurfaceModifier` (lateral grip, forward drag, steering, boost multipliers) is resolved each fixed step by `SurfaceTracker` — one downward raycast from the soap center with a preallocated result — and passed into `ConsumableSoapController.step`. The neutral modifier is behaviorally identical to no surface;
- a boost multiplier above 1 acts as an acceleration pad pushing along the heading toward a capped pad speed; there are no impulses, so leaving a boost surface decays speed through drag back to cruise.

Collision filter membership (`apps/game/src/collisionGroups.ts`) exists only so the raycast can ignore the soap's own body; every group still collides with every other group.

Visual and audio surface feedback is future work.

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

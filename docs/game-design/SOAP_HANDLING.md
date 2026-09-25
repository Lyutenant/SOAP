# Soap Handling Design

The consumable-soap model, accepted 2026-08-15 after the plan-008 A/B
prototype, with steering and braking separated on 2026-09-24 after the
owner's plan-011 device pass (`HANDLING_EXPLORATION.md` records the
exploration and the constants' history; the constants themselves live
in `DEFAULT_CONSUMABLE_SOAP_CONFIG`, `packages/physics/src/consumable.ts`).

## Design goal

The soap should be easy to move, quick to point, hard to master — and
the bar itself is the resource: braking grinds it away.

## Core rule

The soap has no self-propulsion and the player has no throttle. Motion
comes from the start launch, an inherent auto-cruise, gravity on
slopes, acceleration pads, and boost bursts. The player has two
separate controls:

- **steer** (-1..1) turns the nose directly. It never slows the soap
  and never wears the bar;
- **brake** (0..1) is friction: it slows the soap, adds lateral grip
  (the grip/recovery tool), and is the **only** thing that wears the
  bar. A light brake is a gentle scrub; a full brake bites hard and
  grinds the bar fast.

The velocity is never rotated directly: lateral grip pulls the path
toward the nose, so a turn opens a visible drift. Existing momentum
persists through turns.

(History: until 2026-09-24 braking _was_ steering — one-sided braking
yawed the nose. The owner found turning sluggish and the forced
brake-with-every-turn "just not right"; that rule is retired.)

## Steering

- The steer commands a target yaw rate; a stiff yaw servo reaches ~90%
  of it within ~0.12 s — snappy, arcade.
- Authority grows from zero at a standstill, peaks around cruise speed
  and tapers gently above it: full steer at cruise turns ~178°/s on a
  ~1.65 m radius; braked down to ~2.5 m/s the radius is ~1 m; on a
  boost the arc is wider and more committed.
- Released, a weathervane swings the nose toward the velocity, so
  contact knocks straighten out; the rotation stops within ~0.15 s.
- Surfaces scale the authority (`steeringMultiplier`).

### Input shaping

- Touch pad: horizontal distance from the center seam is the steer,
  through a small dead zone (7%) and a racing-game expo curve
  `y = (1-k)·x + k·x³` with k = 0.55 — fine control near the center,
  full lock at the edge.
- Keyboard (`A`/`D`, `←`/`→`): the steer ramps to full lock over
  0.12 s instead of snapping, and returns to center twice as fast.
  Both held cancel to center (it is not a brake).
- Constants: `apps/game/src/input.ts` (`STEER_DEAD_ZONE`, `STEER_EXPO`,
  `STEER_RAMP_SECONDS`, `STEER_RETURN_SECONDS`).

## Braking

- Pad: the top 15% of the pad is a glide band (no brake); below it the
  brake rises linearly to 1 at the bottom. Keyboard `S`/`↓`/`Space` is a
  full brake.
- The physics shapes the brake into friction `brake²` for drag and
  wear, so a light touch costs little speed or bar, while lateral grip
  reads the brake linearly — a light touch already tightens the line.
- Full brake from cruise: ~1.7 m/s after 0.5 s, flooring near
  0.8 m/s. Wear is 2% of the bar per meter at full brake (0.5%/m at
  half).
- Braking before a corner is the skill: the slower soap turns tighter.

## Auto-cruise

A fixed inherent acceleration along the heading, against
speed-proportional drag, converges the soap to an emergent top speed
(5.5 m/s, the launch speed) from either side: scrubbed speed
self-recovers after braking, and boost overspeed decays gracefully.
Recovery from below is deliberately faster than decay from above (a
below-cruise recovery boost that fades out exactly at cruise speed):
corner exits snap back in under a second instead of dragging, while
boost tails keep their lazy decay. Braking scales the recovery boost
away, so the full-brake floor is unaffected. On open ground the soap
never fully stops, so a sustained stop can only mean a wall pin (see
failure below).

## The consumable bar

- The bar starts at 100% and wears in proportion to brake friction and
  distance ground; the mesh visibly shrinks (the collider does not).
- At zero the soap is gone: respawn at the last checkpoint with a
  partial bar.
- Pickups grant boost charges (start 2, cap 3); the boost button
  spends one as an instant +3.5 m/s burst along the heading.
- Track-design principle: the large majority of terrain is neutral —
  no acceleration, no friction, momentum preserved. Boost and friction
  elements are short, localized zones (kart-style pads and hazards),
  not long stretches.

## The bar's size

The collider is 0.07 × 0.035 × 0.112 m (`SOAP_SIZE` in
`packages/physics`, 1.4× the plan-008 bar after the owner found it too
small); mass and inertia-dependent torques scale with it.

## Desired feel

At low speed:

- manageable;
- steering authority grows with speed;
- tight turns, easy to recover.

At high speed:

- wider, more committed arcs and a bigger slide;
- greater stopping distance;
- more dramatic collisions.

## Not a car

The soap:

- has no wheels;
- should not use a wheel or tire model;
- should not instantly redirect velocity when steering;
- should not behave like a conventional kart.

## Player skill

A skilled player learns:

- how early to turn in, and how much steer a corner needs;
- when a corner needs braking first — and how much bar it will cost;
- how to feather the brake as a grip tool without scrubbing speed;
- when to spend a boost charge and when to hoard it;
- how surfaces alter handling;
- how to exploit controlled sliding.

## Drift behavior

Drift emerges when the soap's facing direction differs from its
movement direction: the nose turns faster than lateral grip can swing
the velocity after it (~20° in a full-lock turn at cruise, more at
boost speed). Most of the speed the slide would scrub is handed back
along the heading (`gripRetention`), so a turn keeps its pace. A
useful drift should be:

- visually readable;
- controllable — releasing coasts the nose back (weathervane), the
  brake grips the path back to the nose;
- deepening with entry speed, never artificially clamped;
- faster than stopping and turning sharply;
- risky near edges and obstacles.

## Upright behavior

The soap is a dynamic rigid body and may roll or tumble during crashes.

Artificial stabilization should:

- preserve ordinary driveability;
- recover from moderate roll angles;
- allow spectacular crashes;
- avoid instantly snapping upright.

## Failure philosophy

Fail states owned by handling:

- **worn to nothing** — the bar hit zero; respawn with a partial bar;
- **stall death** — a sustained near-stop. Auto-cruise makes
  open-ground stops impossible, so a stop always means the soap is
  pinned nose-first against geometry, where steering has no authority
  (it needs speed) and a boost fires into the wall; waiting would be a
  trap, so the respawn is unconditional. Falling is not stalling — the
  out-of-bounds respawn owns falls.

The player should think:

> I entered that turn too fast.

The player should not think:

> The physics engine randomly threw me away.

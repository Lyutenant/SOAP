# Soap Handling Design

## Desktop racing

Every bar slides. The course supplies the forward tangent, while the player aims the nose across it. A bend carries momentum towards the outside. Releasing the steering key settles the nose before all sideways motion stops. This lets a short tap make a small correction and a sustained input change lanes.

- Holding W reaches full throttle. Letting go coasts at 59% of cruising speed. Braking adds grip and lowers the target to 5 m/s.
- Pressing Space while steering loosens grip above 11 m/s. Blue charge starts at 0.42 and gold at 1.04. Tighter steering charges faster. Release for a burst, or brake to cancel. Reversing the drift reduces stored charge.
- Each soap starts with one lightning charge and can carry three. Tapping Shift spends one. A held key cannot consume a whole stock. A tap of Shift or the middle mouse button is remembered between steps, even if it follows the release of a held boost.
- A purple board lifts the soap before takeoff. Press or hold drift during the first 0.49 seconds of the 0.94 second jump for a roll. Landing gives one extra burst unless the player brakes.
- Bumping another bar pushes both sideways. A rail, an obstacle and a sticky patch each cost speed differently. The soap stays in play and retains its lap progress.

The eight tuning sets in `apps/game/src/arcade/catalog.ts` change cruising speed, lateral grip and burst duration. See [the physics specification](../technical/PHYSICS.md) for how this maps to the simulation.

---

# Track lab handling

The consumable-soap model, accepted 2026-08-15 after the plan-008 A/B
prototype (`HANDLING_EXPLORATION.md` records the exploration and the
constants' history).

## Design goal

The soap should be easy to move, difficult to aim, and rewarding to
master — and the bar itself is the resource: driving hard grinds it
away.

## Core rule

The soap has no self-propulsion and the player has no throttle. Motion
comes from the start launch, an inherent auto-cruise, gravity on
slopes, acceleration pads, and boost bursts. The player controls the
soap only by braking:

- one-sided braking slows that side and yaws the nose toward it
  (differential friction) — braking **is** steering;
- both-sided braking slows the soap straight and adds lateral grip
  (the grip/recovery action);
- braking is the only thing that wears the bar.

Existing momentum persists through turns, creating drift.

## Auto-cruise

A fixed inherent acceleration along the heading, against
speed-proportional drag, converges the soap to an emergent top speed
(~4 m/s) from either side: scrubbed speed self-recovers after turns,
and boost overspeed decays gracefully. Recovery from below is
deliberately faster than decay from above (a below-cruise recovery
boost that fades out exactly at cruise speed): corner exits snap back
in under a second instead of dragging, while boost tails keep their
lazy decay. Braking scales the recovery boost away, so the both-brake
floor is unaffected. A full both-sided brake floors
out near 0.8 m/s — on open ground the soap never fully stops, so a
sustained stop can only mean a wall pin (see failure below). While
coasting, a weathervane torque swings the nose toward the velocity so
contact knocks straighten out; any brake press hands the nose fully to
the player.

## The consumable bar

- The bar starts at 100% and wears in proportion to brake force and
  distance ground; the mesh visibly shrinks (the collider does not).
- At zero the soap is gone: respawn at the last checkpoint with a
  partial bar.
- Pickups grant boost charges (start 2, cap 3); the boost button
  spends one as an instant burst along the heading. The input layer remembers short taps until the next physics step and clears them when the window loses focus.
- Track-design principle: the large majority of terrain is neutral —
  no acceleration, no friction, momentum preserved. Boost and friction
  elements are short, localized zones (kart-style pads and hazards),
  not long stretches.

## Desired feel

At low speed:

- manageable;
- steering authority grows with speed (friction needs motion);
- easy to recover.

At high speed:

- wider, more committed drifts (authority tapers past its peak);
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

- when to begin a braking turn and which side to feather;
- how much speed to carry — and how much bar it will cost;
- how to open, hold, and recover a drift;
- when to spend a boost charge and when to hoard it;
- how surfaces alter handling;
- how to exploit controlled sliding.

## Drift behavior

Drift emerges when the soap's facing direction differs from its
movement direction: a one-sided brake yaws the body faster than the
velocity vector rotates, opening a visible drift window. A useful
drift should be:

- visually readable;
- controllable — releasing coasts the nose back (weathervane), the
  both-sided brake grips the path back to the nose;
- deepening with entry speed, never artificially clamped — an
  overheld one-sided brake can spin out;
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
  pinned nose-first against geometry, where brake steering has no
  authority and a boost fires into the wall; waiting would be a trap,
  so the respawn is unconditional. Falling is not stalling — the
  out-of-bounds respawn owns falls.

The player should think:

> I entered that turn too fast.

The player should not think:

> The physics engine randomly threw me away.

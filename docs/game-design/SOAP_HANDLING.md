# Soap Handling Design

## Design goal

The soap should be easy to move, difficult to aim, and rewarding to master.

## Core rule

The player controls the soap's orientation and propulsion, not its velocity vector directly.

Existing momentum persists through turns, creating drift.

## Desired feel

At low speed:

- manageable;
- responsive;
- easy to recover.

At high speed:

- wider drift;
- reduced steering authority;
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

- when to begin turning;
- how much speed to carry;
- how to countersteer;
- when to use brake/grip;
- how surfaces alter handling;
- how to exploit controlled sliding.

## Drift behavior

Drift emerges when the soap's facing direction differs from its movement direction.

A useful drift should be:

- visually readable;
- controllable through countersteer;
- recoverable;
- faster than stopping and turning sharply;
- risky near edges and obstacles.

## Brake/grip action

The brake/grip action:

- reduces forward speed;
- increases lateral grip;
- reduces spin;
- helps recovery;
- held at a near-standstill, backs the soap out slowly (reverse);
- may visually produce foam or deformation.

## Upright behavior

The soap is a dynamic rigid body and may roll or tumble during crashes.

Artificial stabilization should:

- preserve ordinary driveability;
- recover from moderate roll angles;
- allow spectacular crashes;
- avoid instantly snapping upright.

## Failure philosophy

The player should think:

> I entered that turn too fast.

The player should not think:

> The physics engine randomly threw me away.

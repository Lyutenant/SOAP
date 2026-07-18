# Surfaces and Hazards

## Surface system

A surface has both physical and gameplay properties.

Suggested fields:

- friction;
- lateral-grip multiplier;
- forward-drag multiplier;
- steering multiplier;
- boost multiplier;
- visual effect;
- audio effect.

## Initial surfaces

| Surface        | Character             |
| -------------- | --------------------- |
| Dry wood       | Baseline              |
| Wet porcelain  | Very low grip         |
| Glass          | Fast and dangerous    |
| Carpet         | Slow but controllable |
| Paper          | Predictable           |
| Sponge         | Heavy slowdown        |
| Toothpaste     | Slippery boost        |
| Sticky residue | Sudden high grip      |

## Hazard categories

- static obstacle;
- moving obstacle;
- sweeping obstacle;
- falling object;
- wind zone;
- liquid flow;
- heat zone;
- crushing hazard;
- out-of-bounds volume.

## Hazard rules

- Hazards must be telegraphed.
- Hazards should use reusable declarative behavior.
- Hazard behavior must not require arbitrary user scripts.
- Hazards must define recovery or respawn behavior.

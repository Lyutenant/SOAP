# Surfaces and Hazards

## Desktop race vocabulary

Every room has its own road finish. The same six features keep the same rules throughout the cups.

| Cue                       | Effect                                                                                   |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| Floating lightning bubble | Adds a charge up to the limit of three. Each racer gets a separate chance on every lap.  |
| Blue arrows               | Brief acceleration on contact. The faucet showers in Bubble Bay mark some of these pads. |
| Purple ramp               | Launches the soap on a high arc. Hold drift at takeoff to roll and gain a landing boost. |
| Berry-colored spill       | Cuts boost and lowers the speed target for 0.69 seconds.                                 |
| Obstacle on a red ring    | Costs speed and spins the soap on contact. A duck also quacks.                           |
| Moving red ring           | The same obstacle sweeps across the road at a predictable pace.                          |

Rails help the soap recover after a slide. Other bars can nudge it sideways. Jumping clears ground hazards. Airborne players can still collect a bubble by crossing its lane.

---

# Track lab surfaces and hazard vocabulary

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

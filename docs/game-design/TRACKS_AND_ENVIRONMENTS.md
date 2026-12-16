# Tracks and Environments

## The championship circuits

| Cup    | Circuit       | Surface and landmarks                                   |
| ------ | ------------- | ------------------------------------------------------- |
| Splash | Bubble Bay    | Glazed tiles, faucet showers, towels and rubber ducks   |
| Splash | Citrus Sprint | Cutting board, oranges, mugs and a flying breakfast     |
| Splash | Desk Derby    | Graph paper, a ruler bridge and a duck in a paper plane |
| Turbo  | Spin City     | Stitched fabric, rolling bubbles and a rotating dryer   |
| Turbo  | Toybox Twist  | A plastic track, teddy bears and a bouncing beach ball  |
| Turbo  | Neon Nights   | Luminous grid, cabinets, speakers and a music meter     |

All circuits are visible from the first session. The first cup offers wider roads. The second asks for more frequent corrections and tighter lines. Chevrons mark bends and hazard markings stay consistent between rooms.

The six built-in recipes live in `apps/game/src/arcade/circuits.json`. See [the format notes](../technical/TRACK_FORMAT.md) for measurements and validation.

---

# Track lab concepts

## Environment principle

Every track begins with an ordinary real-world scene that becomes extraordinary at soap scale.

## Initial environments

### Bathroom

Possible elements:

- sink basin;
- faucet stream;
- toothbrush ramp;
- toothpaste boost;
- water puddles;
- drain hazard;
- soap dish start;
- towel finish area.

### Office

Possible elements:

- keyboard city;
- mouse-pad drift zone;
- cable guardrails;
- coffee spill;
- notebook ramp;
- stapler tunnel;
- desk-edge fall zones.

### Kitchen

Possible elements:

- cutting-board straights;
- sponge slowdown;
- butter or oil slide zones;
- fork barriers;
- plate curves;
- sink hazards.

## Track-design rules

Each track should include:

- a strong visual landmark;
- at least one memorable surface transition;
- at least one comedic hazard;
- at least one recoverable crash zone;
- at least one optional shortcut;
- safe and readable respawn locations.

## Scale

World units use meters.

Default soap dimensions:

- length: 0.08 m;
- width: 0.05 m;
- height: 0.025 m.

Objects should remain believable relative to those dimensions, though deliberate exaggeration is allowed for readability and humor.

# Core Gameplay

## Race structure

The default mode is a point-to-point or lap-based time trial with checkpoints.

## Player inputs

MVP controls (acceleration is automatic — see
`SOAP_HANDLING.md` auto-cruise; steering is differential braking):

- brake left / brake right (analog) — slows that side, turns the nose
  toward it;
- both brakes — straight braking with extra grip;
- boost — spends one collected charge as an instant burst;
- reset to last checkpoint;
- pause.

On touch these all live on one thumb: a 2D analog pad (horizontal
position = side and strength, depth = both-brake force) with the boost
button at its neutral top-center.

## Checkpoints

- Checkpoints must be passed in order.
- Missing a checkpoint invalidates shortcut progress.
- Each checkpoint stores a safe respawn transform.
- Checkpoint gates are invisible during normal play unless needed for clarity.

## Failure and recovery

Soft failures:

- spinning;
- sliding off the racing line;
- colliding with objects;
- becoming temporarily wedged;
- losing speed on high-friction surfaces.

Hard failures:

- falling out of bounds;
- entering a drain;
- wearing the bar to nothing (respawn keeps a partial bar);
- a sustained stall — pinned against geometry (`SOAP_HANDLING.md`
  failure philosophy);
- exceeding a fail-volume boundary.

Hard failures respawn at the latest valid checkpoint with a small time penalty.

## Scoring

MVP primary score:

- finish time.

Optional secondary score:

- drift score;
- collision-free bonus;
- shortcut bonus;
- collectible count.

## Track length

MVP target:

- three to five minutes for a first-time player;
- one to three minutes for a practiced player.

## Difficulty philosophy

Difficulty should come from:

- speed management;
- soap-wear and boost-charge management;
- drift angle;
- surface transitions;
- route choice;
- moving hazards;
- narrow passages.

Difficulty should not come from:

- unpredictable collision explosions;
- invisible barriers;
- arbitrary camera failure;
- untelegraphed instant death;
- excessive touch precision.

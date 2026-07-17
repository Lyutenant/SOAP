# Core Gameplay

## Race structure

The default mode is a point-to-point or lap-based time trial with checkpoints.

## Player inputs

MVP controls:

- steer left/right;
- accelerate;
- brake/grip;
- reset to last checkpoint;
- pause.

Acceleration may later become automatic on mobile if testing shows it improves usability.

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
- becoming irrecoverably trapped;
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

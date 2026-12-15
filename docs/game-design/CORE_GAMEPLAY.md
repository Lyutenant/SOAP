# Core gameplay

## Desktop arcade

The original three-lap circuits are closed loops. Each player starts 16 metres before the line. The clock starts at green and runs through the last crossing. The first lap includes that initial run-up. The bar glides when the player releases the throttle. Recovery returns it to the centre at reduced speed and preserves distance, collected items and elapsed time.

### Competition

- **Quick Race** runs any circuit against five opponents. Choose Chill, Sport or Turbo before starting.
- **Grand Prix** runs the three Splash Cup or three Turbo Cup tracks in order. Each round awards 12, 9, 7, 5, 3 and 1 points. The latest finish order breaks ties. The game saves the original soap, field order, difficulty, completed round count and points between rounds. Leaving midway discards the current run. Completing a cup writes its best placing.
- **Time Trial** is a solo three-lap run. Bronze, silver and gold targets belong to each circuit. The stopwatch shows the personal best, next target and optional split against the best recording. The fastest lap is highlighted at the finish.

The podium shows the first three finishers, the current points leaders in Grand Prix or the solo soap on a plinth matching its medal. Each rival difficulty tracks the best finishing place on every circuit and in each cup. Race times are compared across difficulty classes. Time Trial has its own records.

The finish order uses interpolated crossing times. Racers still on the road keep driving at the same fixed step for the results. A player never waits for an opponent to complete the remaining laps. A trial counts towards finishing, pickup and drift goals. Only victories against a field count towards race wins.

### Inputs

| Action                  | Input                                                |
| ----------------------- | ---------------------------------------------------- |
| Choose, confirm, return | Arrows, Enter, Esc or click                          |
| Start countdown         | W, ↑, Space, Enter or left click                     |
| Accelerate              | W, ↑, hold left or enable auto-acceleration          |
| Steer                   | A and D, ← and →, or hold left and move horizontally |
| Brake                   | S or ↓                                               |
| Drift or roll           | Space or hold right                                  |
| Boost                   | Shift or middle click                                |
| Recover / camera        | R / C                                                |
| Look back               | Hold Q                                               |
| Pause / resume          | Esc, P or on-screen buttons                          |
| Sound / full screen     | M / F                                                |

C cycles Chase, Wide and Soap Cam. The preferred view persists across races. The pause screen supports restart, controls, settings and leaving the current race. Losing focus pauses play and clears held inputs. Reduced motion and audio settings apply during play.

### Unlocks

| Bar                   | Requirement                                        |
| --------------------- | -------------------------------------------------- |
| Bubblegum, Fresh Mint | Available at first launch                          |
| Lemon Drop            | Finish a run                                       |
| Blue Lagoon           | Collect 15 bubbles across finished runs            |
| Wild Berry            | Release 10 charged drifts across finished runs     |
| Peach Fizz            | Win a race                                         |
| Polar Pop             | Set records on three different time trial circuits |
| Midnight              | Win both cups                                      |

## Track lab

The original point-to-point prototype remains available on the hosted build via `?lab=1`. There, a consumable soap cruises automatically, left and right braking steer, and the boost uses a collected charge. Missing a checkpoint blocks progress. Failure volumes, stalls and soap wear can return the player to the latest safe respawn point. See [mobile controls](../technical/MOBILE.md) for that build.

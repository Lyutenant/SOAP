# ADR 008 · Circuits that climb, bank and leap

## Status

Accepted by the owner on 2026-12-29. [Plan 017](../plans/completed/017-bathroom-release.md) lists the steps.

It amends [ADR 006](ADR-006-desktop-release.md), which keeps the game to six circuits with unchanged data.

## Context

[Plan 016](../plans/completed/016-coaster-prototype.md) built a 4 km coaster track in a realistic bathroom, on a test page of its own. The owner drove it, had it changed until it felt "much better", and asked for the map to be made ready for the actual game.

The game can't load that track today. Its roads can't lean, its format stops at 56 points and a height of 45, and a test forbids crossings.

## Decision

1. **The map joins as a seventh circuit.** It appears in Quick Race and Time Trial. The six circuits and both Grand Prix cups stay as they are.
2. **The six circuits keep their road code.** `Loop` stays for them, and the prototype's `Path` moves into `packages/physics` beside it. `Soap` drives on either one.
3. **The extra forces move into `packages/physics`** as one module, `ride.ts`: the pull down slopes and banks, water, leaps and longer slides. They only act on circuits that ask for them. This ends plan 016's exception to the rule that physics lives there.
4. **The circuit format gets one optional part, `ride`,** described below. A circuit without it follows exactly today's rules.
5. **Rivals keep one driver.** It learns to scale its speed and its view ahead with the circuit. They get no physics of their own.
6. **Saves and ghosts keep their format and their keys.** Only one limit in the ghost check changes: how far a bar may travel between two samples, from 7 m to 10 m.
7. **The bathroom brings its own renderer.** `Session` picks it by room. The other rooms keep theirs.

### The format

```json
{
  "room": "bathroom",
  "points": [
    [119, 67, 80, 0],
    [119.1, 87, 80.1, -10]
  ],
  "ride": {
    "speed": 50,
    "grip": 2.8,
    "jets": [[121, 125]],
    "leaps": [[11, 13]]
  }
}
```

- `speed` and `grip` scale every soap. The six circuits run at 30 and 1.
- `jets` and `leaps` run from one control point to another. A ride has at least one leap.
- Points get a fourth number, the bank in degrees.

| Limit                 | Without `ride`       | With `ride`                 | This track   |
| --------------------- | -------------------- | --------------------------- | ------------ |
| Points                | 6 to 56              | 6 to 256                    | 204          |
| Height                | -20 to 45            | -20 to 100                  | 2.6 to 82.4  |
| Between points        | 15 to 180 m, flat    | 10 to 30 m, along the slope | 14.9 to 24.9 |
| Steepest between them | 38%                  | 150%                        | 127%         |
| Bank                  | none                 | up to 70°                   | 66°          |
| Length of a lap       | no limit             | 4,096 m                     | 4,069 m      |
| Crossings             | forbidden, by a test | allowed with 3D clearance   | 53           |

The lap limit comes from the film. It's one texture with two rows a metre, and many graphics cards stop at 8,192 rows.

## Evidence

Simulated on the prototype's code, 2026-12-29:

| Question                         | Result                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Can today's rivals drive it?     | They finish, but too slowly. Their target speed stops at 151 km/h, on a track where the bar cruises at 204.                                  |
| And with speed and view scaled?  | Yes. They come in close to a scripted player, with about 4 rail hits each in a race of 2:40.                                                 |
| Do six soaps fit on the grid?    | Yes. The 20 m before the line are level to within 1°.                                                                                        |
| Do the eight soaps still differ? | Yes. The fastest averages 2:31 and the slowest 2:39.                                                                                         |
| Do boosts work at this speed?    | Yes, as they are. One every 15 s saves 2 s and adds no rail hits. The top speed goes from 278 to 296 km/h.                                   |
| Do ghosts work?                  | Not yet. 72 of 1,528 samples are more than 7 m apart, so the game would reject the recording. The size is fine: 25 kB of the 300 kB allowed. |
| Do leaps fit in a ghost?         | Nothing needs storing. Where the bar is tells whether it's over a gap.                                                                       |
| Is the simulation fast enough?   | Yes. Six soaps and their drivers take 0.02 ms a step, of the 16.7 available.                                                                 |
| How much does the file grow?     | By about 80 kB, on 2.1 MB.                                                                                                                   |

Drawing six soaps in the bathroom hasn't been measured. With one, a frame takes 2.9 ms on the development Mac.

## Alternatives

- **Replace Bubble Bay.** It fits the wish to renew all the maps, and the menu keeps six cards. But Bubble Bay is the first race a newcomer sees. A race here takes almost three times as long, and a simulated beginner hits the rails 14 times a minute. The other races in that cup take about 1:30, and Bubble Bay's times would go. Replacing it later is a small change, once more rooms have the new look.
- **Move all circuits to `Path`.** One kind of road instead of two. But `Path` measures along the slope, so laps get longer. Every saved time and ghost would stop counting, for no gain in play.
- **Keep it as a separate mode.** No format change, but it would need its own menus, records, ghosts and rivals.
- **A second format file.** The strict rules for the six circuits stay simpler, but the menus, records and medals would have to read two kinds of circuit.

## Consequences

- There are two kinds of road and two renderers until the other rooms are renewed or dropped.
- The new room looks real and the other six look like toys. The menus, the garage and the podium keep the toy look too.
- `packages/physics` grows by under 400 lines. Most of them already exist and have tests.
- New coaster tracks need only data, but a new realistic room needs its own code.
- An older copy of the game can still use the save. But it only writes the circuits it knows, so saving there drops the times of the seventh.

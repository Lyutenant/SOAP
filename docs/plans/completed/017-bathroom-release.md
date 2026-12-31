# 017 · Bring the bathroom into the game

## Status

Done, except step 4, which another plan took over. The owner approved this plan and [ADR 008](../../decisions/ADR-008-coaster-circuits.md) on 2026-12-29. Steps 1 to 3 are built. The owner played The Plunge after step 3, loves it and wants every map to be made to its standard. [Plan 018](../active/018-real-rooms.md), approved the same day, takes over step 4, the release.

## Goal

The bathroom from [plan 016](016-coaster-prototype.md) is a circuit in the released game. You can race five rivals on it, chase your ghost and win medals, online and in the offline file.

Four steps. Each ends with something to play, and the owner says whether to go on. **Don't merge to `main` before step 4 is done**, because merging publishes the website.

## What the owner decided

| Question                   | Answer                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Where does it go?          | A seventh circuit in Quick Race and Time Trial. The six circuits and both cups don't change.                   |
| What's on the road?        | Boost bubbles only, because soap bubbles belong in a real bathroom. No arrows, ramps, spills or ducks for now. |
| What about the other maps? | They keep the toy look until their turn comes. So do the menus, the garage and the podium.                     |
| What's it called?          | "The Plunge", after the 75 m drop near the start. It's easy to change until the release.                       |

## What stays as it is

The owner asked for each of these or approved them while driving the prototype:

- **The track:** flat corners, three spirals, 22 m wide, two laps.
- **The handling:** steering matters, corners make the bar slide, and the jets launch hard.
- **The camera** in the Chase view.
- **What makes it feel fast:** joints in the road, hoops, striped rails and streaks in the air.
- **The room:** a realistic bathroom at real scale.

The first check in step 1 guards the first two: the same inputs must give the same run as the prototype, to the last digit.

## 1. Time Trial in the game

- Move `path.ts` into `packages/physics`. Turn the forces in `run.ts` into `ride.ts` there, and let `Race` do the laps, times and ranking as it does for the other circuits. `Soap` and `Loop` keep their code, apart from one shared type for what a road offers.
- Give the leaps a state of their own. The prototype borrows the bar's countdown for ramps, which in the game would draw the bar 3 m too high.
- Add `ride` and its limits to the circuit format, and the track as the seventh entry in `circuits.json`.
- Move the room into `apps/game/src/art/`. `Session` picks the view by room. The starting lights, the finish and reduced motion must work there as they do in the other rooms.
- Keep the finished room when the player restarts. The game throws the scene away each time, and building this one takes 0.9 s on the development Mac.
- Raise the limit in the ghost check from 7 m to 10 m a sample. Without that, the first ghost would silently disappear.
- Give the track picker room for a seventh card. It's three across and two down today.

**Check:**

- 20 scripted runs give the prototype's exact times. Holding W still takes 257.8 s.
- All six circuits give exactly the same runs as before, and an old save loads with every record, placing and ghost.
- The format rejects a circuit with a gap in the points, a jet that overlaps a leap, too steep a bank or too long a lap.
- Start, pause, restart and finish work, also in the offline file.

**Owner plays** Time Trial twice, the second time against the ghost.

### Done so far

- The Plunge is the seventh card in Time Trial. Quick Race followed in step 2.
- 23 scripted races in the game match the prototype step for step. From the starting grid, holding W takes 258.0 s. The 257.8 s above was measured from the line, 16 m further on.
- 126 races on the six circuits are the same as before, to the last digit.
- A restart takes 29 ms. The room stays until the player leaves or picks another circuit.
- The eight soaps have natural colors in this room already, because the player can choose any of them.
- The first ghost moved up to 7.8 m between samples, so the old limit of 7 m would have dropped it.
- `deliverable/Playtest bathroom step 1.html` is the build to play. It saves under a key of its own, so it can't touch real records. `Soap Racer.html` stays at v0.1.0 until step 4, so `pnpm standalone:check` fails until then.
- The prototype page stays as a reference until step 4.

The other views and the sounds of the jets and leaps followed in step 3.

## 2. Rivals

Today's rivals can already get round. They're too slow, because their target speed is a fixed number. Two changes to a scratch copy fixed that: the speed scales with the circuit, and they look 140 m ahead instead of 60. Six races on each level, against a scripted player who takes 2:39 to 2:41:

|                               | Chill | Sport | Turbo |
| ----------------------------- | ----- | ----- | ----- |
| **Today's rivals**            |       |       |       |
| Average finish                | 3:43  | 3:18  | 3:07  |
| Player's average place        | 1.0   | 1.0   | 1.0   |
| **Scaled**                    |       |       |       |
| Average finish                | 2:45  | 2:41  | 2:41  |
| Player's average place        | 1.7   | 2.8   | 3.7   |
| Rail hits per rival per race  | 4.4   | 3.8   | 3.9   |
| Place of a player who holds W | 6     | 6     | 6     |

- Put the scaling into `rivals.ts` and tune it. On Turbo all five finish within 3 s of each other on average, which may be too tight.
- Draw six soaps, each with its foam and shadow. The eight soaps get natural colors in this room, as the pink one already has.
- Check how much film six soaps leave. In the simulation the road under the player is 31% to 38% coated on lap 2. On the six circuits it's 32% on lap 2 and 47% on lap 3.
- Make Chill suit a newcomer. In the simulation its rivals finish 78 s ahead of a player who only holds W, so they hardly wait.
- Add the boost bubbles, on the flat stretches.

**Check:** the same targets as in [plan 015](015-soap-handling-release.md). At most 4 rail hits per rival per race, holding W never wins, each level is harder than the one before, and scripted casual players spend at least 40% of a race within 15 m of a rival. Races on the six circuits don't change. Six soaps hold 60 frames a second at 1440 × 900 on the last lap.

**Owner plays** Quick Race on each level.

### Done so far

- Rivals scale their speed with the circuit and their sight with its square, which is 167 m here. They throw the bar less often, because it cuts in harder with this much grip.
- The Plunge has levels of its own in `rivals.ts`. Rivals that are ahead ease off more here, down to a pace whose leader still beats holding W by 25 s or more.
- Eight new races for each level and player, with the bubbles in place:

|                                 | Chill | Sport | Turbo |
| ------------------------------- | ----- | ----- | ----- |
| **Average place**               |       |       |       |
| Newcomer, about 3:20            | 2.4   | 4.9   | 6.0   |
| Casual, about 2:52              | 1.5   | 4.0   | 5.8   |
| Expert, 2:34                    | 1.0   | 2.0   | 3.3   |
| Only holds W, 4:05 to 4:33      | 6     | 6     | 6     |
| **Time within 15 m of a rival** |       |       |       |
| Newcomer                        | 95%   | 65%   | 4%    |
| Casual                          | 88%   | 92%   | 62%   |
| Expert                          | 39%   | 72%   | 76%   |

- Rivals hit the rails 2.4 times a race at most, on average. Against an expert on Turbo they finish 8 s apart.
- The road under the player is 30% to 49% coated on lap 2.
- Twelve bubbles a lap lie on the flat stretches, inside and outside the bends. They are in Time Trial too, as on the other circuits.
- Six soaps take 6.0 ms a frame on the last lap on the development Mac, against 5.8 ms for one. 95% of frames take less than 8.1 ms, and 60 frames a second allows 16.7 ms. This was measured by waiting for the graphics card after each frame, not on a screen.
- The 126 races on the six circuits and the 23 scripted trials are still the same to the last digit.
- `deliverable/Playtest bathroom step 2.html` is the build to play. It uses the same saves as the one from step 1.

If six soaps can't hold 60 frames a second, first draw distant ones more simply. If that isn't enough, stop and ask before cutting anything from the room.

## 3. Everything else a circuit has

- **Views:** Wide, Soap cam, look back and the finish camera. All must follow the banks and stay out of the hoops.
- **Sound:** the game's sliding, boost and rail sounds work once the track is in. Add rushing water for the jets, and wind and a landing for the leaps. The music is Bubble Bay's.
- **The small map:** from above, the track is a knot with 53 crossings. Draw the stretch ahead brighter than the rest.
- **Medals:** first guess 2:35, 2:50 and 3:20, from the scripted runs. Holding W without boosts takes at least 4:03 with any soap, so it shouldn't earn one. Then adjust them to the owner's own runs.
- **Words and pictures:** the card for the menus, the loading screen, the hints and the call-outs.

**Check:** browser tests for each view, and a full race with sound on. **Owner plays** a race and a trial in each view.

### Done so far

- **Views:** Wide sits 2.5 m further back than Chase and 1 m higher, which is as high as fits under the hoops. Soap cam rides on the bar and leans fully with the road. Looking back works in every view. The finish camera swings round to the bar's face, except with reduced motion. Chase is the same as before to the last digit over a whole lap.
- In Soap cam, foam, streaks and bubbles fade right in front of the lens. A popped bubble now stays away for 150 m instead of 24 m, or looking back would show it whole again.
- **Sound:** water on the jets, wind in the leaps, and a slap on landing in place of the toy rooms' springy tones. With the music on, a leap measures 3 dB louder than the road before it, the landing 6 dB and a jet 3 dB. Nobody has judged them by ear yet.
- **The small map:** the next 420 m are white, and the rest is a thinner blue. The mark for the finish line was in the middle of the room, because the other circuits all start there. It's on the line now.
- **Medals:** still 2:35, 2:50 and 3:20. In 24 scripted trials each, a newcomer gets none, a casual player bronze, a decent one silver and an expert gold. Holding W takes at least 3:57 with any soap, even while tapping Shift and nudging the steering.
- **Words and pictures:** the card and loading picture show a bubble. A tip on the first jets says that the water is fastest in the middle. Results no longer count rolls here, because this track has none.
- Full races in Chase, Wide and Soap cam and a full trial in Soap cam ran in the browser without errors. Chase was in the offline file. Browser tests switch through the views and look back.
- `deliverable/Playtest bathroom step 3.html` is the build to play, with the same saves as the earlier two.

**Still to do:** adjust the medal times to the owner's own runs.

## 4. Release

- **Show it** to someone who hasn't seen it, which plan 016 still owes. Ask "Did you always know where to go?" and "How do you feel?"
- **Try a slower computer,** and Firefox and Safari. The automatic resolution setting already covers this room, because it belongs to the whole game. Shadows need WebGL 2, so check that the room still looks right without them.
- Delete `coaster.html`, `apps/game/src/coaster/` and the playtest files.
- Update `PRODUCT.md`, `ARCHITECTURE.md`, `PHYSICS.md`, `TRACK_FORMAT.md`, `PERFORMANCE.md`, `TESTING.md`, `CORE_GAMEPLAY.md`, `TRACKS_AND_ENVIRONMENTS.md`, `OVERVIEW.md` and `README.md`. Move plan 016 to `completed/`.
- Set the version to 0.2.0 and regenerate `deliverable/Soap Racer.html`.

**Check:** formatting, lint, types, unit tests, track validation, build, offline check and browser tests. **Owner approves** the release.

## Risks

| Risk                                               | What the plan does                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| It makes people feel sick                          | Step 4 shows it to someone new before the release. Reduced motion keeps the camera level.              |
| Too slow on ordinary computers                     | Fast enough with six soaps on the development Mac. Step 4 measures it on a slower computer.            |
| The move changes how it drives                     | Step 1 compares every run with the prototype, digit by digit.                                          |
| The move breaks the six circuits                   | Step 1 compares their runs too. Their road code and their rules in the format stay.                    |
| Six soaps jam in the spirals or over a gap         | The simulated races had contact between soaps, and none got stuck. The owner's races in step 2 decide. |
| Too hard for newcomers                             | It's the last card and not in a cup. Step 2 makes Chill suit a newcomer.                               |
| A real room next to six toy rooms looks like a mix | Accepted for now. The next map decides whether the others follow.                                      |

## Not included

New looks for the other six rooms, the menus, the garage or the podium. Changes to the cups. Arrows, ramps, spills and ducks on this track, rolls over the leaps and upside-down sections.

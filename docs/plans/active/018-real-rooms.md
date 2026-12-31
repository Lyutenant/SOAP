# 018 · Real rooms only

## Status

The owner approved it on 2026-12-29, together with [ADR 009](../../decisions/ADR-009-real-rooms.md). Steps 1 to 5 are done. Step 6 is built and waits for the owner to approve the release.

## Goal

The Plunge sets the standard. Every map in the game is a long, tangled track through a realistic room at real scale. The six toy maps go. What was good about them comes along: things to hit, dodge, jump and use. And there's a new way to pass: the mark that a soap leaves pulls the next one along.

Six steps. Each ends with something to play, and the owner says whether to go on. **Don't merge to `main` before step 6**, because merging publishes the website.

## What the owner said

On 2026-12-29, after playing The Plunge:

- "I love it. I think that is what a proper map design should be for this game."
- Some of the mechanisms, items and traps of the other six maps are missing.
- The other six maps are no longer needed. More maps should come, by the standard of The Plunge.
- Like the passing mode in F1, within a second of the car in front: every soap leaves a mark that lasts one second, and a soap on a mark accelerates harder.

## What this plan suggests

The owner approved these with the plan.

| Question                             | Suggestion                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Does the lasting rainbow film stay?  | No. The one-second mark replaces it. If both stayed, nobody could tell which rainbow helps.                        |
| Does your own mark help you?         | No, only the marks of others. So there's no passing mode in Time Trial, and a ghost leaves no mark.                |
| Which rooms come next?               | The kitchen, then the office. "Driving a soap across the kitchen" is where the game's idea comes from.             |
| When do the six maps go?             | In step 3, before the new rooms, so that nothing new has to work with the old code.                                |
| When is the next release?            | With three maps, as v0.2.0. They make one cup, so Grand Prix returns with it. The website keeps v0.1.0 until then. |
| What about the menu, garage, podium? | They still look like toys. They move into the real bathroom in step 6.                                             |

## What stays as it is

The track, the room, the Chase camera and the handling of The Plunge. Only what this plan names may change, and each step compares the rest with today's runs.

## 1. The passing mark

- Each soap leaves a rainbow mark that fades out within one second. At 200 km/h that's 55 m long. Jets rinse it off, and there's none in a leap.
- A soap on another's mark gets an extra push while it accelerates. The first guess is 8 m/s².
- The lasting film goes, with its extra speed and its loss of grip.
- Rivals look for marks too, so they hunt the player and each other.
- The player sees, hears and reads when it works: the mark lights up under the bar, a rising hum, and a sign beside the speed.

**Tried in simulated races** on a scratch copy, with a push of 8 m/s². Rivals didn't look for marks yet:

|                                        | Film stays | Mark only |
| -------------------------------------- | ---------- | --------- |
| **Alone**                              |            |           |
| Casual player                          | 2:54.1     | 2:50.8    |
| Expert                                 | 2:33.4     | 2:33.5    |
| Only holds W                           | 4:18.0     | 4:23.7    |
| **Casual player on Sport**             |            |           |
| Average place                          | 4.0        | 4.0       |
| Time within 15 m of a rival            | 94%        | 99%       |
| **Expert on Turbo**                    |            |           |
| Average place                          | 2.0        | 4.5       |
| Overtakes in the whole field, per race | 57         | 171       |
| Time within 15 m of a rival            | 82%        | 99%       |
| **Casual player on Turbo**             |            |           |
| Time within 15 m of a rival            | 38%        | 22%       |

With the film still there, the push alone saves a casual player 1 to 5 s a race. Soaps are on someone's mark for about 45% of a race on Chill and Sport. The last row misses the target of 40%, so Turbo needs tuning again.

**Check:** holding W never wins. Each level is harder than the one before. A casual player spends at least 40% of a race within 15 m of a rival, on every level. Following pays, but the leader can still win. At most 4 rail hits per rival per race. **Owner plays** Quick Race on each level.

**Built.** The first lap drives exactly as before, to the last digit. The push stayed at 8 m/s². The rivals keep more room between them than before, because in a tight pack everyone shared one mark and swapped places at random. Whoever leads 600 m before the flag still wins at least half the races, on every level. These are averages over eight races each:

|                                      | Chill | Sport | Turbo |
| ------------------------------------ | ----- | ----- | ----- |
| Place of a casual player             | 1.3   | 3.9   | 5.3   |
| Place of an expert who follows marks | 1.1   | 3.3   | 4.1   |
| Casual, time within 15 m of a rival  | 72%   | 91%   | 68%   |
| Casual, time on a mark               | 36%   | 55%   | 42%   |
| Rail hits per rival                  | 1.3   | 1.2   | 1.4   |

A casual player who aims for marks saves 2 s on Chill and 7 s on Sport and Turbo. Holding W comes last with every soap. These players don't use boosts, so people should do better.

## 2. Things on the road

All five come back as things you'd find in a bathroom. No arrows, red rings or purple ramps.

| In the toy maps           | On The Plunge                                                         |
| ------------------------- | --------------------------------------------------------------------- |
| Blue arrows that speed up | A tap that pours over the road. Its stream carries you on.            |
| Berry-colored spill       | A smear of toothpaste. It's sticky and slows you down.                |
| Obstacle on a red ring    | A rubber duck, a nail brush or a cork, standing on the road.          |
| Moving obstacle           | The bath plug, swinging across the road on its chain.                 |
| Ramp with a roll          | The two leaps. Hold Space at the edge to roll, and land with a boost. |

- A ramp at this speed throws the bar 52 m. The Plunge has no straight, level stretch of even 60 m, so real ramps wait for the new maps, which are drawn around them.
- Five gentle stretches of 40 to 75 m suit obstacles. The road is 22 m wide, so there's always a way round.
- The toy maps' rules were made for slower bars. A spill there slows a bar to 50 km/h, which at 200 would feel like a wall. All effects are set again.
- Rivals dodge, use and sometimes hit the same things.

**Check:** every obstacle can be seen at least 1.5 s ahead. Nothing blocks the whole road, not even for a moment. Rivals pass the checks of step 1. **Owner plays** a race and a trial.

**Built.** Thirteen things stand on each lap: four taps, four smears, two ducks, a brush, a cork and the plug. The twelve bubbles are where they were. A bar that touches nothing and doesn't roll drives exactly as in step 1. These are averages over 16 races each:

|                                      | Chill | Sport | Turbo |
| ------------------------------------ | ----- | ----- | ----- |
| Place of a casual player             | 1.4   | 3.8   | 4.9   |
| Place of an expert who follows marks | 1.1   | 3.0   | 4.1   |
| Casual, time within 15 m of a rival  | 71%   | 85%   | 70%   |
| Casual, time on a mark               | 30%   | 50%   | 38%   |

A casual player who aims for marks saves 2 s on Chill, 5 s on Sport and 6 s on Turbo. In Time Trial the scripted expert needs 2:35 and the casual player 2:46, so the medal times stay.

## 3. The six maps go

- Remove the six circuits, their rooms, their road code and their pictures. That's about 2,800 lines and 0.5 MB of the offline file.
- Turn the bathroom's code into a kit for any real room: road, hoops, water, light, cameras, foam, marks. The room itself becomes a plan with its furniture.
- Until there are three maps, Grand Prix is hidden.
- Saves keep every unlocked soap, even if its goal is gone. Records of removed maps are dropped.
- Midnight's goal becomes "Win the cup". Polar Pop needs three trial records, which still works with three maps.

**Check:** The Plunge looks and drives the same as after step 2. A save from v0.1.0 loads with all its soaps. **Owner plays** it once more.

**Built.** The game has one map, one kind of road and one renderer. 116 simulated races and trials, 1.4 million steps in all, are the same as after step 2 to the last digit, and so are all shapes in the room.

- `art/kit/` draws what every room has. `art/bathroom/plan.ts` says what the bathroom has. [Tracks and environments](../../game-design/TRACKS_AND_ENVIRONMENTS.md) lists what a new room needs.
- Whoever won both old cups keeps Midnight. Trials on the old circuits still count towards Polar Pop. An unfinished old cup is gone.
- Until the other maps arrive, a new player can't reach Midnight or Polar Pop.
- Saves have a new name, `soap-racer:arcade:v3`. The old ones are read but never changed, so an old version that is still open can't damage a new save.
- A roll off a ramp would have paid its boost on every step of a ride. That's fixed.
- The tunes and models of the old kitchen and office are in Git at v0.1.0.
- The prototype has its own copies of the film and the old road, so it still runs until step 6 removes it.

## 4. The kitchen

| Part          | Idea                                                                                   |
| ------------- | -------------------------------------------------------------------------------------- |
| The way up    | Steam from the kettle blows the bar up a chute, and the extractor hood pulls it higher |
| The big drop  | From the top of the fridge into the sink                                               |
| Flat racing   | Along the worktop, round the hob, through the dish rack                                |
| Ramps         | A chopping board, tipped up on a tea towel                                             |
| Traps         | Honey on the road, rolling oranges, a ladle that swings from its hook                  |
| Speeds you up | The tap, and melted butter                                                             |

The owner's standard for The Plunge applies: about 4 km, tangled up with itself, filling the room, with flat corners and spirals between the steep parts. First a gray track to drive, then the room.

What the kit and the tests lacked for this:

- **Ramps:** nothing draws one, lifts the bar off it or shows the roll. A bar in the air still leaves a mark and follows others, and a roll that ends over a leap pays out too early.
- **Looks:** everything that carries a bar is drawn as water. The shaders have the bathroom's garden, steam and tiled undersides built in, and room for one more kind of road.
- **Tests:** those of The Plunge's road, cameras and things have to run for every circuit. Nothing stops a circuit from having a leap across the grid, an obstacle in a leap or its leaps out of order.

**Check:** the checks of steps 1 and 2, clear space round the whole road, medal times from scripted runs, 60 frames a second with six soaps. **Owner plays** the gray track, then the finished one.

**Built.** The circuit is called Boiling Point. Its lap is 4,060 m long, a little over half of it flat, and it crosses itself 44 times.

- From the line it follows two worktops, goes round the hob and leaps to the floor. Three flat circles round the breakfast table lead up to the first jet of steam. High over the wall units comes the second leap, then a banked spiral in mid-air and the second jet, up past the extractor hood. The third leap lands on top of the tall units, and from the fridge the road dives through the sink and under the dish rack.
- Each lap has a ramp, three oranges, two ladles, three spills of honey, two taps, two pours of butter and twelve bubbles. There's nothing that just stands on the road.
- Medal times are 2:32, 2:46 and 3:12. In Time Trial the scripted expert needs 2:32, the casual player 2:41 and the newcomer 3:01. Holding W takes about four minutes.
- The kit now draws ramps, steam, melted butter and wooden blocks. The new rules for leaps are in the [format notes](../../technical/TRACK_FORMAT.md). The tests of the road, the cameras and the things run for both circuits.
- The Plunge drives and looks as before: 116 simulated races and trials are the same to the last digit.

These are averages over 16 races each:

|                                     | Chill | Sport | Turbo |
| ----------------------------------- | ----- | ----- | ----- |
| Place of a casual player            | 1.0   | 3.6   | 4.1   |
| Place of an expert                  |       |       | 3.6   |
| Casual, time within 15 m of a rival | 80%   | 92%   | 76%   |
| Rivals, time on a mark              | 36%   | 52%   | 42%   |
| Rail hits per rival                 | 0.4   | 0.6   | 0.6   |

A casual player who aims for marks saves 4 s on Sport.

## 5. The office

| Part          | Idea                                                                             |
| ------------- | -------------------------------------------------------------------------------- |
| The way up    | The rollers of the printer, and the wind of a desk fan                           |
| The big drop  | From the top of the bookcase, down past the desk lamp                            |
| Flat racing   | Across the desk, between the keyboard and the mugs                               |
| Ramps         | A ruler on a stack of notes                                                      |
| Traps         | Spilled coffee, sticky tape, a Newton's cradle whose balls swing across the road |
| Speeds you up | The printer's rollers                                                            |

**Check** and **Owner plays** as in step 4.

**Built.** The circuit is called Paper Jam. Its lap is 4,030 m long, a little over half of it flat, and it crosses itself 48 times.

- From the line it follows the desks under the windows and leaps to the floor. Flat circles round the copier lead to the paper rollers, which carry a bar up. A second leap and a loop round the room lead to the top of the bookcase. From there it drops past the desk lamp in the corner, leaps to the floor again and runs under the desks by the windows. Then the pedestal fan blows it up, and it winds down between the models, back to the line.
- Each lap has a ramp, three Newton's cradles, two spills of coffee, two strips of tape, four sets of rollers and twelve bubbles. There's nothing that just stands on the road.
- A cradle stands astride the road. The balls at its ends swing out by turns, and the side where nothing swings stays free. So does the gap behind the ball that's out. The balls only hang square to a level road, so cradles stand on level straights.
- Medal times are 2:32, 2:46 and 3:12. In Time Trial the scripted expert needs 2:29, the casual player 2:37 and the newcomer 2:57. Holding W takes about four minutes.
- With a third circuit, Grand Prix is back in the menu. Step 6 only has to finish it.
- The Plunge and Boiling Point drive and look as before: 116 simulated races and trials on each are the same to the last digit, and so are 50 pictures of each room.

These are averages over 16 races each:

|                                      | Chill | Sport | Turbo |
| ------------------------------------ | ----- | ----- | ----- |
| Place of a casual player             | 2.2   | 3.9   | 5.1   |
| Place of an expert                   |       |       | 3.9   |
| Casual, time within 15 m of a rival  | 88%   | 89%   | 75%   |
| Rivals, time on a mark               | 40%   | 53%   | 43%   |
| Hits per rival, on rails and cradles | 2.1   | 2.5   | 2.7   |

The rivals hit more than in the kitchen, and more than a third of it is at the cradles. A casual player who aims for marks saves 5 s on Sport.

## 6. Release v0.2.0

- One cup of three rounds. The menu, the garage and the podium in the real bathroom.
- Everything in step 4 of [plan 017](../completed/017-bathroom-release.md): show it to someone new, try a slower computer, Firefox and Safari, delete the prototype and the playtest files, update the documents and regenerate `deliverable/Soap Racer.html`.

**Check:** formatting, lint, types, unit tests, track validation, build, offline check and browser tests. **Owner approves** the release.

**Built.** The menu and the garage show a soap on the tray across the bath of The Plunge, early in the morning. The podium stands beside the washbasin: folded cloths with a soap dish on each, in brass, steel and copper.

- The Soap Cup runs through the three rooms. A scripted player drove it in the real game, left after two rounds, came back and won it.
- The soaps have natural colors everywhere. On the menu, in the garage and on the podium they wear realistic sunglasses. The drawn grin, the cheeks and the stripes went with the toy bathroom.
- **Slower computers:** without a graphics card, the menu took 25 seconds to appear and a race 46 more. Now it's 11 and 20, because such a computer gets the soft light from fewer directions. With a graphics card nothing changes.
- **Older browsers:** without WebGL 2 the rooms didn't appear at all, and loading never ended. Now they do, without shadows and in flatter light. A browser test covers it.
- The prototype and the playtest files are gone.
- The three circuits drive and look as before: 116 simulated races and trials on each are the same to the last digit, and so are 16 pictures of each room.

**Not done:** nobody new has seen it yet, and it hasn't run in Firefox or Safari.

More rooms follow in plans of their own, one at a time.

## Risks

| Risk                                            | What the plan does                                                                                         |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Losing the film changes a track the owner loves | Step 1 is only that, and the owner plays it before anything else changes.                                  |
| Marks turn a race into one long queue           | Step 1 checks that the leader can still win, and tunes the push.                                           |
| Obstacles at 200 km/h feel unfair               | They must be visible 1.5 s ahead, and there's always a way round.                                          |
| New rooms take long                             | The bathroom's furniture alone is 1,900 lines. Each room is a step of its own, and starts as a gray track. |
| Three maps feel like less than seven            | A race on The Plunge takes about twice as long as on most toy maps, and there's more to learn in a lap.    |
| The offline file grows                          | The bathroom added 0.2 MB. Step 3 frees more than that.                                                    |

## Not included

Marks that slow others down, items to throw, upside-down sections, multiplayer, and any room after the office.

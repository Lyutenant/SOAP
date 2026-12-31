# 016 · Coaster prototype

## Status

Done. The owner approved step 1 on 2026-12-28. Steps 1 to 7 are built. After step 3 the owner asked for a much longer, tangled track and more speed. After step 4 the owner found the steering useless and asked for flat corners, which is step 5. Then the owner asked for sliding in the corners, which is step 6, and said it "feels much better". Step 7 turns the plain room into a realistic bathroom. It's built and packed. On 2026-12-29 the owner asked for a plan to bring it into the game, which is [plan 017](017-bathroom-release.md). [Plan 018](../active/018-real-rooms.md) took over the showing and removed this page. The paths and commands below describe it as it was.

## Question

Is sliding a bar of soap round a roller coaster fun, and can players see where they're going without feeling sick?

If a plain gray track isn't fun, a decorated bathroom won't save it. So this plan built the gray track first, and the bathroom in step 7.

## What it is

A solo two-lap run on its own page, `apps/game/coaster.html`. As with [plan 014](../active/014-soap-handling-prototype.md), the dev server serves it, and the site build and the offline game don't include it.

The track is one 4,070 m loop, tangled up like a cable that was left in a bag. It fills a bathroom of 282 × 292 m and 104 m high, from 6 m to 86 m above the floor. To the bar, which is 6 cm long, that's a real room of 6.7 × 7 m with a 2.5 m ceiling. A bit over half of it is flat racing road and the rest is coaster. Along a lap:

1. a banked turn under the ceiling, then **the plunge**: 75 m down through the eye of the big spiral, with a leap where the road is missing;
2. **a flat circuit on the floor**: a hairpin, esses and a long teardrop;
3. **the big spiral**, a flat ramp that climbs 46 m in just over three circles;
4. a banked turn and a leap over the spiral's eye;
5. **the second spiral**, flat, almost two circles down, then a water jet up the wall;
6. banked bends, then **the third spiral**, flat, more than a circle down, and the longest jet;
7. a banked loop, a third jet, **a flat hairpin under the ceiling** and a last banked turn to the line.

No rivals, pickups, ducks, boosts, medals, records or ghosts.

## Boundaries

- All code lives in `apps/game/src/coaster/` and `coaster.html`. Delete both to remove it.
- `packages/`, the race code, the six circuits, saves and `deliverable/Soap Racer.html` don't change.
- It uses the released `Soap` with a higher speed and more grip, through the settings that `Soap` already takes. `run.ts` adds banks, water, air and longer slides from outside. This is a temporary exception to the rule that physics stays in `packages/physics`.
- It also reuses the film, the soap model and the mesh builder as they are. Since step 7 it has its own materials.
- No new dependencies.
- It gets its own branch, so it can't hold up v0.1.0. It needs the new handling, so it starts from `claude/soap-handling`, or from `main` once v0.1.0 is merged.

## How it works

### The path

Today `Loop` stores a flat path plus a height. It measures distance along the ground, so a steep road is longer than it thinks. It can't lean either.

The prototype's path stores a position and three directions for every half metre: forward, right and up from the road. Distance follows the surface. Each control point has a bank angle.

The bar still lives in road coordinates: distance along the road and offset across it. Roads that cross in the air therefore can't touch each other, and film works unchanged.

Upside-down sections aren't included. The stored directions allow them later, but banking is measured from level, which breaks down on a vertical road.

### The handling

The bar cruises at 204 km/h instead of 122 and grips 2.8 times as hard, so that it can hold the bends at that speed. On a flat, level road it must behave exactly as the game's bar does with the same settings, until it slides. Five more things change:

1. **Gravity follows the surface.** It pulls along a slope and down a bank. On the way down it pulls about twice as hard as in the game.
2. **Banking reduces the bend.** The bar only has to hold the part of a bend that lies in the road's surface. This comes from the geometry, with nothing to tune.
3. **Jets push the bar up.** The bar is pulled quickly towards the water's speed, whichever way it points. In the middle that's 90 m/s at the bottom, easing to 72 at the top. The edges are up to 25 m/s slower. Water rinses the road, so no film builds up there.
4. **Leaps have no road.** The bar has no grip, drive or film, as in today's jumps. It can turn but not change its path, and it can't miss the landing. A bar that reaches the edge too slowly gets a push to 35 m/s, or it would crawl through the air. R during a leap puts it back at the edge.
5. **Corners make it slide.** The high grip that holds a fast bend also straightens the bar and makes a slide brake nearly three times as hard as in the game. So three rules give the slide back:
   - Holding A or D into a bend swings the back out, to about 40°. Bends gentler than a 150 m radius don't count.
   - A throw with Space goes further, but stops swinging round at about 60°.
   - A sliding bar gets back up to 70% of the speed that the slide costs it, unless it's near a rail.

### The view

- The camera sits behind the bar in the road's directions and leans part of the way with the bank. With reduced motion it stays level.
- Today's haze hides about 60% of anything 100 m away and 90% at 160 m, which would hide most of the track. The prototype needs thinner haze and a longer view distance.
- The road changes along the lap, in eight parts, each with its own stone, tile or wood and its own metal. Without that, a road that crosses overhead looks like the one ahead.
- Thin metal rods hold the road up, from the floor or the ceiling, but only where they miss every other stretch. Today's posts drop straight to the floor and would go through the road below.

## Evidence

These numbers come from a scratch simulation, made before step 1 with a copy of the released physics and the first, 800 m track. They show that the idea works, not whether it's fun.

**Banking makes fast turns fit.** Tightest radius a bar can hold at 50 m/s without touching a rail, on a clean 14 m road:

| Bank | Steering only | Throwing the bar |
| ---- | ------------- | ---------------- |
| 0°   | 78 m          | 57 m             |
| 30°  | 53 m          | 40 m             |
| 45°  | 39 m          | 31 m             |
| 60°  | 26 m          | 21 m             |
| 70°  | 18 m          | 14 m             |

**Jets fix the climb.** Three solo laps by a scripted driver:

|                          | Without the jet    | With the jet       |
| ------------------------ | ------------------ | ------------------ |
| Time on the climb        | 3.0 s              | 2.0 s              |
| Speed on the climb       | 23 to 33 m/s       | 31 to 43 m/s       |
| Laps                     | 25.1, 23.4, 23.2 s | 23.9, 22.3, 22.0 s |
| Rail hits                | 0                  | 0                  |
| Laps when only holding W | 28.7, 26.3, 25.8 s | 26.9, 25.1, 24.6 s |

**The track fits.** Its centre line covers 157 × 168 m, about the size of Bubble Bay. Separate stretches of road never come closer than 33 m, and the crossings have 48 m and 50 m between them.

Two weak spots to work on:

- Riding the middle of the jet saves only 0.2 s over riding near the edge. That may be too little to reward.
- The drop tops out at about 45 m/s, even without lifting off, because it's under 60 m long. A longer or steeper one would feel more like a coaster.

## Steps

Each step ends with something to try, and the owner says whether to go on.

### 1. Ride it

Build the path, a gray road with rails in a plain room, and the camera. The bar follows the simulated speeds by itself.

This comes first because the camera is the biggest risk, and it can be judged before anyone drives.

**Check:**

- Tests show that the three directions stay at right angles, distance is even along the surface and the lap joins smoothly.
- A flat path gives the same positions and bends as `Loop`.

**Owner rides** three laps, with and without reduced motion.

**Done so far:**

- To ride it, run `pnpm dev` and open `/coaster.html`. Space pauses, R restarts and M switches reduced motion.
- The room's floor is at -4, as in the game's rooms. Heights in the layout count from 0. With the floor at 0, the inner edge of the lowest banked turn would go through it.
- The ride takes 68 s for three laps, the same as the scripted driver in the full simulation.
- The camera turns at up to 76°/s for 90% of a lap, with a peak of 128. From the shape of the road, today's six circuits come to between 59 and 80, with peaks from 107 to 181.
- The road starts 14 m before the landing and dips below the flight path. Without that, the bar seemed to fly into the front of the road. It's only drawn and doesn't change the path.
- At 1440 × 900 on the development Mac it runs at 120 frames a second, with no frame over 12 ms.

**To watch for on the ride:** the turn at the top of the jet is hidden until the bar is nearly there. If that's a problem, turn signs like the game's are the simplest fix.

### 2. Drive it

Add the four handling changes, a jet that reads as moving water, rails, film, lap times and R to recover. Level the start first: the road still leans 18° where the bar waits, so it would slide sideways before the race begins.

**Check:**

- On a flat, level road, the same inputs give the same run as the released `Soap`.
- A scripted driver finishes three laps without a rail hit, and holding W is slower.
- A bar that enters the jet at 25 m/s never drops below 20, even at the edge, sideways or without W. In the simulation the slowest was 21.
- A bar stopped anywhere on the road is back over 50 km/h within three seconds of holding W. In the simulation only a few starts just before the leap took longer, and the push at the edge should fix those.
- The same inputs always give the same run.
- It holds 60 frames a second at 1440 × 900.

**Owner drives** it.

**Done so far:**

- To drive it, run `pnpm dev` and open `/coaster.html`. The keys and mouse work as in the game. R recovers, Esc or P pauses, and M switches reduced motion. The clock starts with the first push.
- The start is level to within 2°, and a bar left alone there stays put.
- Every check above passes. The frame rate was only confirmed in step 3. The scripted driver took part in 49 runs from different lanes and with different timing. 46 had no rail hit, and they averaged 72.2 s. Holding W takes 76.5 s with 19 hits.
- The slowest bar in the jet was at 20.8 m/s. The slowest restart took 2.7 s, just after the jet ends.
- **The jet now stops where the turn at the top begins.** It used to run on into the turn, still pulling the bar towards 50 m/s, and even careful scripted drivers hit the rail there. The turn is also rounder and banks up to 60° instead of 50°.
- The camera never looks more than 21° away from the bar. Before, the bar slipped off the bottom of the screen in the dips. The camera still turns at up to 75°/s for 90% of a lap, with a peak of 136.
- The released film fills one row of cells a step, so it leaves gaps above about 110 km/h. The prototype lays its film in shorter pieces. The game has the same gaps at top speed.

### 3. Tune it and show someone

Tune the drop, the jet and the camera from what the owner says. Pack it as `deliverable/Playtest coaster.html`, which opens with a double-click. Git ignores it.

**Owner shows** it to someone who hasn't seen it, and asks "Did you always know where to go?" and "How do you feel?"

**What the owner said** after driving step 2:

- Drop: "Something is not right with the physics measurement here I feel. While it says 100km/h plus, I certainly do not feel it that way."
- Jet: launch harder.
- Camera: right as it is. It hasn't changed.

**Why it felt slow:** the reading is right. The bar moves within 0.1% of the speed shown. But the camera is 5.3 m above an empty road, so the road rushes by as it does for a car driver at 35 km/h. The speed also hardly changed: from 107 to 150 km/h down the drop, and mostly between 100 and 150 over a lap.

**Done so far:**

- **Drop:** the stronger pull takes the bar to about 195 km/h, up from 163.
- **Jet:** the bar gains about 90 km/h in its first 0.3 s in the water, up from 40. Riding the middle now saves 0.37 s a climb over riding the edge, up from 0.23. The water eases off towards the top because of the turn there.
- **Something to rush past:** hoops stand over the road every 18 m, and thin streaks in the air fade in above 100 km/h. The hoops also show where the road goes past a crest. Reduced motion hides the streaks.
- The scripted driver averages 69.4 s, down from 72.2 s, with no rail hit in 46 of 49 runs. Holding W takes 75.8 s with 24 hits. The slowest bar in the jet was at 20.8 m/s, and the slowest restart took 2.7 s.
- The camera itself hasn't changed, but it turns faster because the bar does: up to 78°/s for 90% of a lap, with a peak of 159. That's within the range of today's circuits, but it's the thing to watch for motion sickness.
- The packed file ran three laps on screen at 120 frames a second at 1440 × 900 on the development Mac. The longest frame took 17.9 ms. It opens from disk and loads nothing from the network.
- To pack it again, run `node src/coaster/pack.mjs` in `apps/game`.

### 4. Tangle it and speed it up

**What the owner said** after driving step 3:

- "The map/track is still too simple. I want it to be a curated, very long, and keeps intertwining with itself. It should fill the bathroom like the way your cable that you have left in a bag for 2 days would fill the bag and hard to untie."
- "The speed is still not fast enough, especially in flat part of the track."

**Owner drives** it.

**Done so far:**

|                               | Step 3   | Step 4   |
| ----------------------------- | -------- | -------- |
| Length of a lap               | 801 m    | 4,070 m  |
| Crossings seen from above     | 2        | 100      |
| Usual speed on the flat       | 115 km/h | 242 km/h |
| Top speed                     | 195 km/h | 305 km/h |
| Time of a lap, scripted drive | 23 s     | 60 s     |

- **The layout** started as hand-placed loops: a knot in the middle, a cable round the walls and shelves under the ceiling. A small simulation then pushed the loops apart as if they were a real cable, and another eased every bend that no driver could hold. Only the points are in the project.
- **Room to pass:** everything around the road, including its rails, its hoops and the camera, clears every other stretch by at least 0.18 m. A test checks for contact.
- **Length limit:** the film is one texture with two rows a metre, and many graphics cards stop at 8192 rows. So a lap can't be longer than 4,096 m.
- **Leaps** start where the road goes over a crest. They land where it starts to level off, so the surface can be seen from the air.
- **The scripted driver** averages 119.6 s over 49 runs. 11 had no rail hit, and 38 had two or fewer. In step 3, 46 of 49 were clean, but those runs were less than a third as long. Holding W takes 140.6 s with 30 hits.
- The slowest bar in a jet was at 21.6 m/s, and the slowest restart took 1.4 s. Riding the middle of a jet saves 0.13 to 0.25 s a climb over riding near the edge.
- **Camera:** its settings haven't changed, but it turns much more: at up to 127°/s for 90% of a lap, with a peak of 211. Step 3 had 78 and 159, and today's circuits peak at 181. This is now the biggest risk of motion sickness.
- **Frame rate:** a full run on screen, driven through the keys, held 120 frames a second at 1440 × 900 on the development Mac. Simulating and drawing a frame takes 2.6 ms of the 8.3 ms that allows.
- Starting over keeps the scene. Rebuilding it took 1.8 s with the longer road.

### 5. Give the steering its job back

**What the owner said** after driving step 4:

- "The steer feels useless. I always hit on the guardrail. And in most turns, I don't need to steer at all."
- "I would still love some flat turn surfaces. The map need to reach a good balance between racing track and the roller-cosater."
- "Maybe 3 express-way overpass stype ramp? Like you turn of 3 circles to achieve an elevation?"

**Why it felt that way:** the easing in step 4 tuned every bank until the turn needed almost no steering. That also made steering the wrong thing to do: a tap moved the bar three times as hard as in the game, on a narrower road, while the bank pulled it sideways. The scripted driver in the tests knows about banks and never showed this.

A second simulated driver did. It steers like a person: 0.15 s late, with keys that are on or off, never lifting off, and knowing nothing about banks. Its numbers:

|                                        | Six circuits | Step 4   | Step 5   |
| -------------------------------------- | ------------ | -------- | -------- |
| Rail hits a minute                     | 6            | 19       | 5        |
| Holding W is slower by                 | 18%          | -1%      | 35%      |
| Grip that a typical moment needs       | 35 to 40%    | 7%       | 46%      |
| Average speed                          | 98 km/h      | 206 km/h | 165 km/h |
| Rail reached after letting go in turns | not measured | 1.5 s    | 0.7 s    |

**Owner drives** it.

**Done so far:**

|                               | Step 4   | Step 5   |
| ----------------------------- | -------- | -------- |
| Flat road                     | 1%       | 55%      |
| Width of the road             | 14 m     | 22 m     |
| Steepest bank                 | 74°      | 66°      |
| Speed on a flat straight      | 242 km/h | 204 km/h |
| Crossings seen from above     | 98       | 53       |
| Climbing in a lap             | 580 m    | 191 m    |
| Camera turn for 90% of a lap  | 127°/s   | 83°/s    |
| Time of a lap, scripted drive | 60 s     | 80 s     |

- **Flat corners are level** from side to side. Only the grip and the player hold the bar there. Their radius is about 40 m, and the ramps climb evenly.
- **Banked turns lean less than they need**, so the player still has to steer into them.
- **What it cost:** the track is less tangled, climbs less and is slower than in step 4. A wide spiral takes the room of several crossings. At step 4's speed the simulated person ran wide in the flat corners about 15 times a minute.
- **Room to pass:** the closest two stretches clear each other by 0.08 m, on top of 0.6 m beside each rail.
- **The first scripted driver** averages 159.0 s over 49 runs, with 0.9 hits a run. Holding W takes 257.8 s with 28 hits.
- The slowest bar in a jet was at 27.3 m/s, and the slowest restart took 1.75 s. The jets are shorter now, so riding the middle saves less than 0.1 s.
- The camera's settings haven't changed. It still peaks at 206°/s for a moment, in the banked turns.
- Tests now check that half the lap is flat, that there are three spiral ramps and that every turn reaches the rail if the player lets go.
- **Frame rate:** not measured on screen this time, because the window was hidden. A full run through the page's keys kept up at 60 frames a second, in 2:38.5 with no rail hit. Drawing a typical frame takes 8.2 ms in both the step 4 file and this one. For 95% of frames it's up to 11.0 ms, against 9.2.

### 6. Slide through the corners

**What the owner said** after driving step 5: "I would like some drifting/sliding effect when cutting through corners."

**Why it didn't slide:** the grip. In the game the bar is more than 25° across its path for about a third of its time in turns. In step 5 that was 6%. A throw did turn it, but 0.8 s at 45° left only 43% of the speed, against 67% in the game. So sliding was just an emergency brake. Less grip brought the slides back, but also the rail hits: 12 a minute instead of 5.

**Owner drives** it.

**Done so far:**

Simulated people, who know nothing about banks:

|                                          | Step 5   | Step 6   |
| ---------------------------------------- | -------- | -------- |
| **Steers with taps**                     |          |          |
| Time in turns at more than 25°           | 6%       | 32%      |
| Average speed                            | 165 km/h | 169 km/h |
| Rail hits a minute                       | 5        | 1        |
| Holding W is slower by                   | 35%      | 38%      |
| **Also throws in most corners**          |          |          |
| Average speed                            | 153 km/h | 166 km/h |
| Rail hits a minute                       | 4        | 2        |
| **Beginner who holds the keys too long** |          |          |
| Time in turns at more than 25°           | 7%       | 42%      |
| Average speed                            | 141 km/h | 139 km/h |
| Rail hits a minute                       | 15       | 14       |
| **The same beginner, throwing as well**  |          |          |
| Average speed                            | 55 km/h  | 97 km/h  |
| Rail hits a minute                       | 16       | 21       |

- **The last row got worse.** That beginner covers almost twice the distance, so it hits less often per kilometre, but throwing in every corner still isn't a beginner's move.
- **In a flat spiral** at 180 km/h, holding A swings the bar to 40° in half a second and leaves 166 km/h. With Space it's 58° and 164 km/h. Holding on for more than a second runs into the inner rail.
- **Foam flies** off the edge that pushes along the road. There's more the further sideways the bar is, and none in the air. Reduced motion throws less than half as much. The bar also tips more in a slide.
- **The first scripted driver** averages 153.6 s over 49 runs, with 0.9 hits a run. Holding W takes 257.8 s with 27 hits.
- The slowest bar in a jet was at 28.4 m/s, and the slowest restart took 1.8 s.
- The camera's settings haven't changed. It turns at up to 88°/s for 90% of a lap, with a peak of 160.
- The test that compares the bar with the released `Soap` now uses a bend too gentle to slide in, and no throws. New tests check how far the bar swings and how much speed it keeps.
- **Frame rate:** the foam adds about 0.1 ms to a frame of 2.3 ms. The rate on screen is still not confirmed: the test browser held every version at 30 frames a second, even the step 4 file that ran at 120 before.
- There's no sound of sliding, because the prototype has no sound at all.

### 7. Make it a real bathroom

**What the owner said** after driving step 6: "Feels much better. Now, I would like you to finalize the map so it is ready for the actual game."

1. "The entire bathroom scene should like a real bathroom, with actual bathroom things one normally have in a household."
2. "The theme of the map should be more realistic, less cartoon-ish."

**Owner looks** at it and drives it.

**Done so far:**

- **The track, the handling and the camera's movement haven't changed.** Holding W still takes 257.8 s. Only the walls moved out, to make room for furniture.
- **Everything is to scale,** at 42 m to a real metre. The fixtures are written in centimetres.
- **What's in the room:** a freestanding bath with a floor tap and a tray, a double washstand with a mirror and lamps, a toilet, a glass shower, a washing machine and a dryer, a radiator, a towel rail, a drying rack, shelves, a hamper, a bench, stools, scales, mats, a bin, robes and towels on hooks, a door, a window on a garden, pictures, plants, bottles and one rubber duck.
- **The road** is marble, glazed tile, oak, slate, terrazzo, mosaic, limestone and green marble, with chrome, brass, black or copper rails. The jets are steel troughs. The joints between tiles also make the speed easier to see. The streaks in the air are half as strong.
- **The bar** is rose soap with its stamp pressed in, instead of candy pink with a yellow one.
- **Light:** when the page opens, it works out once how daylight and the lamps reach every corner of every mesh, and stores that. The sun through the window casts sharp shadows. Reflections are a picture of the room taken once from its middle, so they don't show the road or the bar. The big mirror has its own picture, which shows the road but not the bar.
- **Nothing is in the way:** a test checks every piece of furniture against the road, its hoops and the camera.
- **Cost:** drawing a frame takes 2.9 ms, up from 1.2, at 1440 × 900 on the development Mac, measured the same way for both. Steps 5 and 6 measured differently. Building the room takes 0.9 s. The packed file is 1.29 MB, up from 1.23. There are no image files.
- **Not checked:** the frame rate on screen, because the test browser held the page at one frame a second, and any slower computer. The page doesn't lower its resolution on slow computers as the game does.

## Risks

| Risk                                  | What the plan does                                                         |
| ------------------------------------- | -------------------------------------------------------------------------- |
| Motion sickness                       | Step 1 tests it alone. Reduced motion keeps the horizon level.             |
| Can't see past a crest or bank        | Thinner haze. If that isn't enough, move the camera or soften the crest.   |
| Feels like a ride, not a race         | Holding W must lose. The jet and the banked turns must reward a good line. |
| Slow bars slide down a steep bank     | Step 2 tests a stopped bar everywhere. Banks go up to 66° since step 5.    |
| Rails and film look wrong when tilted | Both are drawn from the path's directions, not from level ground.          |

## Decision

- **Go on** if the owner wants another lap with nothing to win, the climb feels like a launch and nobody feels sick after three laps.
- **Stop** if it only becomes comfortable once the camera is so calm that the climbs and drops no longer register. Delete the prototype.

If it goes on, [ADR 008](../../decisions/ADR-008-coaster-circuits.md) has to decide:

- whether the new path replaces `Loop` everywhere. The six circuits would get slightly longer, which affects their times and ghosts;
- how the circuit format describes banks, jets and leaps. Today it limits slopes to 38%, and a test forbids crossings;
- how rivals read banks and jets;
- how ghosts store a leap. They allow 0.95 s in the air, and the longer leap here takes about 1.2 s;
- how a longer track keeps its film. The game's film has the same length limit;
- whether the new track replaces Bubble Bay or joins as a seventh, and what that means for the cups.

The other rooms, the soaps in the garage and the menus still have the game's bright toy look. If this map joins them as it is, it will stand out.

## Layout

The 204 control points are in `apps/game/src/coaster/course.ts` as X, Z, height and bank. A positive bank lowers the right side. The road is 22 m wide. `JETS` and `LEAPS` list where the water and the gaps are.

## Not included

Sound, upside-down sections, rolls in the leap, rivals, changes to the circuit format and changes to the six circuits.

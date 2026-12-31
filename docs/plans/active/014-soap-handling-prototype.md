# 014 · Soap handling prototype

## Status

Prototype, finished. [Plan 015](../completed/015-soap-handling-release.md) moved its code into the game and removed its page. The paths and commands below describe it as it was.

- First version, Firm: the owner said it didn't feel like soap yet.
- Second version, Loose: closer to soap.
- Third version, Throw: Loose, with a purpose for Space. The owner played both and chose Throw. It is now the only handling.
- Then the owner found that one rail hit could turn into bouncing between both rails. Fixed, and the owner says the rails feel right.

The owner then ran the ten-second test and reports that it went fine. The tester's own words weren't recorded. [ADR 007](../../decisions/ADR-007-soap-handling.md) proposes bringing the handling into the game.

## Question

Is sliding a bar of soap fun by itself, and does it look like soap rather than a kart?

## What it is

A solo three-lap run of Bubble Bay on its own page, `apps/game/slick.html`. The dev server serves it. The site build and the offline game don't include it.

1. **No front.** The bar turns freely while momentum carries it on. End-on it runs fast. Broadside it scrubs off speed. Part-way across, its edge bites and bends its path, and it digs in harder the wider it slides. There is no brake key.
2. **The road gets soapier.** The bar leaves film where it slides, and more when it's broadside. Film raises top speed and lowers grip. It stays for the whole run.
3. **No rewards.** No drift meter, boosts, pads, ramps, pickups or rivals. Ducks stay.

## Why Throw

Throw is Loose with one change: when Space swings the bar well across its path, the edge also bends the path. It doesn't brake any harder.

|                                                 | Loose  | Throw  |
| ----------------------------------------------- | ------ | ------ |
| Path bent by a 0.3 s throw, half a second later | 27°    | 32°    |
| Hardest braking, fully broadside                | 3.0 g  | 3.0 g  |
| Swings on after letting go                      | 0.88 s | 0.85 s |

Making the edge dig in harder instead would also have braked at 6 to 8 g, like hitting a wall.

The constants in `soap.ts` are Throw's. To get Loose back, set `HOOK` to 0. For Firm, also set `EDGE` 19, `BITE` 5, `STEER` 17, `KEEL` 40 and `SETTLE` 12.

## Rails

A hit used to spin the bar away from the rail and bounce it back at 45% of its sideways speed. That often left it pointing at the other rail, and W then drove it there. After a hard, nearly square hit it could stay trapped sliding straight across the road.

Now the bar slaps flat against the rail, whichever end is nearer, and 15% of its sideways speed comes back.

| Holding W after a hit                                        | Before | Now   |
| ------------------------------------------------------------ | ------ | ----- |
| Reaches the other rail, on a straight                        | 86%    | 0%    |
| Then comes back to the first one                             | 82%    | 0%    |
| Typical time to get back to 50 km/h after a hard, square hit | 10 s   | 0.6 s |
| Longest                                                      | 15 s+  | 1.9 s |

A softer bounce and spin alone wasn't enough: bars thrown at the rail with Space still came back. Turning the bar flat at a rate of 3 with a 20% bounce still trapped it in a few cases, so `RAIL_FLAT` 4 and `RAIL_BOUNCE` 0.15 leave some margin.

Steering away for about 0.3 s after a hit still takes the bar across to the other rail, as it does without a hit.

Hitting a rail costs less time now. Three laps take the scripts about 57 s when they steer, and 72 s or more when they hold W or lean on a rail. If rails feel too forgiving, raise `RAIL_COST`.

## Boundaries

- All code lives in `apps/game/src/slick/` and `slick.html`. Delete both to remove it, along with the untracked `deliverable/Playtest.html`.
- `packages/`, the race code, circuits, saves and `deliverable/Soap Racer.html` don't change.
- It reads the existing `Race` for laps and obstacles and the existing art for the room.

## Checks

The scripted drivers press keys fully on or off and react every seven steps. Each style is tuned on six lines through the course, then timed on 61 others (25 for Firm). They show how the rules behave, not whether it's fun. These times are from before the rail fix.

| Three laps              | Firm        | Loose        | Throw        |
| ----------------------- | ----------- | ------------ | ------------ |
| Only steers             | 57.0 s      | 59.2 s       | 57.5 s       |
| Throws the bar in bends | 55.8 s      | 59.3 s       | 57.9 s       |
| Holds Space throughout  | 59.1 s      | 61.5 s       | 58.9 s       |
| Saved by using Space    | 1.3 ± 0.2 s | -0.1 ± 0.2 s | -0.4 ± 0.2 s |

Space doesn't save the scripts time in Loose or Throw, because steering alone already slides the bar. An earlier table compared only each style's luckiest runs and showed a gain that wasn't there.

`soap.test.ts` checks that:

- holding W alone or Space throughout is slower than steering;
- a swing carries on until it's caught, and a throw bends the path without stopping the bar dead;
- a bar knocked backwards is heading down the road again within three seconds of holding W;
- one rail hit never sends the bar back and forth between the rails;
- a bar that runs square into a rail is back over 50 km/h within three seconds;
- film raises top speed on a straight and lowers grip in a turn;
- the same inputs always give the same run.

To play it, run `pnpm dev` and open `/slick.html`.

## The ten-second test

`deliverable/Playtest.html` is the prototype in one file that opens with a double-click. Git ignores it. To pack it again, run `node src/slick/pack.mjs` from `apps/game`.

The gate, page title, tab icon and start card no longer say or show what the bar is. Ask only "What is that thing?" and don't use the word first.

The bar is plain: no stripes, sunglasses, face, studs or emblem. From behind, those made it look like a car or a suitcase. The released game keeps them.

A plain bar can be named from its shape alone, so follow up with "How does it move?" That answer is the one about the handling. If the test goes well, the ADR also has to decide how much of the racing look to bring back.

## Decision

The owner plays it, then shows ten seconds to someone who hasn't seen it.

- **Go on** if they say it's soap and the owner wants another lap with nothing to win. Next is an ADR for the handling, then rivals and medal times.
- **Stop** if it's only frustrating after tuning. Delete the prototype.

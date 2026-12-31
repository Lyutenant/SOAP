# ADR 007 · Handle like soap

## Status

Accepted. The owner approved a five-point summary of the decision below on 2026-12-26. The work follows [plan 015](../plans/completed/015-soap-handling-release.md).

It amends [ADR 006](ADR-006-desktop-release.md), which kept the race physics and save keys unchanged.

## Context

The owner found that Soap Racer plays too much like other simple racing games. Its bar has a front, a drift meter and drift boosts, as a kart racer does.

[Plan 014](../plans/active/014-soap-handling-prototype.md) tested a bar with no front that leaves soap on the road. The owner chose the version called Throw, approved how it hits the rails, showed it to someone new and reports that the test went fine.

## Decision

1. **Throw replaces the current handling everywhere**, for the player and the rivals. There is no switch back and no separate mode. The code moves into `packages/physics`.
2. **Space throws the bar sideways.** The drift meter and the blue and gold drift boosts go.
3. **The brake key goes.** Turning broadside is the brake. S and ↓ do nothing. All other keys and the mouse controls stay.
4. **Every soap leaves film on the same road**, so it gets faster and more slippery each lap. Every race starts clean.
5. **Lightning, blue arrows, ramps, rolls and spills stay**, with boosts at about half strength. Space in the air still rolls.
6. **On the road, soaps are plain bars** in their own color with their emblem on top. The stripes, rear studs, face and sunglasses made the bar look like a car and gave it a front. They stay on the title screen, in the garage and on the podium.
7. **Race times start again.** Old records and ghosts come from different physics, so they no longer count. Medal times are set again. Unlocked soaps, wins, cup results, a cup in progress and settings carry over.

Items 3 and 7 needed explicit approval: the project rules say to keep the controls, and the save and ghost formats change.

## Evidence

The prototype only covered a solo run of Bubble Bay. For this decision, scripted drivers ran it on a scratch copy of the whole game. They show what works and what breaks, not whether it's fun.

| Question                          | Result                                                                                                |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Does it work on all six circuits? | Yes. No solo run stayed under 36 km/h for a full second or slid backwards.                            |
| Can six soaps race?               | Yes. All 432 races finished, first to last within 5 to 10 seconds on average.                         |
| Do the rivals drive well?         | **Not yet.** They hit rails about 17 times a race, against 0.1 today.                                 |
| Do boosts fit?                    | At half strength. At full strength Bubblegum reaches 196 km/h. Its limit today is 169.                |
| How soapy does the road get?      | Six soaps leave about three times as much film as one. That needs tuning.                             |
| Do medal times fit?               | No. The script's typical run earns bronze at best on every circuit.                                   |
| Do ghosts work?                   | No. The current check rejects almost every recording, because the bar turns past the angle it allows. |
| Do the eight soaps still differ?  | Yes. They range from 1.3% slower to 1.8% faster than Bubblegum.                                       |
| Is it fast enough?                | The physics is: six soaps and their drivers take under 0.01 ms a step. Drawing isn't measured yet.    |

## Alternatives

- **Offer it as a separate mode.** Two sets of physics, rivals, medals and records to maintain, and the first race would still feel like a kart racer.
- **Keep the drift meter as well.** It rewards holding Space on a timer. Throw rewards choosing the moment, and the meter would hide that.
- **Leave the rivals on the old handling.** Less work, but they would corner like cars beside a sliding bar, and today's rule is that everyone shares the same physics.

## Consequences

- The game is harder to compare with a kart racer, and also less familiar. A first run may be messier.
- Rivals need a new driver. This is the largest and least certain part.
- Existing players lose their times and ghosts. The old save stays in the browser untouched, so an older version would still find it.
- Wild Berry unlocks after 10 drift boosts, which no longer exist. It becomes 10 throws and keeps the count so far.
- [Plan 015](../plans/completed/015-soap-handling-release.md) lists the steps. The circuit format, packages and dependencies don't change.

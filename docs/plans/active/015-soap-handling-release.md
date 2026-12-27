# 015 · Bring the soap handling into the game

## Status

In progress. The owner accepted [ADR 007](../../decisions/ADR-007-soap-handling.md). All four steps are built and checked. The release, v0.1.0, waits for the owner's approval. Move this plan to `completed/` once it's out.

## Goal

The released game drives like the prototype the owner approved, on all six circuits, with rivals worth racing.

Four steps. Each ends with something to play, and the owner says whether to go on. **Don't merge to `main` before step 4 is done**, because merging publishes the website.

## 1. Solo on every circuit

Time Trial with the new handling. Quick Race still runs, but its rivals will be clumsy until step 2.

- Move `soap.ts` and `film.ts` from `apps/game/src/slick/` into `packages/physics`. `Soap` replaces `Slider` and stops extending it. Remove drift charge and its constants.
- Add what the prototype lacks: boosts, ramps, rolls, spills and each soap's speed, grip and burst. Start boosts at half strength: a kick of 0.5 times today's and 8 m/s of extra top speed, not 14.
- `Race` owns one `Film` per race. `Speedway` draws it, using the prototype's coat and chase camera. Wide, Soap Cam, look back and the finish camera need checking with a bar that can face any way.
- Record ghosts under a new key that allows any angle, or the first new ghost can't be loaded.
- Ramps need tuning. A third of the script's landings hit a rail within a second.

**Check:** the prototype's 14 tests pass against the moved code, a scripted lap of Bubble Bay without boosts takes the same time as in the prototype, and no solo run on any circuit is trapped for more than a second. **Owner plays** Time Trial on all six.

**Done so far:**

- The handling is unchanged: 20 of 20 scripted runs of Bubble Bay give the prototype's exact times.
- Landings that hit a rail within a second fell from 36% to 8%. Most ramps are in bends, so in the air the bar now follows the bend.
- The plain bar moved here from step 4. With a face on one end, it looked as if it had a front.
- The meter, hints and help page that described drift boosts also changed here, because the boosts are gone.
- The prototype's page is gone, because its code moved. Its source and its play file were deleted in step 4.
- Play builds of steps 1 and 2 save under a `preview` key, so they can't touch real saves. Step 3 replaced it.
- `deliverable/Playtest step 1.html` is the build of this step. `Soap Racer.html` stayed at v0.0.1 until step 4.

## 2. Rivals

- Write a new rival driver. Keep the catch-up rules, seeds and level names from [plan 013](013-racing-balance.md).
- Tune how much film six soaps leave.

Known so far, per rival per race, on all six circuits:

| Scripted rival                               | Rail hits | Duck hits | Average time |
| -------------------------------------------- | --------- | --------- | ------------ |
| Released game                                | 0.1       | 4.8       | 94.7 s       |
| New handling, simple driver                  | 16.6      | 5.9       | 90.6 s       |
| The same with no contact between soaps       | 16.3      | 5.7       | 90.1 s       |
| The same with no film                        | 8.8       | 5.5       | 92.4 s       |
| A third of the film, lifts off when too fast | 6.5       | 5.3       | 101.8 s      |

So contact isn't the cause. Film and wide cornering are. Lifting off helps but costs time, and the driver should throw the bar into bends as a player would.

**Check:** at most 4 rail hits per rival per race. With Bubblegum, scripted casual players spend at least 40% of each level within 15 m of a rival, holding W never wins, and each level is harder than the one before. **Owner plays** Quick Race on each level.

If the rail target can't be met in reasonable time, stop and ask. Don't give rivals different physics to hide it.

**Done so far:**

- The driver is in `apps/game/src/arcade/rivals.ts`. It weighs 21 lanes against everything in the next 60 m, works out the fastest safe speed for the bends ahead, and throws the bar when it arrives too fast. Rivals have the player's physics and controls.
- Six soaps each leave 40% of the usual film. The road under the player is then 8%, 32% and 47% coated on laps 1 to 3, against 0%, 15% and 28% alone. At full strength it was 18%, 52% and 67%, measured with an earlier version of the driver. In the browser, the last lap with six soaps held 120 frames a second on the development Mac.
- Each weaker rival now loses 0.05 skill, not 0.03, so the pack spreads out more.

| Level | Pace | Chase when behind | Ease when ahead |
| ----- | ---- | ----------------- | --------------- |
| Chill | 0.42 | 0.30              | 0.10            |
| Sport | 0.60 | 0.35              | 0.30            |
| Turbo | 0.86 | 0.20              | 0.50            |

Results on the final code, with seeds that weren't used for tuning and Bubblegum unless noted:

- Rivals hit rails 0.7 to 1.5 times a race.
- Holding W won none of 840 Chill races: 490 with Bubblegum, 140 with Lemon Drop and 210 with Midnight. The closest was Midnight on Neon Nights, by less than 0.1 s.
- Every scripted player finishes lower on each harder level. Placings below are averages of 60 races.

| Scripted player | Chill place | Sport place | Turbo place | Time within 15 m of a rival |
| --------------- | ----------- | ----------- | ----------- | --------------------------- |
| Newcomer        | 3.9         | 4.7         | 5.3         | 57% to 71%                  |
| Casual          | 2.4         | 3.4         | 4.2         | 75% to 85%                  |
| Decent          | 1.5         | 2.1         | 3.0         | 66% to 88%                  |
| Strong          | 1.1         | 1.3         | 1.5         | 47% to 71%                  |

Known limits: rivals still hit two or three ducks a race, and one duck after a ramp on Neon Nights catches them often. A strong scripted player wins two thirds of Turbo races.

## 3. Times, saves and unlocks

- Replace the `preview` keys in `profile.ts` and `replay.ts` with new released ones. Carry over everything except records and trial times. Keep earned soaps unlocked: Polar Pop needs three trial records, so clearing them would lock it again. Leave the old save and ghosts in place.
- Set medal times in `circuits.json` from the scripts, then adjust them to the owner's own runs. The circuit schema doesn't change.
- Wild Berry unlocks after 10 throws and keeps the saved count. A throw is a swing past 45° with Space.

**Done so far:**

- The save is now `soap-racer:arcade:v2`, and ghosts are under `soap-racer:ghost:v2:<id>`. With no v2 save, the game reads the v1 save, drops its trial and race times, and keeps the rest. It never writes to v1. Once a v2 save exists, v1 isn't read again.
- `pastTrials` lists the circuits that had a trial time in v0.0.1. They count towards Polar Pop, so it stays unlocked and partial progress isn't lost.
- Wild Berry's goal reads "Throw your soap 10 times".
- Medal times come from scripted runs. Holding W never earns one with any soap, even while tapping Shift.

| Circuit       | Gold  | Silver | Bronze | Old medals |
| ------------- | ----- | ------ | ------ | ---------- |
| Bubble Bay    | 54 s  | 58 s   | 65 s   | 45/53/64   |
| Citrus Sprint | 80 s  | 87 s   | 95 s   | 72/82/92   |
| Desk Derby    | 84 s  | 92 s   | 101 s  | 72/84/96   |
| Spin City     | 93 s  | 103 s  | 112 s  | 86/96/106  |
| Toybox Twist  | 88 s  | 98 s   | 107 s  | 74/86/99   |
| Neon Nights   | 107 s | 115 s  | 120 s  | 90/101/112 |

Share of 180 Bubblegum runs, 30 per circuit, that reach each medal:

| Scripted player | Bronze or better | Silver or better | Gold |
| --------------- | ---------------- | ---------------- | ---- |
| Newcomer        | 0%               | 0%               | 0%   |
| Casual          | 41%              | 0%               | 0%   |
| Decent          | 96%              | 40%              | 0%   |
| Strong          | 100%             | 92%              | 12%  |
| Expert          | 100%             | 97%              | 34%  |

**Still to do in this step:** adjust the medal times to the owner's own runs.

**Check:** tests that load a save from v0.0.1 and find every unlock, placing, cup and setting intact. **Owner finishes** a trial and a cup, with a reload between rounds.

## 4. Look, words and release

- Read through every hint, help text and sound once more.
- Rewrite `SOAP_HANDLING.md`, and update `CORE_GAMEPLAY.md`, `OVERVIEW.md`, `SURFACES_AND_HAZARDS.md`, `PHYSICS.md`, `TESTING.md`, `PRODUCT.md` and `README.md`.
- Delete `deliverable/prototype-source.zip` and all playtest files. Regenerate `deliverable/Soap Racer.html`.

**Check:** formatting, lint, types, unit tests, track validation, build, offline check and browser tests. At least 60 frames a second in a six-soap race on the last lap, when the road is soapiest. **Owner approves** the release.

**Done so far:**

- The version is 0.1.0, because v0.0.1 is already out with the old handling.
- The sliding sound now follows how far sideways the bar is. Before, it only rose while Space was held. With the music off, sliding sideways measures 3 to 4 dB louder than running end-on. Nobody has judged it by ear yet.
- How to play now explains that the road gets soapier. The six circuit cards and the README's race picture show the plain bars and the film.
- `Soap Racer.html` is regenerated and matches the source. Every check above passes: 104 unit tests and 9 browser tests, one of which opens the release file without a network.
- Frame rate of the release file on the last lap with six soaps, at 1440 × 900 on an M1 Pro: 120 a second on Bubble Bay and Neon Nights, with no frame over 10.4 ms. With both races running at once, each had one 0.2 s pause on lap 1. Bubble Bay alone had none.

**Still to do:**

- Adjust the medal times to the owner's own runs. The play builds of steps 1 to 3 stay in `deliverable/` until the owner has read their times there. Then delete them.
- Try Firefox and Safari. Only Chromium has been tested.

## Not included

New circuits, new obstacles, gamepad support and tuning the eight soaps beyond keeping them different.

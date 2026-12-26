# 013 · Racing balance

## Status

Implemented and checked with unit tests, browser tests, simulated drivers and full races in the browser. The five-person playtest remains before this moves to `completed/`.

## Context

The studio review found that Soap Racer looks finished but rarely produces a race. A capable player leaves the pack within seconds on Sport, while a casual player finishes last on Turbo. Zig-zagging with drift held is faster than drifting the corners.

This plan makes races close at every level and makes corners the place where drifting pays. It covers rival behavior and drift charge only.

I prototyped the values below in a scratch copy. No project file has changed.

## What changes for the player

1. **Rivals stay in the fight.** They push harder when behind the player and ease off when ahead.
2. **The step from Sport to Turbo is smaller.** Chill gets slightly quicker rivals.
3. **Drift charges only in real bends**, when steering into them. Straights and gentle curves give nothing.
4. **Quick Race varies.** A different rival can be the strongest each time.

## Evidence from the prototype

Each cell covers 48 simulated races (6 tracks, 8 fresh seeds) with Bubblegum. "Close" is the share of the race spent within 15 m of a rival.

| Simulated player | Level | Win, now → new | Podium, now → new | Close, now → new |
| ---------------- | ----- | -------------- | ----------------- | ---------------- |
| Casual           | Chill | 100% → 65%     | 100% → 92%        | 4% → 46%         |
| Casual           | Sport | 73% → 13%      | 96% → 58%         | 27% → 81%        |
| Casual           | Turbo | 0% → 0%        | 4% → 48%          | 32% → 81%        |
| Decent           | Sport | 94% → 46%      | 100% → 83%        | 10% → 65%        |
| Strong           | Turbo | 29% → 52%      | 58% → 96%         | 47% → 54%        |

- Holding W without steering won 23% of Chill races. It now wins none.
- Zig-zagging was 3.5% faster than drifting the corners. It is now 0.5% slower.
- Drifting the corners beats not drifting by 5.8%, up from 4.6%.

These are scripted drivers, not people. Treat the values as a starting point for playtesting.

## Implementation

### 1. Drift charge · `packages/physics/src/slider.ts`

In `Slider.step`, multiply the existing charge rate by a corner factor. It uses the road curvature already sampled in `p.bend`, so there is no allocation and no new input.

```ts
// How hard the bar is being steered into the bend, in rad/s of road turn.
const into = Math.sign(this.steer) * p.bend * speed;
const corner = clamp((into - 0.4) / 0.5, 0, 1) * 1.6;
```

Name the three numbers as exported constants next to `MINI_CHARGE`. Boost strength, blue and gold thresholds, grip and speed stay as they are.

### 2. Rival pace and catch-up · `apps/game/src/arcade/race.ts`

Replace the `pace` line in `drive()` with a typed table keyed by `Difficulty`:

| Level | Pace (now → new) | Extra when behind | Eased when ahead |
| ----- | ---------------- | ----------------- | ---------------- |
| Chill | 0.24 → 0.45      | 0.25              | 0.20             |
| Sport | 0.535 → 0.60     | 0.35              | 0.25             |
| Turbo | 0.946 → 0.80     | 0.20              | 0.35             |

- Catch-up scales with the gap to the player and is full at 30 m.
- Each rival aims for its own slot, 8 m apart, so the pack doesn't pile onto the player.
- The pace step between rivals goes from 0.039 to 0.03. Skill is clamped from 0 to 1.
- Catch-up switches off once the player finishes, so `settle()` stays fair.

Tuning note: Chill was approved at 0.25 when ahead. On the final code, holding W still won about 1 race in 500, so it went to 0.20. That gave none in 576 and left casual win rates unchanged.

Rivals only change their decisions: throttle, drifting and pickups. They keep the same physics, grip and boosts as the player, as `CORE_GAMEPLAY.md` and `PHYSICS.md` intend.

### 3. Rival variety · `race.ts` and `app.ts`

- Add a last `seed = 0` parameter to `Race`. It shifts each rival's weaving and boost timing, and rotates which rival is strongest.
- `Arcade.start()` picks a random seed for Quick Race only. The simulation itself stays deterministic for a given seed.
- Grand Prix keeps seed 0. Every cup stays the same contest and the save format doesn't change.

The weaving and boost shift is prototyped. **Rotating the strongest rival is not**, so re-run the simulated drivers after adding it.

### 4. Tests

- `slider.test.ts`: "requires charge and a release" charges on a straight and fails by design. Move it into a bend. Add cases for no charge on a straight, no charge when steering away from a bend, and equal charge in left and right bends.
- `race.test.ts`: add a small scripted-driver check with wide limits. Holding W never wins on Chill, a casual driver isn't always last on Turbo, and two seeds give different races while the same seed repeats exactly.
- `e2e/arcade.spec.ts`: two tests wait for drift charge just after the start (quick race, pointer time trial). Make them steer into the first bend.

The other 66 of 67 unit tests already pass against the prototype.

### 5. Documentation and offline game

- Update `SOAP_HANDLING.md`, `CORE_GAMEPLAY.md` and `PHYSICS.md`, plus one line in `README.md` saying charge builds in bends.
- Regenerate `deliverable/Soap Racer.html`.
- First step on approval: save this plan as `docs/plans/active/013-racing-balance.md`. Move it to `docs/plans/completed/` at the end.

## Choices to confirm by approving

- **Existing records and ghosts stay.** The fastest possible times get about 2% slower overall and 5% on Spin City. Only a record set by near-perfect zig-zagging becomes hard to beat. Clearing times would also re-lock Polar Pop.
- **`pnpm install` runs in the project.** The installed packages are out of date and missing the fonts, so the offline build and browser tests can't run without it. The lockfile doesn't change and no dependency is added.
- **No git commands.** Changes are left uncommitted for you.
- **No new ADR.** The controller, packages and formats stay the same.

## Not included

Soap balance, medal times, unlock pacing, Soap Cam intro, new tracks and gamepad support. Soap choice still matters a lot here: a strong driver wins 90% of Turbo races with Lemon Drop, 52% with Bubblegum and 29% with Fresh Mint. That belongs in the next plan.

## Risks

- **Catch-up can feel unfair.** Rivals never exceed the player's own physics, but playtesters should be asked about it directly.
- **Casual players win Sport far less often.** This is the biggest change in feel. If it's too harsh, lower Sport's extra pace from 0.35 first.
- **Players used to drifting on straights will notice.** The drift bar stays empty there.

## Verification

1. Run formatting, lint, types, unit tests, track validation, build, offline check and browser tests, with independent checks in parallel.
2. Re-run the simulated drivers on the final code with new seeds and three soaps. Pass if holding W never wins, casual players spend at least 40% of every level close to a rival with Bubblegum (25% with other soaps, since Lemon Drop manages only 27% on Chill), and zig-zagging isn't more than 1% faster than cornering overall.
3. Play Bubble Bay, Toybox Twist and Neon Nights in the browser on each level. Check the drift bar in left and right bends, that rivals stay in view, and that the frame rate still holds at 60 or better.
4. Finish a time trial and a full cup, reloading between rounds, to confirm saves still work.
5. Afterwards, have five people play three races each and ask whether the races felt close and fair.

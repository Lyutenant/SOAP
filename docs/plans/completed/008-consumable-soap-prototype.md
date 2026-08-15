# Plan 008: Consumable-Soap Prototype (Handling Model B)

## Closed (2026-08-15)

Final A/B verdict: **keep** — the owner likes the consumable-soap
idea; more tuning is expected but inside the accepted direction
(verdict recorded in `HANDLING_EXPLORATION.md` and
`DEVICE_CHECKLIST.md`). This green-lights drafting the acceptance
plan (format 1.2 pad/pickup entities, design-doc rewrites, default
switch) as the plan's out-of-scope section defined — that plan still
needs owner scope sign-off. The round-1 checklist detail rows were
superseded by the rounds 1–5 device-feedback loop and stay unfilled.

## Status (2026-07-25)

Scope approved; implementation landed the same day. All five slices in:
`ConsumableSoapController` (+13 unit tests incl. the pinned
default-model regression), `?model=b` wiring with queued start launch,
wear/HUD/shrink/zero-mass respawn, dev pickups, `model-b.spec.ts`
(3 e2e). Full suite green — 74 unit, 24 e2e, four consecutive
worst-case chained runs. One real bug found by the chained runs: a
directly-set launch velocity could be clobbered by teleport's
prestep window under long first frames; launches are now queued
through the rig and applied on the first safe step. Remaining: the
owner A/B device pass and verdict (checklist rows added;
`HANDLING_EXPLORATION.md` has the prototype notes and a pending
verdict section).

Codex review round (same day): two findings, both fixed — the rig's
Havok body mass now comes from the active model's config (was silently
duplicated between the two configs), and the zero-mass respawn gained
real e2e coverage via a `wearOut()` dev probe (grinding to zero
organically takes ~50 m, too slow for a spec).

Round 2 (same day, after the owner's device verdict "iterate" —
stranding reproduced): neutral surfaces (zero baseline drag and rolling
wear; the bar wears only from braking), sustained near-stop is death
(checkpoint respawn + relaunch), and pickups now grant boost charges
(start 2, cap 3) spent with the throttle input as an instant burst.
Verdict details in `HANDLING_EXPLORATION.md`. The office spec also
gained a settle-wait before throttling — its new late-suite slot
reproduced the known plan-004 settle quirk under frame starvation.
Full suite green: 74 unit, 25 e2e, four consecutive worst-case chained
runs. Awaiting the round-2 device re-test.

Round 3 (owner feedback from the round-2 build): brake-steer torque
cut to ~parity with the default model (was ~4x, "extremely
sensitive"); stall death now fires only with zero boost charges — a
stopped soap with a rescue in hand waits for the player to burst out
(e2e: stop-with-charges holds still, the burst escapes from
standstill, and only an exhausted stop dies). Track-design principle
recorded for the eventual retrofit: majority-neutral terrain, boost
and friction as short kart-style zones. Existing tracks deliberately
unchanged. Full suite green, three worst-case chained runs.

Second Codex review round (after rounds 2–3): two doc/comment
staleness fixes applied by the reviewer, two coverage gaps closed on
our side — the stall-death policy became a pure unit-tested predicate
(`isStalledStep`, thresholds moved into the config), and the
launch-pending boost gate gained deterministic e2e coverage via a
synthetic keydown dispatched in the same JS task as `wearOut()`.

Round 4 (2026-07-26, owner feedback from the portrait build: "turning
still too sensitive", with the drift intuition that the body should
yaw faster than the velocity vector rotates): grip boost decoupled
from one-sided braking (only the both-brake overlap adds grip, so a
one-sided brake opens a drift instead of gluing velocity to heading);
steering authority reshaped to peak at `brakeSteerPeakSpeed` (3 m/s,
replaces `brakeSteerSpeedFalloff`) and taper above it; `yawDamping`
doubled to 2e-4 (~130°/s terminal yaw at the peak). Owner decisions:
authority tapers at speed; spin-out stays possible on an overheld
one-side brake (no clamp), both-brakes recovers. Five drift unit
tests added via the previously unused `SoapSim.driftAngle()`;
`?debug=1` gained a drift-angle readout for the tuning loop. Details
in `HANDLING_EXPLORATION.md` round 4. Verdict (owner, 2026-07-27):
the drifting feels right — round-4 constants stand as the control
baseline.

Round 5 (2026-07-27, owner: soap too easily loses all speed and gets
stuck after turns): auto-cruise motion — fixed inherent acceleration
(`cruiseAccel` 2 m/s²) plus speed-proportional drag (`forwardDrag`
re-activated at 0.5) giving an emergent 4 m/s top speed the soap
converges to from either side; supersedes round-2 momentum
preservation. Owner decisions: full both-brake floors at 0.8 m/s and
never stops on open ground (stall death wall-pin-only, unit-covered;
its open-ground e2e replaced by a floor-and-recover spec); top speed
= launchSpeed with the launch kept. Round-2 unit pins rewritten as
convergence/floor/turn-recovery pins; spin-out test re-pinned as
"drift deepens with speed, never clamped" (the cruise drag softens
the practical ceiling to ~50°, a flagged device question). The
always-on force also required a weathervane align torque (nose swings
to the velocity while coasting; any brake press disables it) and
surfaced three latent SoapRig bugs, all fixed: forces applied at the
lagging mesh position (spurious yaw torque), direction vectors scaled
by wear shrink (slow launches/boosts, wrong tilt reading), and
launches fired into unsettled spawn contacts (ricochets — launches
now settle 10 steps first). Stall death is unconditional again
(round-3 charge gate reversed: a stop now always means a wall pin).
Details in `HANDLING_EXPLORATION.md` round 5. Verdict (owner,
2026-07-27): the control feels better — auto-cruise stands as part of
the Model B control baseline.

Originally: draft for owner review. Executes the "agreed next step" recorded in
`docs/game-design/HANDLING_EXPLORATION.md`: prototype the
soap-as-consumable handling model as a config-switchable alternate
controller and A/B it against the current model on the reference
iPhone, deciding by feel. Deliberately sequenced before the track
editor: Model B implies new track entities (pads, pickups) and a
format 1.2 bump if accepted, and the editor should target a settled
format. This plan changes no accepted design documents, no track
format, and no default behavior — `SOAP_HANDLING.md` remains the
accepted intent throughout; acceptance (or rejection) of Model B is a
separate decision this plan only prepares.

## Goal

Both existing tracks playable under `?model=b` with the consumable-soap
controller — no self-throttle, differential-friction brake steering,
soap mass as a visible wearing resource, dev-only pickups — while the
default game stays bit-identical to today, so the owner can A/B the two
models back-to-back on device and record a verdict.

## In scope

> **Round-2 deltas** (owner iteration after the round-1 device verdict;
> authoritative where they contradict the round-1 bullets below):
> baseline drag and rolling wear default to zero — neutral surfaces
> preserve momentum and the bar wears only from braking; sustained
> near-stop (not counting vertical falls) is a fail state that respawns
> and relaunches; dev pickups grant boost charges (start 2, cap 3)
> instead of restoring mass; the throttle input is the boost button —
> one charge per press, an instant burst, ignored while a launch is
> pending; Model B zeroes the soap's Havok contact friction so the
> neutral floor cannot bleed speed.

- **`ConsumableSoapController` in `packages/physics`**: same fixed-step
  forces-only contract and `SurfaceModifier` input as `SoapController`,
  own typed config. Behavior: no self-propulsion (momentum comes from
  the start launch, gravity on slopes, and boost surfaces, which Model
  B reads as acceleration pads); left/right analog brake forces that
  slow the soap and yaw it toward the harder-braked side (differential
  friction steering); both-brakes as straight braking with the current
  grip/recovery role.
- **Soap resource**: mass starts at 100%; round 2 defaults wear to
  brake friction only, with the surface-scaled rolling-wear path kept
  tunable for special terrain. At zero: respawn at the last checkpoint
  with a configured fraction restored (also the stranding answer under
  test: respawn restores the start-launch speed). Visual wear: the soap
  mesh scales down with mass; the collider stays constant in this
  prototype (collider shrink is a recorded open question, config-flagged
  off).
- **Input mapping (prototype-only, no touch UI redesign)**: existing
  axes reinterpreted under `?model=b` — A/left = left brake, D/right =
  right brake, S/Space/brake button = both. Round 2 reuses throttle as
  the boost button: one charge per press, ignored while launch is
  pending. Touch steer zones become the two brakes, so current controls
  work unmodified.
- **Game wiring**: `?model=b` query flag selects the controller in the
  rig (flag survives the menu round-trip like `?debug=1`); start
  launch impulse; minimal HUD mass and boost readouts; dev-only pickups
  behind the flag — hardcoded positions per track in game code
  (explicitly not track format), granting boost charges on touch.
- **Tests**: unit — no self-acceleration, asymmetric brake yaws toward
  the braked side, neutral coasting preserves momentum, brake wear
  drains mass, optional rolling wear is surface-scaled, restore clamps
  at 100%, and a regression proving the default model's output is
  untouched. e2e — `?model=b` launches and descends the counter,
  braking drains the mass probe (`stepStats` extended with mass and
  charges), zero-mass respawn restores it, pickups grant charges,
  boost spending is edge-triggered, and exhausted sustained stop
  respawns/relaunches; all existing specs pass unmodified.
- **Docs**: `HANDLING_EXPLORATION.md` gains a prototype-findings
  section and the A/B verdict; `DEVICE_CHECKLIST.md` gains the A/B
  pass rows. No other design docs change in this plan.

## Out of scope

- accepting Model B: rewriting `SOAP_HANDLING.md`/`CORE_GAMEPLAY.md`,
  removing Model A, or changing the default — separate plan, owner
  approval, only after the verdict;
- any `soaptrack` format change: real pad/pickup entities, format 1.2
  schema/validator/loader work — the follow-up plan if accepted;
- the track editor;
- touch UI redesign (dedicated brake zones/pressure), foam or wear
  particle effects beyond mesh scaling;
- collider shrink from wear (config exists, ships off);
- retuning existing tracks for Model B beyond what boost surfaces
  already provide — stranding spots found on device are data for the
  verdict, not bugs to fix in this plan.

## Human decisions required with this plan

- scope sign-off on this plan document;
- input-mapping check on first build (A/D as differential brakes on
  keyboard; steer zones as brakes on touch);
- the A/B verdict itself on the reference iPhone — keep, reject, or
  iterate on Model B — recorded in `HANDLING_EXPLORATION.md`; if kept,
  a green light to draft the format 1.2 + design-doc plan.

## Acceptance criteria

- bare URLs and `?track=` behave exactly as today: default-model unit
  regression test passes and the full existing e2e suite is green
  unmodified;
- `?model=b` plays test-flat, bathroom-01, and office-01: start launch
  moves the soap, braking steers it, mass wears visibly and reads in
  the HUD, zero mass respawns with partial restore, a dev pickup grants
  a boost charge, the throttle spends one as a burst, and sustained
  near-stop with no charges is a fail state;
- Model B unit tests pass (drain math, differential yaw, no
  self-acceleration, pickup clamp);
- new e2e spec green in the full chained suite (the plan-007 worst-case
  standard: unit suite then e2e, three consecutive runs);
- device A/B pass done on both models, verdict written down.

## Implementation sequence

1. `ConsumableSoapController` + config + unit tests (pure math, no
   Babylon) → verify: physics unit suite incl. default-model
   regression.
2. `?model=b` wiring: controller selection in the rig, start impulse,
   input reinterpretation, flag preserved through the menu → verify:
   manual drive on bathroom-01; existing e2e green.
3. Mass resource: brake + surface drain, HUD readout, mesh scale,
   zero-mass respawn rule, `stepStats` mass probe → verify: unit
   tests; manual wear-down run.
4. Dev pickups behind the flag on all three tracks → verify: manual
   charge pickup and spend; e2e spec `model-b.spec.ts`.
5. Chained-suite runs, `HANDLING_EXPLORATION.md` prototype notes,
   checklist rows, deliverable → verify: full suite ×3; owner A/B
   device pass and verdict.

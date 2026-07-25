# Plan 008: Consumable-Soap Prototype (Handling Model B)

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

- **`ConsumableSoapController` in `packages/physics`**: same fixed-step
  forces-only contract and `SurfaceModifier` input as `SoapController`,
  own typed config. Behavior: no self-propulsion (momentum comes from
  the start launch, gravity on slopes, and boost surfaces, which Model
  B reads as acceleration pads); left/right analog brake forces that
  slow the soap and yaw it toward the harder-braked side (differential
  friction steering); both-brakes as straight braking with the current
  grip/recovery role.
- **Soap resource**: mass starts at 100%; drained per-step by brake
  friction and by surface contact scaled with surface friction (dry
  fast-wearing, wet slow-wearing — terrain choice becomes a health
  tradeoff). At zero: respawn at the last checkpoint with a configured
  fraction restored (also the stranding answer under test: respawn
  restores the start-launch speed). Visual wear: the soap mesh scales
  down with mass; the collider stays constant in this prototype
  (collider shrink is a recorded open question, config-flagged off).
- **Input mapping (prototype-only, no touch UI redesign)**: existing
  axes reinterpreted under `?model=b` — A/left = left brake, D/right =
  right brake, S/Space/brake button = both. Throttle input is ignored.
  Touch steer zones become the two brakes, so current controls work
  unmodified.
- **Game wiring**: `?model=b` query flag selects the controller in the
  rig (flag survives the menu round-trip like `?debug=1`); start
  launch impulse; a minimal HUD mass readout; dev-only pickups behind
  the flag — hardcoded positions per track in game code (explicitly
  not track format), restoring a mass fraction on touch.
- **Tests**: unit — no self-acceleration, asymmetric brake yaws toward
  the braked side, mass drain monotonic under friction and scaled by
  surface, pickup restore clamps at 100%, and a regression proving the
  default model's output is untouched. e2e — `?model=b` on bathroom-01
  launches and descends the counter, braking drains the mass probe
  (`stepStats` extended with mass), zero-mass respawn restores it; all
  existing specs pass unmodified.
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
  the HUD, zero mass respawns with partial restore, a dev pickup
  restores mass;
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
   pickup restore; e2e spec `model-b.spec.ts`.
5. Chained-suite runs, `HANDLING_EXPLORATION.md` prototype notes,
   checklist rows, deliverable → verify: full suite ×3; owner A/B
   device pass and verdict.

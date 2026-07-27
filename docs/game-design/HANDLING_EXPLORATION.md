# Handling Exploration: Soap-as-Consumable (Candidate Model B)

Status: **exploration, not accepted design.** Captured from the project
owner's first real-device play session (2026-07-18). The accepted handling
intent remains `SOAP_HANDLING.md` until a prototype of this model is
approved; per `AGENTS.md` conflict precedence, this document governs
nothing.

## The ideas (owner's words, paraphrased)

- The soap carries a starting speed/energy and does not self-accelerate;
  it gains speed only from acceleration pads on the track.
- Braking grinds the soap against the floor and **consumes the soap
  itself** — friction wears the bar down, visibly.
- Braking is split left/right with analog force; asymmetric braking turns
  the soap (differential friction steering, replacing steering torque).
- Pickups on the track restore soap that has been worn away.

## Why this is promising

- **One unifying resource.** Soap mass becomes brake, steering medium,
  health, and visual comedy at once. Thematically perfect: a bar of soap
  really does wear away and really does turn by friction asymmetry.
- **More soap-like than the current model.** Torque steering is a game
  abstraction; differential friction is what the object would actually do.
- **Naturally analog on touch.** Brake force can map to touch position or
  pressure zones; the current model is binary.

## Design consequences to resolve before accepting

- **Genre shift.** No free throttle makes this a momentum-management game
  (marble-run / downhill), not a kart game. `CORE_GAMEPLAY.md` currently
  lists accelerate as an MVP input.
- **Track design burden.** Flat stretches become dead zones; tracks need
  slopes and pad placement to keep flow. (Bathrooms are made of slopes —
  the fit may be good.)
- **Recoverability pillar at risk.** "Mistakes are usually recoverable"
  fails if a player strands with no speed and no pad in reach. Needs an
  answer: minimum crawl, generous pads, or respawn-with-speed.
- **Shrinking soap cascades.** Smaller collider, less mass, changed
  handling as the bar wears — rich but a real tuning and readability
  problem.
- **Format impact.** Pads and pickups are new declarative track entities:
  a minor format version bump, schema + validator + loader work.

## Agreed next step

Prototype as a **config-switchable alternate controller** (the current
`SoapController` architecture supports this cheaply: fixed-step,
forces-only, typed config all stay). A/B both models on the reference
iPhone; decide by feel. Only then update `SOAP_HANDLING.md`,
`CORE_GAMEPLAY.md`, and the track format — each via the normal approval
workflow. None of the ideas above are final.

## Prototype round 1 (plan 008, 2026-07-25)

Implemented behind `?model=b` on every track; the default game is
untouched (pinned-trajectory regression test). How round 1 mapped the
ideas — **superseded where the round-2 verdict section below says so**
(wear is now brake-only, pickups grant boost charges, throttle is the
boost button):

- `ConsumableSoapController` in `packages/physics`: no self-propulsion;
  left/right analog brakes reinterpret the existing steer axis (A/D,
  touch steer zones), both-brakes on the brake input; differential
  braking yaws toward the braked side with authority growing from zero
  with speed.
- Momentum sources: start launch (`launchSpeed`, queued through the
  rig so teleport's prestep window cannot clobber it), gravity, and
  existing boost surfaces read as acceleration pads — no format change.
- Wear: brake grinding plus rolling contact, scaled by the surface's
  lateral grip (wet wears slower than dry). HUD shows `Soap N%`; the
  mesh shrinks visually (cbrt of mass, floored at 0.35); the collider
  is constant. Zero mass respawns at the last checkpoint with 35% bar
  and launch speed — the stranding answer under test.
- Dev pickups (gold tori, hardcoded per track in game code, not
  format): restore 25%, clamp at full, reset on restart.

Tuning constants: `DEFAULT_CONSUMABLE_SOAP_CONFIG` in
`packages/physics/src/consumable.ts` and the `MODEL_B_*` constants in
`apps/game/src/game.ts`.

### A/B verdict (owner, on the reference iPhone)

Round 1 (2026-07-25): **iterate**. The predicted stranding failure
reproduced immediately — the soap stopped and could no longer move.
Owner direction for round 2, quoted in intent:

- most track surface should be neutral — no acceleration, no friction:
  momentum is preserved and becomes the managed resource;
- speed reaching zero means dead (respawn), replacing soft stranding;
- boost becomes a collected item, consumed each time it is used.

Round 2 changes (same prototype, still no format change): baseline
drag and rolling wear zeroed (wear now comes only from braking);
sustained near-stop triggers the fail respawn with a fresh launch;
dev pickups grant boost charges (start 2, cap 3) instead of restoring
mass; the throttle input returns as the boost button — one charge per
press, an instant burst along the heading.

Round 3 (owner feedback from the round-2 build):

- **Track-design principle for Model B** (guidance for the retrofit
  plan if the model is accepted; existing tracks unchanged for now):
  the large majority of terrain should be neutral surface. Boost and
  friction elements must be short, localized zones — kart-game pads
  and hazards, seconds of influence, not long stretches. The current
  tracks' long zones (bathroom's wet basin most of all) predate this.
- **Turning was extremely sensitive**: `brakeSteerTorque` cut from
  8e-4 to 3e-4 — roughly steering parity with the default model at
  speed instead of ~4x.
- **Stall death fired while a rescue was still in hand**: the stall
  counter now only runs with zero boost charges. Stopped with charges
  left, the game waits for the player to burst out; death is reserved
  for a stop with nothing to spend. Awaiting re-test.

Round 4 (owner feedback from the portrait build, 2026-07-26): turning
still too sensitive. Owner's intent, paraphrased: one-sided braking
should yaw the soap **body** relatively quickly while the **velocity
vector** rotates only slowly through lateral friction — visible drift,
which is also exactly what `SOAP_HANDLING.md` prescribes. Analysis
found the controller fighting that intent three ways, all fixed:

- **One-sided braking was boosting lateral grip** — the brake average
  fed the grip boost, gluing velocity to heading 1.75x harder at the
  moment drift should open. Now only the both-sided overlap
  (`min(brakeLeft, brakeRight)`) boosts grip: one side opens a drift,
  both sides is the grip/recovery brake (as `SOAP_HANDLING.md` always
  described it).
- **Steering authority grew with speed** (saturating at ~2.9x; ~2.4x
  Model A at 6 m/s — the round-3 "parity" held only near 2 m/s). New
  curve `fwd / (1 + (fwd/brakeSteerPeakSpeed)^2)` peaks at
  `brakeSteerPeakSpeed` (3 m/s) and tapers above: going fast means
  wider, more committed drifts (owner decision).
- **`yawDamping` doubled** (1.2e-4 → 2e-4): terminal yaw rate at the
  authority peak drops ~215°/s → ~130°/s, and body rotation stops
  sooner after release (τ 0.62 s → 0.37 s).

Owner decisions recorded: authority tapers at speed; **spin-out stays
possible** when a one-side brake is overheld (no drift clamp) — from
pad speed a held brake drifts past 60°; from launch speed it
self-limits near ~50°. Both-brakes recovers. Unit tests pin all four
behaviors via `SoapSim.driftAngle()`; `?debug=1` now shows a live
`drift °` readout for correlating device feel with these constants.
Fallback levers left untouched for the device pass: `baseLateralGrip`
(4) and `gripSpeedFalloff` (0.3), still shared with Model A's values.

Round-4 verdict (owner, 2026-07-27): **the drifting feels right** —
the round-4 constants stand as the Model B control baseline. Remaining
focus shifts to the owner's second consideration: track design for
this handling model.

## Portrait one-hand prototype (plan 009, 2026-07-26)

The owner is evaluating a portrait, one-handed, Temple-Run-style
direction. Implemented behind `?layout=portrait` (menu toggle
"Portrait one-hand prototype"), built directly on Model B — with no
self-throttle there is nothing for a one-thumb layout to drive under
Model A, so the flag implies `?model=b`:

- the plan-006 auto-landscape rotation is bypassed; the game fills the
  portrait viewport un-rotated;
- the lower ~42% of the screen splits into two touch halves that feed
  the existing steer-left/right inputs — Model B's left/right brakes —
  so one thumb steers; holding both halves is a straight brake
  (`comboBrake` in `apps/game/src/input.ts`; the default layout keeps
  the both-sides-cancel behavior, pinned by a unit test);
- a small `GO` button at the seam between the halves spends boost
  charges;
- portrait camera tuning (`PORTRAIT_CAMERA` in `apps/game/src/game.ts`:
  further back, more overhead, wider vertical FOV, faster follow) —
  starting values, expected to move on device.

Accepting portrait as the real mode (doc rewrites, default change,
track/camera authoring for the tall frame) is a separate decision.

### Portrait verdict (owner, on the reference iPhone)

Pending. Known watch items for the pass: 90° corners were authored for
the landscape frame and may read late in the narrow view (a look-ahead
camera offset is the obvious next lever); a thumb sliding across the
midline keeps its original half's brake until lifted (pointer
capture); boost-button placement at the seam vs. a side edge is a
CSS-only change, decided by thumb feel.

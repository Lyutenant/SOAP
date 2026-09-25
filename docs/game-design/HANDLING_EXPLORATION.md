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

Round 5 (owner feedback, 2026-07-27): the soap too easily loses all
speed and gets stuck, even from a normal turn. Owner's proposed
mechanism, implemented as specified: a **fixed inherent acceleration**
(`cruiseAccel`, 2 m/s²) against a **speed-proportional drag**
(`forwardDrag` re-activated at 0.5 1/s) gives an emergent top speed
`cruiseAccel / forwardDrag = 4 m/s` — the soap converges to cruise
from below (a scrubbed turn self-recovers in a few seconds) and from
above (boost overspeed decays gracefully), and cannot exceed top speed
without items or booster terrain. **This supersedes the round-2
"neutral surfaces preserve momentum" rule**: momentum is no longer the
managed resource; line and drift are the skill, speed self-restores.

Owner decisions: the acceleration is always on, so full both-sided
braking settles at a **floor speed** (`cruiseAccel / (forwardDrag +
brakeDrag)` = 0.8 m/s) and the soap **never fully stops on open
ground** — stall death becomes wall-pin-only (predicate unchanged,
unit-covered; its open-ground e2e choreography was removed by
design). Top speed equals `launchSpeed`, so the start launch simply
places the soap at cruise.

Consequences recorded:

- `forwardDragMultiplier` is live again: friction terrain lowers the
  local top speed, slick terrain raises it — a track-design lever for
  the retrofit plan. Existing tracks' zones now shade top speed;
  device findings are verdict data.
- The cruise drag bleeds speed during long brake holds, so overheld
  drift now practically tops out near ~50° (was ~70° from pad speed
  in round 4) — softer spin-outs. The no-clamp property is kept and
  pinned (drift still deepens with entry speed); whether the shallower
  ceiling still "feels right" is a round-5 device question.
- "Parked" no longer exists: a held brake creeps at the floor speed
  and grinds the bar slowly.
- **Weathervane** (`alignTorque`, new): because the cruise force
  drives wherever the nose points, a contact knock used to be driven
  off-line into walls. With the brakes released the nose now swings
  gently toward the velocity vector; any brake press hands the nose
  fully to the player, so held drift keeps its round-4 feel. Coasting
  and the both-brake are now two distinct recovery tools (nose-to-path
  vs path-to-nose), both unit-pinned.
- **Stall death is unconditional again** (round-3 charge gate
  reversed): with auto-cruise, a sustained stop can only mean the
  soap is pinned nose-first against geometry, where brake steering
  has no authority and a boost fires into the wall — waiting for a
  player rescue would be a trap, so a ~1 s pin respawns regardless of
  charges.

The always-on cruise force also exposed three latent engine-binding
bugs in `SoapRig` (apps/game/src/soap.ts), all fixed and benefiting
Model A too:

- controller forces were applied at `mesh.absolutePosition`, which
  lags the body during catch-up frames — the offset turned pure forces
  into spurious yaw torque (seen as a runaway launch spin: 124° drift
  within half a second);
- `getDirectionToRef` bakes the mesh's world scale into direction
  vectors, so a wear-shrunken soap launched and boosted at 0.7x speed
  and read as tilted to the upright spring — directions are now
  normalized;
- launches fired into fresh spawn contacts (or after the cruise force
  had pressed the frictionless soap into the dish lip) ricocheted
  backward — a queued launch now keeps the soap inert for a 10-step
  settle window after the teleport before setting the velocity.

Round-5 verdict (owner, 2026-07-27): **the control feels better** —
auto-cruise stands. Control baseline: round-4 drift steering plus
round-5 auto-cruise, weathervane, and unconditional stall death.

2026-07-27: the round-1 "naturally analog on touch" idea is now real —
the portrait layout's analog thumb pad (plan 009 round 2) maps thumb
position to continuous steer/brake forces, and wear scales with the
analog brake force automatically (`brakeWearRate × force × distance`).
The physics constants above were tuned against digital full-force
input; analog feathering is expected to read gentler.

Post-acceptance tuning (2026-08-15, owner report from the plan-010
device pass: "once braking, the soap slows down and feels a bit boring
during that slow-driving"): a below-cruise recovery boost
(`recoveryAccelBoost` 1.5) — extra cruise acceleration fading linearly
to zero at cruise speed, scaled away by the combined brake. Corner-exit
recovery time constant drops 2 s → 0.8 s; cruise speed, boost-tail
decay, and the both-brake floor are unchanged (each pinned by a unit
test). Rejected for now: proportional cruise/drag retune (couples
recovery to boost decay and moves the brake floor) and a drift-release
speed reward (a real mechanic, kept as a candidate for after the plan-
011 corner-exit pads land).

Final A/B verdict (owner, 2026-08-15): **keep**. The consumable-soap
idea stands as the direction — "it might require more twitching, but I
like this idea." Further tuning rounds are expected but happen inside
the accepted direction, no longer as A/B data. This is the green light
plan 008 defined for drafting the acceptance plan: format 1.2 (real
pad/pickup entities, the round-3 majority-neutral track principle),
the `SOAP_HANDLING.md`/`CORE_GAMEPLAY.md` rewrites, and the default
switch — all still a separate plan needing owner scope sign-off.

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

Verdict (owner, 2026-08-15): **keep** — "portrait is the way to go."
Together with the same-day Model B keep verdict, portrait one-hand on
the consumable soap is the product direction; the acceptance plan
(design-doc rewrites, default switch) is green-lit for drafting.

Carried-forward item from the round-1 watch list: 90° corners were
authored for the landscape frame and may read late in the narrow view
— a look-ahead camera offset is the obvious next lever, now a design
item for the acceptance work rather than verdict data. The other two
round-1 watch items resolved during round 2: the midline brake wart
was fixed by the continuous pad, and the boost button settled into
the center-top dead zone.

## Steer/brake split (plan 011 device pass, 2026-09-24)

Owner feedback after playing the plan-011 build on the reference iPhone
(owner decisions; they supersede the "braking is steering" rule):

1. "The speed is not fast enough. Even at top speed it does not feel
   fast."
2. "The turning is the big problem. Right now the turn is not agile
   enough. And because the braking (due to friction) is always
   associated with turning, the combination feels just not right." The
   turn should follow the thumb's left/right distance through a
   non-linear racing-game response curve; the brake should follow the
   pad's top/bottom — top almost no friction, bottom heavy braking and
   more bar loss.
3. "The soap feels too small."

Change (`SOAP_HANDLING.md` rewritten):

- Steering is a direct yaw input: a target yaw rate (`steerYawRate`
  3.1 rad/s × speed authority peaking at `steerPeakSpeed` 5 m/s)
  tracked by a stiff yaw servo (`yawResponse`, ~0.05 s time constant).
  Measured in the unit integrator: ~94% of the target within 0.12 s,
  ~178°/s and a ~1.65 m radius at full lock at cruise (the brake-steer
  model: ~130°/s after a slow ramp), drift ~20°, a 90° path change in
  0.67 s. Steering neither brakes nor wears.
- Lateral grip raised (base 20/s, falloff 0.3 s/m — ~8/s at cruise,
  was ~1.8/s) so turns carry the soap round corners; `gripRetention`
  0.9 hands most of the slide's scrubbed speed back along the heading
  (without it a full-lock turn bled 5.5 → 3.5 m/s, which read as
  braking again).
- The brake is friction only: `brake²` drag (`brakeDrag` 2.8) and wear
  (2%/m at full), linear grip boost. It is the only wear.
- Cruise 4 → 5.5 m/s (`cruiseAccel` 2.75, drag unchanged), launch
  5.5, boost burst 2.5 → 3.5 m/s, pad force/cap scaled ×1.375.
- Weathervane re-expressed as a target yaw rate (`alignYawRate`),
  faded by |steer| instead of disabled by any brake.
- Soap 1.4× in every dimension (`SOAP_SIZE`, now one constant in
  `packages/physics`); mass 0.1 → 0.27 kg, upright torques ×5.4 with
  the inertia.
- Input: the pad's horizontal axis goes through a 7% dead zone and
  the expo curve `(1-k)x + kx³`, k 0.55; the vertical axis has a 15%
  glide band then a linear brake. Keyboard steer ramps over 0.12 s
  (returns in 0.06 s); A+D is no longer a brake.

Watch items for the next device pass: with this much turning
authority the headless bot laps every track without needing the brake
for corners (tracks were authored for the slow brake-steer soap), and
the bathroom plank shortcut saves only ~0.2 s over the (now fast)
drain bend — tighter corners or retuned shortcuts may be needed to
give the brake and the bar real work again.

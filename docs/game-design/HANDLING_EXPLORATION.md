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

## Prototype (plan 008, 2026-07-25)

Implemented behind `?model=b` on every track; the default game is
untouched (pinned-trajectory regression test). How the prototype maps
the ideas:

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

Pending.

# Plan 010: Accept Model B + Portrait as the Product Direction

> Historical mobile plan. [Plan 011](011-desktop-arcade.md) supersedes the default platform and controls. The original mobile runner remains available in the hosted track lab.

## Status (2026-08-15)

Scope signed off by the owner (same day): delete Model A and the
auto-landscape layout outright; non-portrait proposal accepted
(desktop = keyboard on the fill layout, phone-landscape = rotate-to-
portrait overlay); look-ahead camera judged on device at the closing
pass.

Slices 1–4 landed the same day. Slice 1: defaults flipped (bare URL =
consumable soap + portrait fill layout), `?model=b`/`?layout=portrait`
flags and menu toggles removed, `SoapController` + its config/tests
deleted, rotated-canvas CSS and the four corner touch buttons deleted,
`SoapRig`/`SoapSim` now take a controller + mass, `surface.test.ts`
rewritten against the consumable model, e2e restructured
(`model-b.spec` → `handling.spec` as the default-handling spec,
`portrait.spec` folded into `mobile.spec`, drive/race/bathroom/office
rewritten launch-and-cruise). Slice 2: `#rotate-overlay` landscape
hint (CSS orientation query, never blocks input), e2e-covered.
Slice 3: look-ahead camera (target leads along horizontal velocity,
0.35 s clamped to 1.2 m; `lead` readout under `?debug=1`) — on-device
judgment pending. Slice 4: PRODUCT / OVERVIEW / CORE_GAMEPLAY /
SOAP_HANDLING / MOBILE rewritten to the accepted intent (plus the
PHYSICS.md controller section and README controls). Full suite after
each slice: 74 unit + 26 e2e green.

Slice 5 (same day): three consecutive chained worst-case runs green
(unit suite then full e2e, ×3), deliverable packed, "default
experience" checklist section added. Remaining: the owner device pass
on that section (includes the look-ahead corner judgment), then close.

Originally: draft for owner review. Executes the two green-lights recorded
2026-08-15 in `HANDLING_EXPLORATION.md`: the Model B A/B verdict
(**keep**, plan 008) and the portrait verdict (**keep**, plan 009).
One combined plan because the two directions are inseparable —
portrait implies Model B, and every document this plan touches would
be rewritten twice if split. This plan changes accepted design
documents and the default experience; it deliberately does **not**
touch the track format — format 1.2 (real pad/pickup entities, the
majority-neutral retrofit) is the follow-up plan 011, and the track
editor waits for the settled format after that.

## Goal

A bare URL on the reference iPhone, held portrait in one hand, plays
the consumable soap with the analog thumb pad on every track — no
query flags — and the design documents describe that game as the
accepted intent, so plan 011 (format 1.2) and the editor can build on
a settled baseline.

## In scope

- **Design-doc rewrites** (the doc set becomes the accepted intent;
  `HANDLING_EXPLORATION.md` stays as the historical record of how we
  got here):
  - `PRODUCT.md`: target platform becomes iPhone Safari **portrait**,
    one-hand touch; player-facing pitch gains the consumable-soap
    fantasy (the bar wears down; running out is death).
  - `game-design/SOAP_HANDLING.md`: rewritten around Model B — no
    self-propulsion, auto-cruise toward an emergent top speed,
    differential-brake steering, round-4 drift model (body yaws
    faster than velocity), wear as the managed resource, boost
    charges, wall-pin stall death. The "not a car" and failure
    philosophy sections survive unchanged.
  - `game-design/CORE_GAMEPLAY.md`: inputs become brake-left/right
    (analog), both-brake, boost, respawn, pause; "accelerate" is
    removed (the plan-008 answer to its own open question). Stall
    death joins the hard-failure list; boost charges join scoring's
    resource picture.
  - `game-design/OVERVIEW.md`: aligned with the above.
  - `technical/MOBILE.md`: portrait one-hand becomes the primary
    requirement; the analog-pad control contract (position = force,
    dead zone, GO button) is documented; the plan-006 rotated-canvas
    section becomes a historical note.
- **Default switch in code**: bare URLs select the consumable
  controller and the portrait layout; the `?model=b` and
  `?layout=portrait` flags and their menu checkboxes are removed.
  Model A (`SoapController`), the rotated-canvas auto-landscape path,
  and the four-corner landscape touch layout are deleted with their
  tests (git history and the completed plans preserve them; keeping
  two full models "just in case" is standing maintenance cost against
  an accepted verdict — owner confirmation row below).
- **Non-portrait contexts**: desktop keeps keyboard controls on the
  un-rotated fill layout (the portrait layout already renders fine in
  a wide window); a phone rotated to landscape gets the plan-006-era
  rotate overlay inverted — "rotate to portrait" guidance instead of
  a rotated canvas. Proposal, not settled — decision row below.
- **Corner look-ahead camera**: the one carried-forward verdict item —
  a look-ahead offset (camera target leads along the velocity) tuned
  on device so 90°corners authored for landscape read in time in the
  tall frame. Feel-tuning constants, not track edits.
- **Tests**: e2e defaults rewritten — `portrait.spec.ts` assertions
  fold into the default specs, `mobile.spec.ts` rotation assertions
  replaced by the new overlay behavior, `model-b.spec.ts` becomes the
  default handling spec, the Model A regression pin retires with the
  model. Unit suites keep the Model B pins unchanged. Full chained
  suite at the plan-007 worst-case standard.
- **Docs bookkeeping**: README controls/testing sections, checklist
  gains a "default experience" pass section for the reference iPhone.

## Out of scope

- any `soaptrack` format change: pad/pickup entities, schema 1.2,
  validator/loader work — plan 011;
- retuning or re-authoring existing tracks for the majority-neutral
  principle or the portrait frame — plan 011, with the format that
  makes it expressible (dev pickups stay hardcoded until then);
- the track editor;
- new tracks, foam/wear effects beyond the existing mesh scaling,
  collider shrink (config stays off);
- further handling tuning beyond the look-ahead camera — the owner's
  expected "twitching" rounds ride on the accepted baseline and need
  no plan.

## Human decisions required with this plan

- scope sign-off on this plan document;
- confirm deleting Model A and the auto-landscape layout outright
  (recommended) versus keeping them behind flags for one more plan;
- non-portrait behavior: accept the proposal (desktop = keyboard on
  the fill layout; phone-landscape = "rotate to portrait" overlay) or
  direct otherwise;
- look-ahead camera feel on device, judged during the closing pass.

## Acceptance criteria

- a bare URL on the reference iPhone in portrait plays test-flat,
  bathroom-01, and office-01 one-handed: launch, analog brake-steer,
  boost, wear, stall death, respawn — with no query flags;
- desktop keyboard play still works on all tracks; a phone held
  landscape gets the rotate-to-portrait guidance;
- the five rewritten docs are internally consistent and consistent
  with the code (source-of-truth map unchanged);
- `?model=b` and `?layout=portrait` are gone from code, menu, and
  docs; no Model A code remains;
- full unit + e2e suite green, three consecutive worst-case chained
  runs;
- owner device pass on the default experience recorded in the
  checklist, including the corner look-ahead judgment.

## Implementation sequence

1. Default switch: controller + layout defaults flipped, flags and
   menu checkboxes removed, Model A and rotation path deleted, specs
   rewritten → verify: full suite green.
2. Landscape-phone guidance overlay → verify: adapted mobile spec;
   desktop manual check.
3. Look-ahead camera behind `?debug=1` readout → verify: manual
   portrait drive on office-01 (hairpin) and bathroom-01.
4. Design-doc rewrites (the five docs + README) → verify: docs review
   against running defaults.
5. Deliverable, checklist "default experience" rows, owner device
   pass incl. look-ahead judgment → close plan, move to completed.

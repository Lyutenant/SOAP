# Plan 006: Track Select and Auto-Landscape

## Status (2026-07-25)

Drafted after plans 004/005 closed; direction and scope approved by the
owner same day. Implementation complete same day: all five slices
landed, full suite green (lint, typecheck, 60 unit, validate:tracks,
15 e2e incl. four new menu specs and the rotated-portrait spec).
Device pass in progress: menu confirmed working on the phone, and the
portrait rotation direction was flipped after the owner found it upside
down (commit 9b61c3e). Codex review round done same day — all three
findings fixed (metadata.id must match the directory name, client-side
duplicate-id rejection, hit-tested portrait e2e; commit 9c1f56f).

2026-07-25: COMPLETED. Device pass signed off ("feels all good") with
all checklist rows filled, including the long-deferred FPS numbers:
60 FPS on both tracks (the debug flag had been dropped by menu
navigation — found on device, fixed in 7b484ad). PERFORMANCE.md
records the first measured numbers.

## Goal

Remove the first two friction points a new player hits: picking a track
currently requires hand-typing a `?track=` URL parameter, and holding
the phone in portrait shows a "rotate your phone" wall instead of a
playable game. After this plan, a fresh visitor on any device lands in
a track list, taps a track, and plays — in whichever orientation they
are already holding the phone.

## In scope

- **Track index**: a committed `tracks/index.json` — a declarative
  ordered list of track ids (same id pattern the loader already
  enforces). Served alongside the track directories by the existing
  publicDir/deliverable layout; no format-version change to
  `soaptrack` itself. `validate:tracks` additionally checks that every
  listed id exists as a valid track directory and every track directory
  is listed (no orphans in either direction).
- **Track select screen** in `apps/game` (DOM overlay, mobile-first,
  large touch targets, same styling family as the existing HUD):
  - shown on load when no `?track=` parameter is present;
  - one card per track: name, author, and the player's stored best time
    (`track/storage.ts`) when one exists;
  - tapping a card starts that track by navigating to `?track=<id>`, so
    the existing boot path, e2e deep links, and reload semantics stay
    unchanged;
  - a small "tracks" button in the in-game HUD area navigates back to
    the menu (base URL);
  - fails closed: an invalid or unfetchable index shows a readable
    error, never a blank screen or a silent fallback.
- **Auto-landscape (rotated canvas) in portrait** on touch devices,
  replacing the rotate overlay:
  - a wrapper element around canvas + HUD + touch controls gets a 90°
    CSS transform with swapped dimensions when the viewport is
    portrait; DOM touch controls and their pointer events rotate with
    it for free, and the Babylon engine resizes to the swapped size;
  - orientation changes mid-game re-layout cleanly without breaking
    the fixed timestep, race timer, or pointer capture;
  - desktop and landscape behavior is unchanged; the rotate overlay
    markup is removed (MOBILE.md documents why guidance-only is not
    enough: iOS cannot lock orientation from a web page).
- **Tests**: e2e for the menu (fresh load lists both tracks, tap
  starts the track, deep link skips the menu, invalid index fails
  closed with a readable message) and for portrait play (portrait
  viewport with touch: canvas wrapper is rotated, touch driving works,
  no overlay); index checks in the validate:tracks unit suite with
  broken fixtures (missing listed track, unlisted directory).
- Docs: `MOBILE.md` (rotated-canvas behavior as implemented),
  `TRACK_FORMAT.md` (index.json sits beside packages, not inside the
  format), `DEVICE_CHECKLIST.md` rows for menu and portrait play,
  README dev-workflow note (menu vs `?track=` deep links).

## Out of scope

- audio, PWA packaging, haptics, pause menu;
- track thumbnails or previews (cards are text-only this plan);
- remembering the last played track or any implicit auto-start;
- office environment / second track content (next plan);
- changes to the `soaptrack` format or schema version;
- landscape-lock attempts via PWA manifest (known ignored on iOS).

## Human decisions required with this plan

- scope sign-off on this plan document;
- track card look approval after first build (text layout, ordering —
  expected 1 round of tweaks);
- device pass on the reference iPhone 17 Pro: portrait play feel,
  safe-area behavior while rotated (the known-risky part), and the
  deferred FPS numbers from plans 004/005.

## Acceptance criteria

- fresh load with no parameters lists test-flat and bathroom-01 with
  names and stored best times; tapping bathroom-01 plays it;
- `?track=bathroom-01` still boots straight into the game (all
  existing e2e specs pass unmodified except where they asserted the
  rotate overlay);
- a portrait touch viewport plays the game rotated: touch driving,
  respawn, and the HUD all work; rotating the device mid-run continues
  the same run;
- an index listing a missing track, or a track directory missing from
  the index, fails `validate:tracks`; a bad index at runtime shows a
  readable error;
- full suite green: lint, typecheck, unit, validate:tracks, e2e;
- manual: device pass rows filled on the iPhone 17 Pro, including the
  deferred FPS numbers.

## Implementation sequence

1. `tracks/index.json` + validate:tracks two-way check + broken
   fixtures → verify: unit suite, real tracks pass.
2. Menu overlay + storage-backed best times + navigation, `?track=`
   bypass → verify: new menu e2e; existing specs untouched.
3. "Tracks" button back to menu → verify: e2e round-trip.
4. Rotated-canvas wrapper + engine resize + overlay removal → verify:
   portrait e2e drives via touch; landscape specs unchanged.
5. Docs, checklist rows, deliverable rebuild → verify: full suite;
   owner device pass.

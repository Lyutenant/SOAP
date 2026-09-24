# Manual Device Checklist

Fill in one column per pass on the reference iPhone. Automation cannot
replace this; see `docs/technical/TESTING.md`.

Reference iPhone: iPhone 17 Pro (named 2026-07-25)

| Check                                                         | Result (date, device, notes)                                                                                                                 |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Game loads over Tailscale in Safari landscape                 | PASS 2026-07-18 — production deliverable served from the VPS                                                                                 |
| Touch: steer + throttle simultaneously with two thumbs        | PASS 2026-07-25 — iPhone 17 Pro, deliverable b78310d                                                                                         |
| Touch: brake/grip reachable without releasing steer           | PASS 2026-07-25 — iPhone 17 Pro                                                                                                              |
| Respawn and restart buttons work and don't obstruct driving   | PASS 2026-07-25 — iPhone 17 Pro                                                                                                              |
| Controls and HUD respect the notch / safe areas               | PASS 2026-07-25 — iPhone 17 Pro                                                                                                              |
| Portrait shows the rotate overlay; rotating back resumes play | PASS 2026-07-18 — works; owner wants auto-landscape, which a web page cannot force (see MOBILE.md); rotated-canvas fallback queued as polish |
| No page scroll, zoom, or text selection while driving         | PASS 2026-07-25 — pinch and double-tap both retested on iPhone 17 Pro after the gesture-guard fix; no zoom                                   |
| App switch away and back: game paused, timer did not jump     | PASS 2026-07-25 — iPhone 17 Pro                                                                                                              |
| `?debug=1` FPS on the test track (record the number)          | PASS 2026-07-25 — 60 FPS, iPhone 17 Pro                                                                                                      |
| Sustained 3-minute session: FPS stable, phone not hot         | PASS 2026-07-25 — iPhone 17 Pro                                                                                                              |
| Battery drain over a 10-minute session feels acceptable       | PASS 2026-07-25 — iPhone 17 Pro                                                                                                              |

Bathroom-01 (`?track=bathroom-01`), added with Plan 004:

| Check                                                           | Result (date, device, notes)                                                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `?debug=1` FPS on bathroom-01 (record the number)               | PASS 2026-07-25 — 60 FPS, iPhone 17 Pro                                                                                               |
| Full run reaches the towel finish; practiced lap within 1–3 min | PASS 2026-07-25 — iPhone 17 Pro, deliverable b78310d                                                                                  |
| Wet basin reads as drifty; toothpaste boost reads as faster     | PASS 2026-07-25                                                                                                                       |
| Drain swallows the soap and respawns it at cp-2                 | PASS 2026-07-25                                                                                                                       |
| Shortcut plank is rideable and falling off is recoverable       | PASS 2026-07-25                                                                                                                       |
| Layout/feel sign-off (owner)                                    | SIGNED OFF 2026-07-25 — "tested on iPhone and feel all good"; desktop pass 2026-07-24 after the readability fixes ("control is good") |

2026-07-25, after the plan 007 follow-up (surface patches rebuilt as
6 mm chamfered overlays, 0fe7f72): owner re-drove bathroom-01 on device
— "tested and feels alright".

Track menu and auto-landscape, added with Plan 006:

| Check                                                              | Result (date, device, notes)                                                                       |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Bare URL shows the track menu; tapping a card starts the track     | PASS 2026-07-25 — iPhone 17 Pro                                                                    |
| TRK button returns to the menu; best times show on the cards       | PASS 2026-07-25                                                                                    |
| Portrait: game renders rotated and is fully playable               | PASS 2026-07-25 — initial direction was upside down; flipped in 9b61c3e, confirmed right on device |
| Rotating the device mid-run continues the run cleanly              | PASS 2026-07-25 — "feels all good"                                                                 |
| Safe areas while rotated: controls not under the notch/home bar    | PASS 2026-07-25                                                                                    |
| `?debug=1` FPS numbers, test-flat and bathroom-01 (deferred twice) | 60 FPS on both, 2026-07-25 (menu had been dropping the debug flag; fixed in 7b484ad)               |

Office-01 (`?track=office-01`), added with Plan 007:

| Check                                                            | Result (date, device, notes)                                                                                          |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `?debug=1` FPS on office-01 (record the number)                  | PASS 2026-07-25 — 60 FPS, iPhone 17 Pro (desktop pass: 120 FPS on the MacBook)                                        |
| Full run reaches the drawer finish; practiced lap within 1–3 min | PASS 2026-07-25 — iPhone 17 Pro, deliverable 009b73f-dirty                                                            |
| Coffee spill reads as a slick boost; mouse pad reads as drifty   | PASS 2026-07-25                                                                                                       |
| Desk-gap fall respawns at cp-4; bridge readable in both orients  | PASS 2026-07-25                                                                                                       |
| Notebook plank is rideable; falling into the keycaps recoverable | PASS 2026-07-25                                                                                                       |
| Hairpin around the pen is driftable at speed                     | PASS 2026-07-25                                                                                                       |
| Layout/feel sign-off (owner)                                     | SIGNED OFF 2026-07-25 — MacBook desktop pass (120 FPS) and iPhone 17 Pro device pass (60 FPS), no tuning round needed |

Model B A/B prototype (`?model=b`, any track), added with Plan 008:

| Check                                                         | Result (date, device, notes)                                                                                                                                                                                   |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Launch carries the soap; no-throttle momentum flow reads well |                                                                                                                                                                                                                |
| Differential braking steers; A/D and touch zones feel right   |                                                                                                                                                                                                                |
| Wear reads: HUD %, shrinking bar, wet-vs-dry drain difference |                                                                                                                                                                                                                |
| Boost surfaces work as pads; dev pickups restore visibly      |                                                                                                                                                                                                                |
| Zero-mass respawn: stranding recovery feels fair              |                                                                                                                                                                                                                |
| A/B verdict vs Model A (owner): keep / reject / iterate       | KEEP 2026-08-15 — owner likes the consumable-soap idea; more tuning expected. Rows above reflect the stale round-1 build; rounds 1–5 were each device-tested with feedback recorded in HANDLING_EXPLORATION.md |

Portrait one-hand prototype (`?layout=portrait`, any track), added
with Plan 009 — hold the phone portrait, drive with one thumb:

| Check                                                            | Result (date, device, notes)                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game fills the portrait screen un-rotated; menu/game round-trip  |                                                                                                                                                                                                                                                   |
| One thumb: pad edge steers, pad bottom brakes, GO button boosts  |                                                                                                                                                                                                                                                   |
| Analog steer grades continuously from center seam to edge        |                                                                                                                                                                                                                                                   |
| Analog brake grades continuously top-to-bottom; wear drain reads |                                                                                                                                                                                                                                                   |
| Neutral dead zone findable by feel; GO tap never fires mid-brake |                                                                                                                                                                                                                                                   |
| Thumb dot, steer bar, and brake fill visible and tracking        |                                                                                                                                                                                                                                                   |
| Corners readable in the tall frame on bathroom-01 and office-01  |                                                                                                                                                                                                                                                   |
| Meta buttons (R/restart/TRK) reachable; safe areas respected     |                                                                                                                                                                                                                                                   |
| `?debug=1` FPS in portrait on test-flat (record the number)      |                                                                                                                                                                                                                                                   |
| Portrait verdict (owner): keep / reject / iterate                | KEEP 2026-08-15 — "portrait is the way to go." Pad feel signed off on device 2026-07-27 (round 2, two feedback passes); detail rows stay unfilled, superseded by that loop. Corner readability in the tall frame carries into the acceptance plan |

Handling feel from the first session: the current drift model reads
correctly ("fits the physics of a soap"), but the owner is considering a
different control design — see `docs/game-design/HANDLING_EXPLORATION.md`.

Default experience (bare URL — consumable soap + portrait one-hand are
the game now), added with Plan 010:

| Check                                                           | Result (date, device, notes) |
| --------------------------------------------------------------- | ---------------------------- |
| Bare URL menu → each track: launches, cruises, one thumb drives |                              |
| Landscape shows the rotate-to-portrait hint; rotating clears it |                              |
| Look-ahead camera: 90° corners readable in time on both tracks  |                              |
| Wear, boost charges, stall/zero-mass respawns read correctly    |                              |
| Meta buttons reachable; safe areas respected in portrait        |                              |
| `?debug=1` FPS in portrait, test-flat + both tracks (numbers)   |                              |
| Default-experience sign-off (owner)                             |                              |

Ship v1 (plan 011) — title → tracks → race flow, new visuals, audio,
five tracks. Carries the open plan-010 "default experience" rows.

| Check                                                                 | Result (date, device, notes) |
| --------------------------------------------------------------------- | ---------------------------- |
| Bare URL shows the title; Play → track list; cards show medal targets |                              |
| Tap-to-start gate: music + countdown audible after the tap            |                              |
| Countdown 3-2-1-GO reads; soap launches on GO                         |                              |
| HUD readable over bright scenes (timer, soap gauge, boost pips)       |                              |
| Pause button: resume / restart / tracks / settings all work           |                              |
| Results: time, new-best badge, medal, retry / next / tracks           |                              |
| Settings: quality tier change reloads; music/SFX sliders apply live   |                              |
| Skin picker: locked skins explain themselves; chosen skin in race     |                              |
| Sound: slide hiss, brake grind, boost, pickup, checkpoint, finish     |                              |
| App switch mid-race: audio stops, timer frozen, resumes cleanly       |                              |
| Visuals: shadows, reflections, bloom, foam trail — no flicker         |                              |
| `?debug=1` FPS in portrait on all five tracks (record the numbers)    |                              |
| Sustained 5-minute session: FPS stable, phone not hot                 |                              |
| Soap framed clear of the pad/boost button in portrait                 |                              |
| Each track completable by a human; medal targets feel fair            |                              |
| Ship-v1 sign-off (owner)                                              |                              |

# Manual Device Checklist

Fill in one column per pass on the reference iPhone. Automation cannot
replace this; see `docs/technical/TESTING.md`.

Reference iPhone: _to be named by the project owner_

| Check                                                         | Result (date, device, notes)                                                                                                                                                                                                     |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game loads over Tailscale in Safari landscape                 | PASS 2026-07-18 — production deliverable served from the VPS                                                                                                                                                                     |
| Touch: steer + throttle simultaneously with two thumbs        |                                                                                                                                                                                                                                  |
| Touch: brake/grip reachable without releasing steer           |                                                                                                                                                                                                                                  |
| Respawn and restart buttons work and don't obstruct driving   |                                                                                                                                                                                                                                  |
| Controls and HUD respect the notch / safe areas               |                                                                                                                                                                                                                                  |
| Portrait shows the rotate overlay; rotating back resumes play | PASS 2026-07-18 — works; owner wants auto-landscape, which a web page cannot force (see MOBILE.md); rotated-canvas fallback queued as polish                                                                                     |
| No page scroll, zoom, or text selection while driving         | PASS (pinch) 2026-07-19 — page-zoom guard works; pinch briefly zoomed the Babylon camera until camera pointer input was removed (owner chose a fully locked chase camera), confirmed fixed on device. Double-tap still to retest |
| App switch away and back: game paused, timer did not jump     |                                                                                                                                                                                                                                  |
| `?debug=1` FPS on the test track (record the number)          |                                                                                                                                                                                                                                  |
| Sustained 3-minute session: FPS stable, phone not hot         |                                                                                                                                                                                                                                  |
| Battery drain over a 10-minute session feels acceptable       |                                                                                                                                                                                                                                  |

Bathroom-01 (`?track=bathroom-01`), added with Plan 004:

| Check                                                           | Result (date, device, notes) |
| --------------------------------------------------------------- | ---------------------------- |
| `?debug=1` FPS on bathroom-01 (record the number)               |                              |
| Full run reaches the towel finish; practiced lap within 1–3 min |                              |
| Wet basin reads as drifty; toothpaste boost reads as faster     |                              |
| Drain swallows the soap and respawns it at cp-2                 |                              |
| Shortcut plank is rideable and falling off is recoverable       |                              |
| Layout/feel sign-off (owner)                                    |                              |

Handling feel from the first session: the current drift model reads
correctly ("fits the physics of a soap"), but the owner is considering a
different control design — see `docs/game-design/HANDLING_EXPLORATION.md`.

# Manual Device Checklist

Fill in one column per pass on the reference iPhone. Automation cannot
replace this; see `docs/technical/TESTING.md`.

Reference iPhone: _to be named by the project owner_

| Check                                                         | Result (date, device, notes) |
| ------------------------------------------------------------- | ---------------------------- |
| Game loads over Tailscale in Safari landscape                 |                              |
| Touch: steer + throttle simultaneously with two thumbs        |                              |
| Touch: brake/grip reachable without releasing steer           |                              |
| Respawn and restart buttons work and don't obstruct driving   |                              |
| Controls and HUD respect the notch / safe areas               |                              |
| Portrait shows the rotate overlay; rotating back resumes play |                              |
| No page scroll, zoom, or text selection while driving         |                              |
| App switch away and back: game paused, timer did not jump     |                              |
| `?debug=1` FPS on the test track (record the number)          |                              |
| Sustained 3-minute session: FPS stable, phone not hot         |                              |
| Battery drain over a 10-minute session feels acceptable       |                              |

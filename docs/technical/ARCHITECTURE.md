# Runtime architecture

## Entry points

`apps/game/src/main.ts` routes a normal visit to the desktop arcade. `?track=<id>` and `?lab=1` load the original track lab with its own markup, CSS and input system. The lab imports Havok and the GLB loader on demand. The two games share the Babylon.js engine library, physics package and schema validator. Only one runs in a page.

The website uses relative URLs and accepts subpath hosting. `pnpm standalone` builds the desktop entry separately, inlining the scripts, styles, art, fonts and third-party notices. It fails the build if assets or imports escape the file. The lab remains in the website because a local file cannot reliably fetch external track packages.

## Desktop lifecycle

1. `arcade/app.ts` creates one Babylon.js engine and title scene. It owns navigation, profile, sound, focus, graphics preferences and fullscreen state.
2. `arcade/catalog.ts` validates the built-in circuit list and defines the cups, soaps, performance tuning and unlock conditions.
3. A race loads `arcade/session.ts` and constructs its own scene. The starting grid appears after scene readiness. The countdown runs for 144 simulation ticks.
4. The session samples `Driver` at 60 Hz. `Race` advances participants, obstacles, pickups, ranks and timing. It raises discrete events for audio, particles and HUD feedback. Rendering interpolates the last two poses.
5. At the line, a short camera shot plays while the clock stays fixed. The remaining racers complete their laps in the simulation. The app awards points and saves records at the flag, before the finish animation ends. The 3D podium uses the studio scene after that shot. Leaving the results screen disposes the podium. Restarting or leaving disposes the race scene.

The engine keeps rendering the moving title room, the active race and the podium. Static menus reuse the last frame and redraw when needed. Hiding the tab or losing focus clears inputs and pauses a run. The player explicitly resumes it.

## Packages

| Area                    | Responsibility                                                                                                              |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `packages/physics`      | Fixed step, course coordinates, soap dynamics, two-body contact and the original consumable controller. No renderer or DOM. |
| `packages/track-schema` | Bounded internal recipes and the separate public manifest contract. No Babylon.js dependency.                               |
| `packages/shared`       | Small utilities used across packages.                                                                                       |
| `apps/game/src/arcade`  | Competition rules, player and opponent input, state, UI, audio, replays and local storage.                                  |
| `apps/game/src/art`     | Mesh construction, materials, lighting, camera, environment choreography and particles.                                     |
| `apps/game/src/lab.ts`  | Original package menu and Havok runner.                                                                                     |

## Persistence and errors

The versioned `soap-racer:arcade:v1` localStorage profile holds settings, best times, progress, equipped bar, the best race and championship placing in each difficulty class and at most one unfinished tour. Ghost data lives under `soap-racer:ghost:v1:<id>`. A ghost stores the soap index, a pose every 100 ms and the final pose at the interpolated time. Only the matching best time can play back. The reader bounds and checks each channel, including monotonic distance. Recordings contain no code or input events.

Each tab refreshes records before awarding a finish and before writing its profile. The game takes the best times and places, adds unseen counter increments and writes only the preferences changed in that tab. Opening Grand Prix refreshes the saved standings. A conflicting cup result preserves the other tab's saved standings and warns the player. This protects against stale saves. Simultaneous writes in separate tabs are still subject to the lack of transactions in localStorage.

At the flag the game writes the profile first, so a ghost cannot overwrite the previous saved replay if the new record fails to save. If either write fails, an alert explains what will be lost on reload. In-memory recordings use the same validation and six-minute cap as stored ghosts. Longer trials still count towards records. Circuit and package validation precede scene construction. A bad load reports the error and offers a way back. Missing WebGL or a failed application import produces a message instead of a blank canvas.

See [ADR 005](../decisions/ADR-005-desktop-arcade.md), [physics](PHYSICS.md), [track formats](TRACK_FORMAT.md) and [testing](TESTING.md).

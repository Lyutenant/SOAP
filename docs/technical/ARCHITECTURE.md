# Runtime architecture

## Entry points

`apps/game/src/main.ts` loads the game from `arcade/app.ts` and handles startup failures. The query string can enable diagnostics. It cannot select an alternate game or load files.

The website uses relative URLs and accepts subpath hosting. `pnpm standalone` builds the same entry separately, inlining the scripts, styles, art, fonts and third-party notices. It fails the build if assets or imports escape the file. The offline build is tracked at `deliverable/Soap Racer.html`. CI checks the file against the source without overwriting it.

## Lifecycle

1. `arcade/app.ts` creates one Babylon.js engine and the title scene, `art/showcase.ts`. That is the bathroom of The Plunge without its road, in a morning light of its own. It owns navigation, profile, sound, focus, graphics preferences and fullscreen state.
2. `arcade/catalog.ts` validates the built-in circuit list and defines the soaps, performance tuning, unlock conditions and the cup.
3. A race loads `arcade/session.ts` and constructs its own scene. `RoomView` in `art/kit/` shows it. It draws the road, the water, the steam, the wind, the light, the foam and the marks, moves the cameras, and takes everything else from the `Plan` of the circuit's room, such as `art/kitchen/plan.ts`. `things.ts` puts the circuit's features on the road. Taps, rollers and spills are part of the road's mesh and share its light. What moves has meshes of its own. Each soap has its own material, because each stands in different light. `arcade/rooms.ts` names a room and its things for the display and the sound, and tells the race which of them hang as a row of balls. It has no 3D code. The starting grid appears after scene readiness. The countdown runs for 144 simulation ticks.
4. The session samples `Driver` at 60 Hz. It turns keys, mouse buttons and fingers into steering, throttle, throw and boost, and decides what the brake does on the road and in the air. `Race` advances participants, obstacles, pickups, ranks and timing. It raises discrete events for audio and HUD feedback. Rendering interpolates the last two poses. A ribbon behind each soap shows the race's marks.
5. At the line, a short camera shot plays while the clock stays fixed. The remaining racers complete their laps in the simulation. The app awards points and saves records at the flag, before the finish animation ends. The podium, `art/podium.ts`, uses the title scene after that shot. Leaving the results screen disposes the podium. Leaving the race disposes its scene. A room takes a second to build, so a restart enters the same one again.

The engine keeps rendering the moving title room, the active race and the podium. Static menus reuse the last frame and redraw when needed. Hiding the tab or losing focus clears inputs and pauses a run. The player explicitly resumes it.

## Phones

The same page runs on a phone. It differs in three places:

- **Input.** The class `touch` on `body` says that the player uses a finger. It follows the latest input and shows the two sides, the brake, Boost and Recover. `app.ts` hands each finger to `Driver` by its pointer ID and follows what's under it. Race buttons act when a finger lands, because Safari may send no click while another finger is down. Sound starts when it lifts.
- **Layout.** `phone.css` lays out the menus and the race display again. It applies where a finger is the main pointer and the page is at most 500 pixels wide or high, so a desktop never uses it. The race controls are in `hud.css`, so tablets get them too.
- **Cameras.** `view.ts` has shots of its own for a phone held sideways. Any screen that's taller than wide gets upright ones, and there the width sets the lens. `showcase.ts` moves the soap to the middle for the upright menus.

Turning the phone pauses the race. A paused race is drawn again when its window changes shape.

## Packages

| Area                    | Responsibility                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `packages/physics`      | Fixed step, course coordinates, soap dynamics, marks and contact. No renderer or DOM.      |
| `packages/track-schema` | Validation of the built-in circuit recipes. No Babylon.js dependency.                      |
| `packages/shared`       | Small utilities used across packages.                                                      |
| `apps/game/src/arcade`  | Competition rules, player and opponent input, state, UI, audio, replays and local storage. |
| `apps/game/src/art`     | Mesh construction, materials, lighting, cameras and particles. `kit` serves every room.    |

## Persistence and errors

The versioned `soap-racer:arcade:v3` localStorage profile holds settings, best times, progress, equipped bar, the best race and championship placing in each difficulty class and at most one unfinished tour. Without one, the game reads the `v2` profile from v0.1.0, or else the `v1` profile from v0.0.1. It never writes to either, so an old version that is still open can't damage the new save. The reader drops times, placings and an unfinished cup of anything that isn't in the catalog. For what `retired` in `catalog.ts` lists, it keeps what counts towards soaps: which circuits had a trial, as `pastTrials`, and the medals of the two old cups. A tour stores its cup by name, so a tour from v0.1.0, which has a number, never resumes as a new cup. The first save also deletes the ghosts of the retired circuits. Ghost data lives under `soap-racer:ghost:v2:<id>`. A ghost stores the soap index, a pose every 100 ms and the final pose at the interpolated time. Only the matching best time can play back. The reader bounds and checks each channel, including monotonic distance. Recordings contain no code or input events.

Each tab refreshes records before awarding a finish and before writing its profile. The game takes the best times and places, adds unseen counter increments and writes only the preferences changed in that tab. Opening Grand Prix refreshes the saved standings. A conflicting cup result preserves the other tab's saved standings and warns the player. This protects against stale saves. Simultaneous writes in separate tabs are still subject to the lack of transactions in localStorage.

At the flag the game writes the profile first, so a ghost cannot overwrite the previous saved replay if the new record fails to save. If either write fails, an alert explains what will be lost on reload. In-memory recordings use the same validation and six-minute cap as stored ghosts. Longer trials still count towards records. Circuit validation precedes scene construction. A bad load reports the error and offers a way back. Missing WebGL or a failed application import produces a message instead of a blank canvas.

See [ADR 006](../decisions/ADR-006-desktop-release.md), [ADR 007](../decisions/ADR-007-soap-handling.md), [ADR 008](../decisions/ADR-008-coaster-circuits.md), [ADR 009](../decisions/ADR-009-real-rooms.md), which amends the other three, [ADR 010](../decisions/ADR-010-controls-and-phones.md), [physics](PHYSICS.md), [circuit format](TRACK_FORMAT.md) and [testing](TESTING.md).

# Soap Racer

Race a bar of soap through a bathroom, kitchen, office, laundry room, playroom and neon arcade. Slide early, pop a lightning bubble and roll off the purple ramps. Watch out for the ducks.

![Soap Racer main menu with Bubblegum and the rubber duck](docs/images/soap-racer.jpg)

## Play on a computer

Open **`deliverable/Soap Racer.html`** in a desktop browser with WebGL and hardware acceleration. The single file includes all six circuits, fonts, music and sound effects. It runs offline.

To build that file from source, use Node 22.12 or newer and the pnpm version declared in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm standalone
```

For development, run `pnpm dev` and visit [the local game](http://127.0.0.1:5173/). The default server listens on the local computer. Sound starts with your first key or click.

## How to race

Use the arrow keys and Enter in the menus, or click a choice. Start with **Quick Race → Bubble Bay**. Try **Chill** for a relaxed first race. The bar follows the broad curve of the track. Steer early to control the slide and keep off the rails.

| Action                  | Keyboard              | Mouse                                           |
| ----------------------- | --------------------- | ----------------------------------------------- |
| Start and accelerate    | Hold W or ↑           | Hold left button                                |
| Steer                   | A / D or ← / →        | Move left or right of center while holding left |
| Brake                   | S or ↓                | Release left to coast                           |
| Drift                   | Hold Space in a turn  | Hold right while steering                       |
| Roll in midair          | Hold Space at takeoff | Hold right at takeoff                           |
| Use a boost             | Tap Shift             | Click the wheel                                 |
| Pause or resume         | Esc or P              | Pause or Resume button                          |
| Recover / change camera | R / C                 | Camera in Settings                              |
| Look back               | Hold Q                | —                                               |
| Mute / full screen      | M / F                 | Title screen buttons                            |

- **Build speed** by releasing a blue or gold drift. Gold gives the longer burst. Hold drift on a purple ramp to roll and earn a landing boost.
- **Collect lightning bubbles** to carry up to three boosts. Blue arrows speed you up. Red rings mark obstacles and berry-colored spills slow you down.
- **Switch soaps** in the Garage. Drag the 3D bar to turn it. Bubblegum is balanced and Fresh Mint grips tighter. Finish races, hit collection goals and win cups to unlock six more.
- **Press C** to cycle between Chase, Wide and Soap Cam. The last view puts the camera right above the sunglasses. Try auto-acceleration, reduced motion or a lower rendering resolution in Settings.

![The chase camera on Bubble Bay](docs/images/bubble-bay.jpg)

| Mode       | Goal                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| Quick Race | Beat five rivals over three laps. Pick any course and one of three difficulty levels.                          |
| Grand Prix | Win the Splash Cup or Turbo Cup over three races. Come back to a saved cup between rounds.                     |
| Time Trial | Chase a personal ghost and earn bronze, silver and gold on every course. A negative split means you are ahead. |

The podium shows the first three finishers or current cup leaders. Each difficulty keeps its own best placings. A saved cup keeps its original soap and difficulty. Race times are shared across difficulties, with a separate record for Time Trial.

Best times, ghosts, unlocks, settings and cup progress stay in the current browser profile. A local file and a hosted site typically have separate saves. When storage is unavailable, the game warns you and keeps progress and ghosts in the current tab until you reload or close it. Ghosts are limited to six minutes per trial.

If you have the game open in two tabs, changing settings in an older tab preserves newer records. Both tabs share one cup save. If they advance different standings, the first saved standings take priority. Return to Grand Prix from the main menu to see the saved cup.

## Build and test

```sh
pnpm build
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm validate:tracks
pnpm --filter @soap/game exec playwright install chromium
pnpm test:e2e
pnpm deliver
```

`pnpm deliver` creates the offline HTML and a separate static website in `deliverable/soap-racer-<timestamp>-<commit>/`. Open the HTML directly or serve the website over HTTP. Its README covers the optional private VPS setup. Packaging does not deploy anything. Third-party notices ship inside the HTML and in the site's `third-party.txt`.

## Track lab

The [original track menu](http://127.0.0.1:5173/?lab=1) and `?track=<id>` links still load the Babylon.js and Havok prototype on the hosted build. The lab uses its own controls, consumable soap, portrait touch layout and validated GLB packages. Add `?debug=1` to the arcade URL or `&debug=1` to a lab URL to see diagnostics.

- `pnpm generate:test-track`, `pnpm generate:bathroom-track` and `pnpm generate:office-track` regenerate the lab assets.
- `apps/game/src/arcade/` contains the desktop game, circuit data, audio and screens. `apps/game/src/art/` builds the stylized 3D scenes.
- `packages/physics/` holds the deterministic controllers. `packages/track-schema/` validates the two data formats.
- See [product goals](docs/PRODUCT.md), [handling](docs/game-design/SOAP_HANDLING.md), [architecture](docs/technical/ARCHITECTURE.md) and [the desktop decision](docs/decisions/ADR-005-desktop-arcade.md).

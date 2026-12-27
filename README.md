# Soap Racer · v0.1.0

Race a bar of soap through a bathroom, kitchen, office, laundry room, playroom and neon arcade. Your bar has no front and no brakes. Throw it sideways to get round a bend, and mind the road: every lap leaves it soapier, faster and harder to hold. Watch out for the ducks.

**[Play in your browser](https://lyutenant.github.io/SOAP/)** on a desktop with a keyboard and mouse, or **[get Soap Racer.html](deliverable/Soap%20Racer.html)** to play offline.

1. On GitHub, open the file above and choose **Download raw file**. If you downloaded the repository ZIP, unzip it and open the `deliverable` folder.
2. Double-click **Soap Racer.html** to play offline in a desktop browser with WebGL and hardware acceleration. All six circuits, fonts, music and sound effects are inside that one file.
3. Press **Enter** twice for Quick Race on Bubble Bay. Hold **W** to start. Sound begins with your first key or click.

![Soap Racer main menu with Bubblegum and the rubber duck](docs/images/soap-racer.jpg)

## How to race

Use the arrow keys and Enter in the menus, or click a choice. Start with **Quick Race → Bubble Bay**. Try **Chill** for a relaxed first race. The bar keeps sliding the way it was going until its edge bites. Turn in early, then steer back to catch the swing.

| Action                  | Keyboard              | Mouse                                           |
| ----------------------- | --------------------- | ----------------------------------------------- |
| Start and accelerate    | Hold W or ↑           | Hold left button. Release to glide              |
| Steer                   | A / D or ← / →        | Move left or right of center while holding left |
| Throw it sideways       | Hold Space in a turn  | Hold right while steering                       |
| Roll in midair          | Hold Space at takeoff | Hold right at takeoff                           |
| Use a boost             | Tap Shift             | Click the wheel                                 |
| Pause or resume         | Esc or P              | Pause or Resume button                          |
| Recover / change camera | R / C                 | Camera in Settings                              |
| Look back               | Hold Q                | —                                               |
| Mute / full screen      | M / F                 | Title screen buttons                            |

- **Go end-on for speed and sideways to turn.** Sideways, the bar slows down and digs in, so that is also your brake. Hold Space while steering to throw it round quickly.
- **Use the soap on the road.** Every bar leaves a film that raises top speed and lowers grip. Every race starts clean and ends slippery.
- **Roll off purple ramps** by holding Space at takeoff. Landing it gives you a boost.
- **Collect lightning bubbles** to carry up to three boosts. Blue arrows speed you up. Red rings mark obstacles and berry-colored spills slow you down.
- **Switch soaps** in the Garage. Drag the 3D bar to turn it. Bubblegum is balanced and Fresh Mint grips tighter. Finish races, hit collection goals and win cups to unlock six more.
- **Press C** to cycle between Chase, Wide and Soap Cam. The last view rides just above the bar. Try auto-acceleration, reduced motion or a lower rendering resolution in Settings.

![Bubblegum sliding sideways through a bend on Bubble Bay, with film on the road](docs/images/bubble-bay.jpg)

| Mode       | Goal                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| Quick Race | Beat five rivals over three laps. Pick any course and one of three difficulty levels.                          |
| Grand Prix | Win the Splash Cup or Turbo Cup over three races. Come back to a saved cup between rounds.                     |
| Time Trial | Chase a personal ghost and earn bronze, silver and gold on every course. A negative split means you are ahead. |

The podium shows the first three finishers or current cup leaders. Each difficulty keeps its own best placings. A saved cup keeps its original soap and difficulty. Race times are shared across difficulties, with a separate record for Time Trial.

Best times, ghosts, unlocks, settings and cup progress stay in the current browser profile. A local file and a hosted site typically have separate saves. When storage is unavailable, the game warns you and keeps progress and ghosts in the current tab until you reload or close it. Ghosts are limited to six minutes per trial.

Saves from v0.0.1 carry over with their soaps, wins, cups and settings. Race times and ghosts start again, because the soap handles differently now.

If you have the game open in two tabs, changing settings in an older tab preserves newer records. Both tabs share one cup save. If they advance different standings, the first saved standings take priority. Return to Grand Prix from the main menu to see the saved cup.

## Development

Use Node 22.12 or newer and the pnpm version declared in `package.json`. From the repository root, run `pnpm install --frozen-lockfile` and `pnpm dev`. Visit [the local game](http://127.0.0.1:5173/). Append `?debug=1` to see the frame rate and rendering statistics.

The application, controls, audio and game rules live in `apps/game/src/arcade/`. The 3D scenes live in `apps/game/src/art/`. The physics and circuit validation packages are independent of the renderer. See [product goals](docs/PRODUCT.md), [handling](docs/game-design/SOAP_HANDLING.md), [architecture](docs/technical/ARCHITECTURE.md) and the decisions on [the release](docs/decisions/ADR-006-desktop-release.md) and [the handling](docs/decisions/ADR-007-soap-handling.md).

## Build and test

Run `pnpm standalone` after changes to the game or its bundled assets. Commit the regenerated [offline game](deliverable/Soap%20Racer.html) alongside the source. `pnpm standalone:check` compares the file against a fresh build in memory. The browser tests use the checked-in file directly.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm validate:tracks
pnpm build
pnpm standalone:check
pnpm --filter @soap/game exec playwright install chromium
pnpm test:e2e
```

## Hosting and releases

`pnpm build` creates a static site in `apps/game/dist/`. Every push to `main` publishes it to [GitHub Pages](https://lyutenant.github.io/SOAP/) once CI passes. To publish again by hand, run the CI workflow from the Actions tab. For an optional VPS package, `pnpm deliver` also refreshes the offline game and writes a local `deliverable/soap-racer-<timestamp>-<commit>/` directory containing deployment instructions. Serve the website over HTTP. Third-party notices ship inside the HTML and in the site's `third-party.txt`.

Git tracks one file under `deliverable/`. Version tags identify earlier releases. Site exports, previews and test output stay local. For a new release, update the workspace package versions and the application version in `apps/game/index.html`, regenerate the game, run the checks and tag the tested commit.

# Soap Racer · v0.3.0

Race a bar of soap along four kilometers of tangled road through a bathroom, a kitchen and an office. Your bar has no front and speeds up by itself. Throw it sideways to get round a bend, follow the rainbow mark of the soap ahead to pass it, and watch out for the ducks.

**[Play in your browser](https://lyutenant.github.io/SOAP/)** on a desktop or an iPhone, or **[get Soap Racer.html](deliverable/Soap%20Racer.html)** to play offline on a desktop.

1. On GitHub, open the file above and choose **Download raw file**. If you downloaded the repository ZIP, unzip it and open the `deliverable` folder.
2. Double-click **Soap Racer.html** to play offline in a desktop browser with WebGL and hardware acceleration. All three circuits, fonts, music and sound effects are inside that one file.
3. Press **Enter** twice for Quick Race on The Plunge. Press **Space** to start. Sound begins with your first key, click or tap.

![Soap Racer main menu with Bubblegum on the bath tray and two rubber ducks in the water](docs/images/soap-racer.jpg)

## How to race

Use the arrow keys and Enter in the menus, or click or tap a choice. Start with **Quick Race → The Plunge**. Try **Chill** for a relaxed first race. The bar keeps sliding the way it was going until its edge bites. Turn in early, then steer back to catch the swing.

| Action                  | Keyboard               | Mouse                                           | On a phone                           |
| ----------------------- | ---------------------- | ----------------------------------------------- | ------------------------------------ |
| Start                   | Space, Enter, W or ↑   | Click                                           | Tap                                  |
| Steer                   | A / D or ← / →         | Move left or right of center while holding left | Hold the left or right side          |
| Brake                   | Hold Space, S or ↓     | Hold right                                      | Hold the bottom of the screen        |
| Throw it sideways       | Brake while steering   | Brake while steering                            | Slide from a side down to the bottom |
| Roll in midair          | Press Space in the air | Press right in the air                          | Tap the bottom in the air            |
| Use a boost             | Tap Shift              | Click the wheel                                 | Tap Boost                            |
| Pause or resume         | Esc or P               | Pause or Resume button                          | Pause or Resume button               |
| Recover / change camera | R / C                  | Camera in Settings                              | Recover button / Camera in Settings  |
| Look back               | Hold Q                 | —                                               | —                                    |
| Mute / full screen      | M / F                  | Title screen buttons                            | Sound button on the title screen     |

Hold a phone upright or sideways. Turning it pauses the race. The game is made for an iPhone with Safari. Other phones may work, but nobody has tried them.

- **Go end-on for speed and sideways to turn.** Sideways, the bar slows down and digs in. Hold the brake to stop accelerating, and steer as well to throw the bar sideways and brake harder.
- **Follow a soap to pass it.** Every bar leaves a rainbow mark that is gone within a second. On someone else's mark you accelerate harder.
- **Roll over leaps and off ramps** by pressing the brake early in the air. Landing it gives you a boost. Until you let go and press again, it won't brake after the landing.
- **Collect lightning bubbles** to carry up to three boosts.
- **Read the room.** Taps, melted butter and paper rollers speed you up. Toothpaste, honey, coffee and tape are sticky. Go round ducks, oranges, ladles and swinging balls.
- **Switch soaps** in the Garage. Drag the 3D bar to turn it. Bubblegum is balanced and Fresh Mint grips tighter. Finish races, hit collection goals and win the cup to unlock six more.
- **Change the camera** between Chase, Wide and Soap Cam with C or in Settings. The last view rides just above the bar. Try reduced motion or a lower rendering resolution in Settings.

![Bubblegum following the rainbow mark of another soap along the kitchen worktop on Boiling Point](docs/images/boiling-point.jpg)

| Mode       | Goal                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------- |
| Quick Race | Beat five rivals over two laps. Pick any room and one of three difficulty levels.                              |
| Grand Prix | Win the Soap Cup, one race in each room. Come back to a saved cup between rounds.                              |
| Time Trial | Chase a personal ghost and earn bronze, silver and gold on every course. A negative split means you are ahead. |

The podium shows the first three finishers or current cup leaders. Each difficulty keeps its own best placings. A saved cup keeps its original soap and difficulty. Race times are shared across difficulties, with a separate record for Time Trial.

Best times, ghosts, unlocks, settings and cup progress stay in the current browser profile. A local file and a hosted site typically have separate saves. When storage is unavailable, the game warns you and keeps progress and ghosts in the current tab until you reload or close it. Ghosts are limited to six minutes per trial.

Saves from v0.0.1 and v0.1.0 carry over with their soaps, wins and settings. Race times, ghosts and cup places start again, because the old circuits are gone.

If you have the game open in two tabs, changing settings in an older tab preserves newer records. Both tabs share one cup save. If they advance different standings, the first saved standings take priority. Return to Grand Prix from the main menu to see the saved cup.

## Development

Use Node 22.12 or newer and the pnpm version declared in `package.json`. From the repository root, run `pnpm install --frozen-lockfile` and `pnpm dev`. Visit [the local game](http://127.0.0.1:5173/). Append `?debug=1` to see the frame rate and rendering statistics. To try it on a phone, run `pnpm dev --host` on a network you trust and open the address that it prints. Stop it when you're done. See [security](docs/technical/SECURITY.md).

The application, controls, audio and game rules live in `apps/game/src/arcade/`. The 3D scenes live in `apps/game/src/art/`. The physics and circuit validation packages are independent of the renderer. See [product goals](docs/PRODUCT.md), [handling](docs/game-design/SOAP_HANDLING.md), [architecture](docs/technical/ARCHITECTURE.md) and the decisions on [the release](docs/decisions/ADR-006-desktop-release.md), [the handling](docs/decisions/ADR-007-soap-handling.md), [the rooms](docs/decisions/ADR-009-real-rooms.md) and [the controls](docs/decisions/ADR-010-controls-and-phones.md).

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

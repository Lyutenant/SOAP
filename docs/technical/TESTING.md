# Testing Strategy

## Arcade release checks

Run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm validate:tracks`, `pnpm build`, `pnpm standalone:check` and `pnpm test:e2e`. Install Chromium with `pnpm --filter @soap/game exec playwright install chromium` before running the browser suite.

- Vitest covers fixed-step steering, sliding, throws, marks, rails, collisions, takeoffs, input edges, timing, all circuits, opponent behavior, medal thresholds, ghost validation, saved preferences, saves from v0.0.1 and v0.1.0 and cup scoring.
- `apps/game/src/arcade/standIn.ts` holds scripted players that press on and off keys with a reaction time. The keys go through `Driver`, so they can't do anything that a player can't. They check that doing nothing never wins or earns a medal, that harder rivals finish higher and that nobody gets stuck on a rail. They show that the rules hold, not that a race is fun. The game never imports them. `rivals.test.ts` races them on every circuit at each level and checks that following marks pays.
- Playwright enters through the public menu. It checks keyboard and mouse input, persistence, focus loss, pause, leaving a race, a save from v0.1.0, a solo grid, a race in one room after the other and a saved cup that goes on with its last round. One full trial, on a small ring instead of The Plunge, advances the browser clock in 250 ms frames. It checks the record at the flag, adaptive resolution and the reduced-motion podium and verifies the ghost after a reload. The offline test opens the checked-in HTML without network access. Another one draws the menu and a race without WebGL 2. A bookmark test checks that old URLs still open the menu.
- Two browser tests use a simulated phone. One opens the menus upright and sideways and checks that every control is at least 44 pixels, all text at least 12, and nothing is cut off or overlaps. The other races with one thumb and with two and turns the phone on the way.
- For a release, open the HTML directly in a fresh profile with networking disabled. Start a race, set a personal record, reload and check the ghost split. Complete the cup with a reload between rounds, and look at the title screen, the garage and the podium at different window shapes. Check results and unlocks.
- Open the same edition in two tabs. Finish a trial in one and press M in the older tab. Check that the time and ghost still match. `profile.test.ts` covers the quota fallback and `cup.test.ts` competing championship updates.
- `apps/game/src/art/kit/things.test.ts` drives a lap of every circuit and looks from the Chase camera at everything on the road, on a desktop and on a phone held either way, and from Wide on a phone held sideways. What slows a bar down must be in sight for 1.5 seconds, past all decks and furniture. It also checks that the models are as wide as what a bar hits. `ride.test.ts` checks what each thing does and that what moves always leaves a way past.
- `apps/game/src/art/kit/camera.test.ts` drives a lap of every circuit in Wide, Soap Cam and the rear view, on a desktop and on a phone held upright. Sideways only Wide differs. On a phone it drives Chase too. It checks that the camera stays between the road and the hoops, and level with reduced motion. `view.test.ts` drives one in Chase on each of the three screens and checks that the camera stays in the room, above the road and pointed at the bar. On a phone the bar also has to stay above the brake.
- Try Chase, Wide, Soap Cam, rear view and reduced motion. Look for blocked turns, unreadable HUD labels and misplaced scenery at different aspect ratios. Test on hardware-accelerated desktop Chromium, Firefox and WebKit.

## On an iPhone

The simulated phone is Chromium, so a release needs the real one too. Open the website in Safari, or the development server as in [the README](../../README.md#development). Add `?debug=1` for the frame rate, and turn silent mode off.

- Play each room upright with one thumb and sideways with two. Steer, brake, throw, roll, boost and recover.
- Look for a boost or a brake by accident. Hold the left edge of the screen, where Safari's swipe back starts.
- Hold and pump the brake. No magnifier comes up and no text gets selected.
- Turn the phone during the countdown and during a race. It pauses, and Resume goes on with the same race.
- Sound starts after the first tap and comes back after switching to another app.
- Open every menu, the results and the podium both ways.
- Race three times in a row. Compare with [the targets for phones](PERFORMANCE.md#phone-targets). Try Low Power Mode once.

# 019 · Fewer controls, and phones

## Status

The owner approved it on 2026-12-31, together with [ADR 010](../../decisions/ADR-010-controls-and-phones.md). Step 1 is built. The owner played it and says it "feels good". Step 2 is next: the owner tries the published website on an iPhone once step 1 is merged.

## Goal

The bar accelerates by itself, Space is the brake, and the whole game can be played on an iPhone, held upright or sideways. Desktop play stays as good as it is.

Five steps. Steps 1 to 4 each end with something to play, and the owner says whether to go on. **Merging to `main` publishes the website**, so nothing is merged without the owner's word.

## What the owner said

On 2026-12-31:

- W isn't necessary: "throughout the game I pressed it the whole time". Acceleration should be automatic, with a brake button instead.
- "What exactly does the 'Space' button do? I see it flips but not sure what's the effect."
- The game should be playable on a phone, "either horizontal or vertically holding".

About the retired mobile prototype, on an iPhone 17 Pro: the thumb pad "feels good" (2026-07-27) and "portrait is the way to go" (2026-08-15). Its plans and code are in Git history, before v0.0.1.

## What was measured

A scripted driver ran time trials on scratch copies, 28 runs for each number. The first time is a bold driver, the second a careful one. They show lap times, not whether it's fun.

| Two laps, in seconds         | The Plunge    | Boiling Point | Paper Jam     |
| ---------------------------- | ------------- | ------------- | ------------- |
| As today                     | 155.1 / 155.8 | 151.9 / 152.9 | 148.9 / 150.2 |
| Never lets go of W           | 155.1 / 155.7 | 152.2 / 152.9 | 149.4 / 149.5 |
| One button brakes and throws | 154.6 / 156.4 | 152.1 / 153.5 | 149.7 / 150.4 |

One button costs at most 0.8 s. The careful driver hits more on The Plunge with it, 3.5 things a race instead of 2.4.

| 0.8 s in a flat bend at 180 km/h | Speed after | Furthest sideways | Path turned |
| -------------------------------- | ----------- | ----------------- | ----------- |
| W and A                          | 158 km/h    | 40°               | 74°         |
| W, A and Space, as today         | 151 km/h    | 58°               | 76°         |
| A and the new Space              | 120 km/h    | 56°               | 82°         |

- **Space without steering** does nothing on the road today. With this plan the bar coasts, from 180 to about 150 km/h in half a second.
- **A roll** saves 0.4 to 1.3 s a race on Boiling Point and Paper Jam, and nothing measurable on The Plunge.
- **Holding Space for half a second after a landing** would cost 0.7 to 1.2 s a race if it braked. That's all a roll earns, so step 1 has a rule against it.

## What this plan suggests

Approving the plan approves these.

| Question                        | Suggestion                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------------- |
| Can acceleration be turned off? | No. The setting goes, so there's one way to drive on every device.                 |
| What do S and ↓ do?             | The same as Space, because people look for a brake there. Today they do nothing.   |
| What does W do?                 | It still starts the race, like ↑, Space, Enter and a click. After that, nothing.   |
| And the mouse?                  | Hold left to steer. Hold right to brake, throw and roll. Click the wheel to boost. |
| Which phones?                   | The owner's iPhone in Safari. Others may work, but nobody has tried them.          |
| When does it come out?          | After v0.2.0. Step 1 could go out by itself. Phones come as v0.3.0.                |

## What stays as it is

`packages/physics`, the rivals, the circuits, the rooms, medal times, records, ghosts and the save key. The Chase, Wide and Soap Cam views on a desktop. No new dependencies.

## 1. Two hands, fewer keys

| Space, S, ↓ or right mouse button | What happens                                                              |
| --------------------------------- | ------------------------------------------------------------------------- |
| On the road, without steering     | The bar stops accelerating and coasts.                                    |
| On the road, while steering       | It stops accelerating and swings sideways, which brakes harder and turns. |
| In the air, early enough          | It rolls, as today.                                                       |
| Still held after a landing        | Nothing, until it's let go and pressed again.                             |
| Still held from before the start  | The same. Space also starts the race, and chooses Resume after a pause.   |

- `Driver.read` in `controls.ts` learns whether the bar is in the air and turns the button into throttle and throw. It no longer needs the setting. With the mouse, steering counts from a quarter of the way, so that a pointer near the middle lets the bar straighten up.
- The setting goes from `screens.ts` and `profile.ts`. Old saves that have it still load.
- New words on the start button, in the tips and in the help. "Hold Space over the edge to roll" becomes "Press Space in the air to roll", because holding it before the edge now brakes.
- `StandIn` drives with the one button too, so that the tests drive like a player.

**Check:** the five rows of the table, with keys and with the mouse. A race without touching anything finishes last and never wins a medal. The scripted driver still earns the same medals. With the same inputs, races are the same as before to the last digit. A ghost and a save from v0.2.0 still load. **Owner plays** each room once.

The question for the owner is whether Space now feels worth pressing. If not, a stronger throw needs a plan of its own, because it changes the physics, the rivals and the medal times.

## 2. Can an iPhone run it?

No new code. The rooms have never been tried on a phone, as far as the documents say, and the 60 FPS of the old prototype came from much simpler scenes.

Once step 1 is merged and published, open [the website](https://lyutenant.github.io/SOAP/?debug=1) on the iPhone, held sideways. `?debug=1` shows the frames per second. A finger already works as the left mouse button, so it can steer.

| In each room                | Good enough to go on                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------- |
| Frames per second in a race | About 60 for most of it, with six soaps and Auto resolution                                        |
| Time until a race appears   | 10 seconds at most                                                                                 |
| Three races in a row        | Safari doesn't reload the page, and the phone isn't hot                                            |
| Light and shadows           | There. Working them out needs a feature that some phones lack, and without it the rooms look flat. |

**Owner decides** with these numbers. If the phone is too slow, stop here and make a plan for speed first. Step 1 is finished either way.

## 3. Sideways

The view already works at this shape. Text is under 9 px, the pause button is 25 px, and a finger can't brake or boost.

- **Left thumb:** a pad. Sliding sideways steers, and further means harder.
- **Right thumb:** a large Brake button, and Boost beside it.
- **Top right:** Pause, and Recover, which has no key on a phone. Looking back stays on the keyboard.
- The controls appear with the first touch and go away with the first key or mouse click. Tips and help name what the player is using.
- The map and the speed move out from under the thumbs. Menus, garage, results and settings get sizes for fingers.
- Each finger is followed by itself, so steering, braking and boosting work together. Losing focus or turning the phone lets go of everything.
- Learned from the old prototype: keep clear of the notch and the home bar, and block pinch zoom, which Safari otherwise allows. Sound may have to start when a finger lifts, because browsers don't count the touch itself.

**Check:** a browser test at 852 × 393 plays with two fingers: start, steer while braking, boost, roll, pause, recover. Every control is at least 44 px and all text at least 12 px. Desktop screens look the same as before. **Owner plays** all three rooms on the iPhone.

## 4. Upright

The camera is the hard part. Upright it sees a narrow strip, and in a test the soap slid half off the screen in the first bend.

| Chase camera             | Angle across | Road in view beside the bar |
| ------------------------ | ------------ | --------------------------- |
| Desktop, 16:10           | 78°          | 17 m                        |
| iPhone sideways          | 96°          | 23 m                        |
| iPhone upright, today    | 26°          | 5 m of 22 m                 |
| Upright with a wide lens | 47°          | 9 m                         |

- **Camera first,** before any menu. A wider lens, of about 1.5 instead of 0.94, that also follows the bar more closely from side to side. The numbers get tuned on the phone.
- **One thumb does it all,** as on the pad that the owner approved: the lowest fifth of the screen, slide sideways to steer, pull down to brake, and a Boost button above the middle.
- The menus stack in one column.
- Turning the phone in the middle of a race carries on with the same race.

**Check:** `view.test.ts` and `things.test.ts` assume a wide screen. They get the upright shape too, with the same demands: the bar stays within the middle 80% of the screen, and whatever slows it down is in sight for 1.5 seconds. The browser test of step 3 also runs at 393 × 852 and turns the phone during a race. **Owner plays** all three rooms with one hand.

If the 1.5 seconds can't be met upright, the owner chooses between a different camera and only playing sideways.

## 5. Release v0.3.0

- Formatting, lint, types, unit tests, track validation, build, offline check and browser tests.
- Play on a desktop again, in Chrome, Firefox and Safari. Regenerate `deliverable/Soap Racer.html`.
- Each step updates the documents that it makes wrong. By now these are current: `README.md`, `AGENTS.md`, `apps/game/AGENTS.md`, `PRODUCT.md`, `OVERVIEW.md`, `CORE_GAMEPLAY.md`, `SOAP_HANDLING.md`, `ARCHITECTURE.md`, `PERFORMANCE.md` with a target for phones, `SECURITY.md` and `TESTING.md` with a list for the iPhone.

**Owner approves** the release.

## Risks

| Risk                                         | What the plan does                                                                       |
| -------------------------------------------- | ---------------------------------------------------------------------------------------- |
| The iPhone is too slow for the rooms         | Step 2 finds out before any phone work, and step 1 is worth having by itself.            |
| Upright shows too little of the road         | Step 4 starts with the camera and has a way out.                                         |
| Braking and throwing on one button annoys    | The owner plays step 1 first. A separate brake is a small change to `controls.ts`.       |
| Boosting upright takes the thumb off the pad | The old prototype had the same layout. The owner judges it again at these higher speeds. |
| Phone screens break the desktop's            | Desktop screens are compared before and after steps 3 and 4.                             |

## Not included

A stronger throw or any other change to the physics, steering by tilting, vibration, installing it as an app, app stores, using a phone as a remote control, and a promise for Android.

# 019 · Fewer controls, and phones

## Status

The owner approved it on 2026-12-31, together with [ADR 010](../../decisions/ADR-010-controls-and-phones.md). Step 1 is built and merged. The owner played it and says it "feels good". Step 2 is done: races run smoothly on the owner's iPhone. On the same day the owner approved a first version of steps 3 and 4, with measured details. The owner played step 3 on 2027-01-01 and asked for other controls, larger menus upright and a camera that is further back. Steps 3 and 4 are now built that way, and the documents say so. Step 5 is built and waits for the owner to merge it.

## Goal

The bar accelerates by itself, Space is the brake, and the whole game can be played on an iPhone, held upright or sideways. Desktop play stays as good as it is.

Five steps. Steps 1 to 4 each end with something to play, and the owner says whether to go on. **Merging to `main` publishes the website**, so nothing is merged without the owner's word.

## What the owner said

On 2026-12-31:

- W isn't necessary: "throughout the game I pressed it the whole time". Acceleration should be automatic, with a brake button instead.
- "What exactly does the 'Space' button do? I see it flips but not sure what's the effect."
- The game should be playable on a phone, "either horizontal or vertically holding".

After trying the published game on an iPhone, the same day:

- A finger steers, "but that's it".
- "The UI is not automatically adjusted to scale for the iPhone screen, either horizontal or portrait. For example, the menu feels too small."
- "The camera zoom and track is not ideal for play on the phone" either. Sideways it's too close.
- Sideways comes first. New versions are tried from the owner's computer over Wi-Fi, so that nothing is published until it's good.

After playing step 3, on 2027-01-01:

- "I don't like this specific steer controller. It is better that just tap on the left/right side of the screen to steer, and bottom of screen to break. Maybe just a boost button close to right thumb, since when in portrait mode one is play with right hand only."
- The menus are still too small upright: the three tracks "are just tiny on my screen. Same with the pause menu during race."
- "The camera might still be a little too close."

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

**Result:** the owner says the races run smoothly, and goes on with the phone.

## 3. Sideways

### Controls

The same upright and sideways. The first version had a pad for the left thumb that steered by sliding, and a Brake button. The owner didn't like it.

- **Steering:** hold the left or the right half of the screen. It steers as fully as a key does.
- **Brake:** hold the lowest fifth of the screen, anywhere across.
- **Both with one thumb:** a finger that slides from a side down to the brake goes on steering, which throws the bar. One that lands on the brake only brakes.
- **Boost:** a button near the right thumb, just above the brake. Sideways it's further in, so that steering to the right doesn't spend a boost. Upright it's in the corner, where it doesn't cover the soap on the owner's iPhone.
- **Top right:** Pause, and Recover, which has no key on a phone. Looking back stays on the keyboard.
- The controls appear with the first touch and go away with the first key or mouse click. Tips and help name what the player is using.
- Each finger is followed by itself, so steering, braking and boosting work together. Race buttons act when the finger lands, because Safari may send no click while another finger is down.
- Turning the phone pauses a race, and Resume goes on with it. On the starting grid only the layout changes.
- Sound starts when a finger lifts. Safari doesn't count the touch itself.

### Screens

A style sheet for phones, `phone.css`, with a base size of 16 px instead of 7.7. It only applies where a finger is the main pointer and the page is at most 500 px high or wide, so a desktop can't change. Everything fits in the 352 px that Safari leaves, and only How to play scrolls.

### Camera

| Chase, sideways on the owner's iPhone             | The desktop's | First version | Now    |
| ------------------------------------------------- | ------------- | ------------- | ------ |
| From the camera to the bar                        | 10.5 m        | 11.8 m        | 13.7 m |
| Width of the bar                                  | 91 px         | 68 px         | 58 px  |
| Share of the time that it reaches the brake       | 91%           | 28%           | 0.5%   |
| Angle across, without the strips beside the notch | 95°           | 106°          | 106°   |

The first version also sees further down the road than the desktop's. Standing even further back shows hardly any more of it, because bends and crests hide the rest. Only a wider lens would, and it stretches things at the left and right edges. Much further back isn't possible without flying through the starting lights. Settings has the Wide camera for a bar of 48 px.

**Check:** the camera tests also run at a phone's shape, with the same demands, and the bar stays above the brake. One browser test opens every menu at 756 × 352, which is what Safari leaves: every control is at least 44 px, all text at least 12 px, and nothing is cut off or overlaps. Another one races with one thumb and with two. Desktop screens and the desktop camera are the same as before. Look at the race display in WebKit too, which is the engine of Safari. It drew a solid square in the middle of the screen that Chromium didn't. **Owner plays** all three rooms on the iPhone.

## 4. Upright

- **Camera.** A screen taller than wide gets its own shots, and its lens always shows 64° across. This holds for a desktop window of that shape too, where the bar used to leave the screen.

| Upright on the owner's iPhone                     | The desktop's | Now      | Wide now |
| ------------------------------------------------- | ------------- | -------- | -------- |
| From the camera to the bar                        | 10.5 m        | 15.1 m   | 17.4 m   |
| Share of the width that the bar fills             | 44%           | 15%      | 13%      |
| Furthest the bar gets to the side (1 is the edge) | 1.57          | 0.74     | 0.71     |
| Things on the road seen in time                   | 10 of 38      | 38 of 38 | 37 of 38 |

- **One thumb does it all,** with the controls of step 3.
- **Menus** stack in one column and fill the width, with the soap in the middle. The base size follows the width, 17 px on the owner's iPhone. The three tracks are one below the other, and the buttons of the pause menu are 68 px high.
- Turning the phone in the middle of a race carries on with the same race, after a pause.

**Check:** the camera tests run upright too: the bar stays within the middle 80% of the screen, and whatever slows it down is in sight for 1.5 seconds. The browser tests of step 3 also run at 402 × 681 and turn the phone during a race. **Owner plays** all three rooms with one hand.

## 5. Release v0.3.0

- Formatting, lint, types, unit tests, track validation, build, offline check and browser tests.
- Play on a desktop again, in Chrome, Firefox and Safari. Regenerate `deliverable/Soap Racer.html`.
- Go through the iPhone list in `TESTING.md`. The documents are current. Only the version number in `README.md` and the paragraph on releases in `PRODUCT.md` change.

**Owner approves** the release.

**Built.** The version is 0.3.0 and the offline game is rebuilt. Every menu on a desktop looks the same as in the published game, to the last pixel. The start of a race does too, apart from a few pixels that hardly differ.

**Not done:** it hasn't run in Firefox, and the iPhone list in `TESTING.md` needs the owner's phone.

## Risks

| Risk                                          | What the plan does                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| The iPhone is too slow for the rooms          | Step 2 finds out before any phone work, and step 1 is worth having by itself.      |
| Upright shows too little of the road          | Measured: the new Chase view shows things as early as on a desktop.                |
| Braking and throwing on one button annoys     | The owner plays step 1 first. A separate brake is a small change to `controls.ts`. |
| Boosting upright takes the thumb off the side | It's a quick tap, and a straight is the best place for it. The owner judges it.    |
| Phone screens break the desktop's             | Desktop screens are compared before and after steps 3 and 4.                       |

## Not included

A stronger throw or any other change to the physics, steering by tilting, vibration, installing it as an app, app stores, using a phone as a remote control, and a promise for Android.

# Mobile Requirements

## Primary device

iPhone Safari in portrait orientation, played one-handed.

## Controls

One thumb drives everything through the analog pad (bottom fifth of
the screen, 20dvh):

- horizontal distance from the center seam = steer: a 7% dead zone
  at the seam, then the expo curve `(1-k)·x + k·x³` (k = 0.55) — fine
  near the center, full lock at the edge. Steering never brakes;
- depth below the top 15% glide band = brake, rising linearly to full
  at the bottom (the physics makes light braking gentle and full
  braking hard and bar-costly);
- center-top is the neutral dead zone, with the boost GO button sitting
  on top of the pad so hard-braking can never fat-thumb a charge away;
- pad contract (`apps/game/src/input.ts`): `resolvePadPosition(xNorm,
yNorm)` → `{ steer, brake }`; `BRAKE_DEAD_ZONE` (0.15) is exported
  for the pad's glide-line CSS;
- a translucent dot follows the thumb; live fill bars show the
  commanded steer/brake forces (`--steer`/`--brake` custom properties
  set by `PlayerInput`);
- meta controls (pause, respawn, restart, track list) are small
  buttons top-right; pause opens a menu (resume, restart, tracks,
  settings);
- no hover dependency, no precision gestures.

## Game flow (plan 011)

- Bare URL: title screen → Play → track list (`/#tracks`) with best
  times, medal targets, the soap-skin picker and settings.
- A track opens behind a "Tap to start" gate: iOS only lets Web Audio
  start inside a user gesture, and the page load that starts a track is
  not one. The tap unlocks audio, then the 3-2-1 countdown runs.
  `?countdown=0` skips gate and countdown (tests).
- First run shows a one-time controls hint over the pad; the first
  input dismisses it.
- Finishing shows results (time, delta to best, medal, unlocks).

## Screen behavior

- use safe-area insets;
- support dynamic viewport height;
- prevent accidental page scrolling during gameplay;
- in landscape on a touch device, show a dimmed "rotate to portrait"
  hint (`#rotate-overlay`, CSS orientation media query). It never
  blocks input; play resumes the moment the phone rotates back.
  (History: plans 001–009 targeted landscape, and plan 006 rendered
  the game rotated 90° in portrait; plan 010 made portrait the real
  orientation and removed the rotated-canvas path.)

Platform facts learned on device (2026-07-18):

- iOS Safari cannot be forced into landscape from a web page:
  `screen.orientation.lock()` is unsupported and the PWA manifest
  `orientation` member is ignored. Rendering rotated (above) is the
  only stronger option than guidance.
- iOS Safari ignores `user-scalable=no` and ignores `touch-action` for
  pinch zoom specifically; pinch must be blocked by cancelling WebKit's
  `gesturestart`/`gesturechange` events (see `apps/game/src/preventZoom.ts`).
  `touch-action: none/manipulation` does suppress double-tap zoom on
  iOS 13+. A zoomed page with `touch-action: none` offers the player no
  way to zoom back out, so zoom must be prevented, not tolerated.

## Audio

- initialize audio only after user interaction;
- handle app switching and background suspension;
- pause safely when the document becomes hidden.

## Performance

- adaptive render resolution;
- compressed textures;
- limited real-time shadows;
- no large asset burst during active racing;
- avoid memory-heavy scene duplication.

## Recovery

When Safari suspends or reloads:

- save current settings;
- preserve unlocked content;
- preserve best times;
- resume from menu rather than corrupted race state.

# Mobile Requirements

## Primary device

iPhone Safari in landscape orientation.

## Controls

- multitouch;
- large touch targets;
- no hover dependency;
- no precision gestures;
- support simultaneous steering and action input.

## Screen behavior

- use safe-area insets;
- support dynamic viewport height;
- prevent accidental page scrolling during gameplay;
- in portrait, render the game rotated instead of blocking play
  (implemented with plan 006: `#game-root` gets a 90° CSS transform
  with swapped dimensions on portrait touch viewports; the transform
  makes it the containing block for the fixed-position HUD and touch
  controls, so they rotate along. The track menu is a normal page and
  never rotates. Known caveat: `env(safe-area-inset-*)` values do not
  rotate with the content).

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

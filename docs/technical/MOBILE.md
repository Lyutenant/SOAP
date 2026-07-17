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
- provide orientation guidance when portrait mode is used.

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

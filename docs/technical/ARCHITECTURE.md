# Runtime Architecture

## High-level flow

```text
Input
  ↓
Soap Controller
  ↓
Physics World
  ↓
Game State
  ↓
Renderer / Camera / Audio / UI
```

## Major subsystems

### Game application

Responsibilities:

- startup;
- scene lifecycle;
- race state;
- input routing;
- UI;
- persistence;
- loading screens.

### Rendering

Responsibilities:

- Babylon.js scene;
- camera;
- lighting;
- materials;
- visual effects;
- debug overlays.

### Physics

Responsibilities:

- Havok world;
- rigid bodies;
- colliders;
- fixed timestep;
- soap controller;
- surface interaction;
- collision events.

### Track system

Responsibilities:

- package loading;
- schema validation;
- asset resolution;
- scene instantiation;
- route and checkpoint setup;
- hazard setup.

### AI map-generation application

Responsibilities:

- image or video ingestion;
- scene analysis;
- prefab matching;
- route proposal;
- validation;
- export.

## Package boundaries

Planned packages:

```text
apps/game
apps/track-editor
apps/map-generator
packages/physics
packages/track-schema
packages/shared
```

Rules:

- `packages/physics` must not depend on rendering UI.
- `packages/track-schema` must not depend on Babylon.js.
- `apps/game` composes subsystems.
- Shared types belong in `packages/shared` only when genuinely cross-cutting.

## Simulation loop

- Physics uses a fixed timestep.
- Rendering uses requestAnimationFrame.
- Rendering interpolates between physics states where needed.
- Game logic must not use render-frame delta for physical outcomes.

## Persistence

MVP:

- IndexedDB or localStorage for settings and best times.

Later:

- server API for shared tracks and leaderboards.

## Error handling

A track load must fail safely with:

- human-readable error;
- JSON path when possible;
- no partial execution;
- no arbitrary external script execution.

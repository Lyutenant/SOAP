# Prefab Library

## Purpose

The prefab library converts recognized everyday objects into predictable game-ready assets.

## Initial prefabs

- coffee mug;
- keyboard;
- mouse;
- cable;
- notebook;
- pencil;
- stapler;
- toothbrush;
- toothpaste tube;
- sponge;
- plate;
- fork;
- towel;
- soap dish.

## Prefab contents

Each prefab defines:

- identifier;
- visual GLB;
- collision preset;
- default dimensions;
- gameplay tags;
- supported body types;
- supported behaviors;
- material variants.

## Example tags

- obstacle;
- ramp;
- tunnel;
- moving hazard;
- spill source;
- shortcut landmark;
- guardrail;
- breakable-later.

## AI matching

The AI should select the closest safe prefab and adjust:

- position;
- rotation;
- uniform scale within allowed bounds;
- gameplay role.

It should not invent unsupported collider logic.

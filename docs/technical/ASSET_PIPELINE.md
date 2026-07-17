# Asset Pipeline

## Formats

Preferred:

- GLB for 3D assets;
- WebP or compressed GPU textures where supported;
- OGG/MP3/AAC as browser-compatible audio options.

## Asset categories

- environment meshes;
- soap models;
- prefabs;
- collision meshes;
- textures;
- audio;
- thumbnails.

## Rules

- visual and collision geometry are separate;
- reusable household objects should become prefabs;
- prefabs include collider metadata and gameplay tags;
- large textures require justification;
- use consistent world scale;
- record attribution and license information for third-party assets.

## Prefab metadata

A prefab should define:

- identifier;
- visual asset;
- collider preset;
- default scale;
- body type;
- mass where relevant;
- gameplay tags;
- supported hazard behaviors.

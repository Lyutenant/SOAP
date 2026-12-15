# Asset Pipeline

## Desktop arcade

The soap, costumes, shelves, props, gates, animated scenery and ribbons are authored in TypeScript in `apps/game/src/art/`. `Sculpt` combines indexed shapes into spatial batches with a shared vertex format. Vertex RGB is the base color. Alpha selects a material finish. The room-specific road shader uses track UV coordinates, so changes to the surface never affect collision or grip.

Run `pnpm dev` and, in another terminal at the repository root, `node apps/game/scripts/photos.mjs` to regenerate the six course cards from the renderer. This needs the Playwright Chromium install. The optional `--sheet` flag produces local scouting sheets in `deliverable/.work/`.

The audio director synthesizes the score and effects using Web Audio after a gesture. Fontsource packages provide Luckiest Guy, Lilita One and Nunito Sans. The build reads third-party notices from the installed packages.

---

# Track lab asset pipeline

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

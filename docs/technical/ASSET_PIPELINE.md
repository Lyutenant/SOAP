# Asset Pipeline

## Desktop arcade

The soap, costumes, shelves, props, gates, animated scenery and ribbons are authored in TypeScript in `apps/game/src/art/`. `Sculpt` combines indexed shapes into spatial batches with a shared vertex format. Vertex RGB is the base color. Alpha selects a material finish. The room-specific road shader uses track UV coordinates, so changes to the surface never affect collision or grip.

Run `pnpm dev` and, in another terminal at the repository root, `node apps/game/scripts/photos.mjs` to regenerate the six course cards from the renderer. This needs the Playwright Chromium install. The optional `--sheet` flag produces local scouting sheets in `deliverable/.work/`.

The audio director synthesizes the score and effects using Web Audio after a gesture. Fontsource packages provide Luckiest Guy, Lilita One and Nunito Sans. The build reads third-party notices from the installed packages.

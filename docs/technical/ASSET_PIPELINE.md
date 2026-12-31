# Asset Pipeline

## Desktop arcade

The soap, the rooms with their furniture, the road and what's on it are authored in TypeScript in `apps/game/src/art/`. `Sculpt` combines indexed shapes into spatial batches with a shared vertex format. Vertex RGB is the base color. Alpha selects a material finish. The road's shader uses track UV coordinates, so changes to the surface never affect collision or grip. The light in a room is worked out on the graphics card while it's built, and stored at the corners of the shapes.

Run `pnpm dev` and, in another terminal at the repository root, `node apps/game/scripts/photos.mjs` to regenerate the course cards from the renderer. Name circuits by id to leave the others alone. This needs the Playwright Chromium install. The optional `--sheet` flag produces local scouting sheets in `deliverable/.work/`.

The audio director synthesizes the score and effects using Web Audio after a gesture. Fontsource packages provide Luckiest Guy, Lilita One and Nunito Sans. The build reads third-party notices from the installed packages.

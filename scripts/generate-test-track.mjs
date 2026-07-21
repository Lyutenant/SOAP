/**
 * Generates tracks/test-flat/{visual,collision}.glb: a flat floor with side
 * and end walls, built from boxes. Deterministic; rerun after changing the
 * layout and commit the result. Usage: pnpm generate:test-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  "test-flat",
);

const BOXES = [
  // name, size [w,h,d], center [x,y,z], color [r,g,b]
  ["floor", [4, 0.1, 13], [0, -0.05, 5.5], [0.72, 0.76, 0.8]],
  ["wall-left", [0.1, 0.2, 13], [-2.05, 0.1, 5.5], [0.85, 0.7, 0.5]],
  ["wall-right", [0.1, 0.2, 13], [2.05, 0.1, 5.5], [0.85, 0.7, 0.5]],
  ["wall-near", [4.2, 0.2, 0.1], [0, 0.1, -1.05], [0.85, 0.7, 0.5]],
  ["wall-far", [4.2, 0.2, 0.1], [0, 0.1, 12.05], [0.85, 0.7, 0.5]],
];

const parts = BOXES.map(([name, size, center, color]) => ({
  name,
  kind: "box",
  size,
  center,
  color,
}));

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "visual.glb"),
  await buildGlb(parts, { withMaterials: true }),
);
writeFileSync(
  join(outDir, "collision.glb"),
  await buildGlb(parts, { withMaterials: false }),
);
console.log(`wrote visual.glb and collision.glb to ${outDir}`);

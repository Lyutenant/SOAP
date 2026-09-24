/**
 * Generates tracks/bathroom-01/{visual,collision}.glb: "Sink Run", the
 * first bathroom track (docs/plans/004-first-bathroom-track.md).
 * Point-to-point: soap dish start → counter straight (toothpaste dab, wet
 * patch) → sink basin descent with drain hazard → toothbrush ramp with a
 * shortcut plank → toothpaste straight → towel-pit finish.
 *
 * All layout constants live in this file; track.json (hand-authored)
 * mirrors the checkpoint/respawn/centerline numbers derived here.
 * Deterministic; rerun after changes and commit the result.
 * Usage: pnpm generate:bathroom-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  "bathroom-01",
);

// Track cross-section
const W = 1.4; // floor width
const FLOOR_T = 0.1; // floor thickness
const WALL_T = 0.1;
const WALL_H = 0.45; // wall box height; embedded 0.1 into the floor

// Palette: authored color + visual material preset (TRACK_FORMAT.md).
const COUNTER = { color: [0.86, 0.82, 0.76], material: "marble" };
const TILE = { color: [0.38, 0.7, 0.74], material: "tile" };
const WET = { color: [0.55, 0.72, 0.92], material: "porcelain" };
const MINT = { color: [0.55, 0.9, 0.7], material: "gel" };
const CORAL = { color: [0.9, 0.45, 0.35], material: "plastic" };
const DISH = { color: [0.8, 0.85, 0.92], material: "porcelain" };
const DRAIN = { color: [0.35, 0.35, 0.4], material: "metal" };
const SHAFT = { color: [0.12, 0.12, 0.15], material: "rubber" };
const TOWEL = { color: [0.95, 0.8, 0.85], material: "fabric" };
const CHROME = { color: [0.78, 0.8, 0.84], material: "chrome" };
const MIRROR = { color: [0.85, 0.9, 0.95], material: "mirror" };
const TUBE = { color: [0.9, 0.92, 0.95], material: "plastic" };

const parts = [];
const box = (name, size, center, color, extra = {}) =>
  parts.push({ name, kind: "box", size, center, color, ...extra });
const wedge = (name, size, center, color, rotationDeg) =>
  parts.push({ name, kind: "wedge", size, center, color, rotationDeg });

const deg = (rad) => (rad * 180) / Math.PI;

/** Floor segment along +Z travel; y0/y1 are the top heights at z0/z1. */
function floorZ(name, color, x, z0, z1, y0, y1, width = W) {
  const length = z1 - z0;
  const pitch = deg(Math.atan((y0 - y1) / length)); // positive descends toward +Z
  box(
    name,
    [width, FLOOR_T, length],
    [x, (y0 + y1) / 2 - FLOOR_T / 2, (z0 + z1) / 2],
    color,
    { rotationDeg: [pitch, 0, 0] },
  );
}

/** Floor segment along -X travel (x0 > x1); y0/y1 are tops at x0/x1. */
function floorX(name, color, z, x0, x1, y0, y1, width = W) {
  const length = x0 - x1;
  const pitch = deg(Math.atan((y0 - y1) / length));
  box(
    name,
    [width, FLOOR_T, length],
    [(x0 + x1) / 2, (y0 + y1) / 2 - FLOOR_T / 2, z],
    color,
    { rotationDeg: [pitch, -90, 0] },
  );
}

/** Side-wall pair for a Z-leg segment, pitched with the floor. */
function wallsZ(name, x, z0, z1, y0, y1, width = W) {
  const length = z1 - z0 + 0.2; // slight overlap hides seams
  const pitch = deg(Math.atan((y0 - y1) / (z1 - z0)));
  const yCenter = (y0 + y1) / 2 + WALL_H / 2 - 0.1;
  for (const [suffix, side] of [
    ["l", -1],
    ["r", 1],
  ]) {
    box(
      `${name}-wall-${suffix}`,
      [WALL_T, WALL_H, length],
      [x + side * (width / 2 + WALL_T / 2), yCenter, (z0 + z1) / 2],
      TILE,
      { rotationDeg: [pitch, 0, 0] },
    );
  }
}

/** Side-wall pair for an X-leg segment (x0 > x1), pitched with the floor. */
function wallsX(name, z, x0, x1, y0, y1, width = W) {
  const length = x0 - x1 + 0.2;
  const pitch = deg(Math.atan((y0 - y1) / (x0 - x1)));
  for (const [suffix, side] of [
    ["near", -1],
    ["far", 1],
  ]) {
    box(
      `${name}-wall-${suffix}`,
      [WALL_T, WALL_H, length],
      [
        (x0 + x1) / 2,
        (y0 + y1) / 2 + WALL_H / 2 - 0.1,
        z + side * (width / 2 + WALL_T / 2),
      ],
      TILE,
      { rotationDeg: [pitch, -90, 0] },
    );
  }
}

/**
 * Thin surface patch laid over a continuous floor: the slab protrudes
 * 6 mm and is chamfered by feathered wedge lips overlapping slab and
 * floor. Flush floor *segments* are not used for surface patches: the
 * rotated boxes meet with a ~0.2 mm crevice (they shorten by cos of
 * the pitch) whose exposed edge gives the soap lateral ghost-collision
 * kicks — found as an intermittent full stall at the office-01 segment
 * seam (plan 007) and shared by this construction until migrated.
 */
function surfaceOverlay(
  name,
  lipPrefix,
  color,
  x,
  z0,
  z1,
  topFn,
  dir,
  width = W,
) {
  const pitch = deg(Math.atan((topFn(z0) - topFn(z1)) / (z1 - z0)));
  const RISE = 0.006; // slab top above the floor
  const LIP = 0.25; // lip length
  const OV = 0.05; // lip overlap into the slab
  floorZ(name, color, x, z0, z1, topFn(z0) + RISE, topFn(z1) + RISE);
  // Every exposed joint, in travel order (`dir`): floor → lip feather
  // tip buried 1 mm in the floor → up the lip → 1 mm step DOWN onto the
  // slab → slab → 1 mm step DOWN onto the exit lip (its tall end rides
  // over the buried slab edge) → down to a buried feather tip → floor.
  const lip = (suffix, zc, height, rotationDeg) =>
    wedge(
      `${lipPrefix}-${suffix}`,
      [width, height, LIP],
      [x, topFn(zc) - 0.001 + height / 2, zc],
      color,
      rotationDeg,
    );
  const lowLip = (suffix, height) =>
    lip(suffix, z0 + OV - LIP / 2, height, [pitch, 0, 0]);
  const highLip = (suffix, height) =>
    lip(suffix, z1 - OV + LIP / 2, height, [-pitch, 180, 0]);
  if (dir > 0) {
    lowLip("in", RISE + 0.002);
    highLip("out", RISE);
  } else {
    highLip("in", RISE + 0.002);
    lowLip("out", RISE);
  }
}

// ---------------------------------------------------------------- soap dish
// Raised dish (top 1.85) with a wedge ramp down to the counter (top 1.6).
box("dish-floor", [1.8, FLOOR_T, 2.6], [0, 1.8, 2.0], DISH);
box("dish-rim-left", [0.1, WALL_H, 2.6], [-0.95, 1.975, 2.0], DISH);
box("dish-rim-right", [0.1, WALL_H, 2.6], [0.95, 1.975, 2.0], DISH);
box("dish-rim-back", [2.0, WALL_H, 0.1], [0, 1.975, 0.65], DISH);
// Tall side toward the dish, sloping down to the counter at z = 4.9.
wedge("dish-exit", [1.4, 0.25, 1.6], [0, 1.725, 4.1], DISH, [0, 180, 0]);

// --------------------------------------------------- leg 1: counter straight
// x = 0, z 4.9 → 45.8, top 1.6 → 1.2 (uniform grade). One continuous
// floor box (see surfaceOverlay): the toothpaste dab and wet patch are
// chamfered overlays on top.
const L1_Z0 = 4.9;
const L1_Z1 = 45.8;
const L1_Y0 = 1.6;
const L1_Y1 = 1.2;
const l1Top = (z) => L1_Y0 + ((L1_Y1 - L1_Y0) * (z - L1_Z0)) / (L1_Z1 - L1_Z0);
floorZ("counter", COUNTER, 0, L1_Z0, L1_Z1, L1_Y0, L1_Y1);
wallsZ("counter", 0, L1_Z0, L1_Z1, L1_Y0, L1_Y1);
surfaceOverlay("start-dab", "dab-lip", MINT, 0, 9.0, 13.0, l1Top, 1);
surfaceOverlay("start-wet-patch", "wet-lip", WET, 0, 18.0, 21.0, l1Top, 1);

// ------------------------------------------------------------ corner 1 pad
// Flat pad (top 1.2) turning the route from +Z onto -X.
box("corner-1", [3.0, FLOOR_T, W], [-0.8, 1.15, 46.5], COUNTER);
box("corner-1-wall-far", [3.2, WALL_H, WALL_T], [-0.8, 1.325, 47.25], TILE);
box("corner-1-wall-end", [WALL_T, WALL_H, 1.6], [0.75, 1.325, 46.5], TILE);
box("corner-1-wall-near", [1.7, WALL_H, WALL_T], [-1.5, 1.325, 45.75], TILE);

// ------------------------------------------------------- leg 2: sink basin
// z = 46.5, x -2.3 → -43.3. Flat approach, wet descent, wet basin floor
// with the drain hazard, toothbrush ramp back up, flat crest.
floorX("basin-approach", COUNTER, 46.5, -2.3, -8.0, 1.2, 1.2);
wallsX("approach", 46.5, -2.3, -8.0, 1.2, 1.2);
floorX("basin-ramp-down", WET, 46.5, -8.0, -20.0, 1.2, 0.7);
wallsX("ramp-down", 46.5, -8.0, -20.0, 1.2, 0.7);

// Basin floor around the drain hole (hole x -26.35..-25.65, z 45.8..46.5).
floorX("basin-floor-e", WET, 46.5, -20.0, -25.65, 0.7, 0.7);
floorX("basin-floor-w", WET, 46.5, -26.35, -32.0, 0.7, 0.7);
box("basin-floor-n", [0.7, FLOOR_T, 0.7], [-26.0, 0.65, 46.85], WET);
wallsX("basin", 46.5, -20.0, -32.0, 0.7, 0.7);

// Drain: funnel lips hang into the hole (outer edge flush with the floor,
// inner edge 0.15 lower), and an open-bottomed shaft drops the soap below
// failHeight. The hole hugs the near wall: the fast inside line.
wedge(
  "drain-funnel-e",
  [0.7, 0.15, 0.18],
  [-25.74, 0.625, 46.15],
  DRAIN,
  [0, 90, 0],
);
wedge(
  "drain-funnel-w",
  [0.7, 0.15, 0.18],
  [-26.26, 0.625, 46.15],
  DRAIN,
  [0, -90, 0],
);
wedge(
  "drain-funnel-n",
  [0.7, 0.15, 0.18],
  [-26.0, 0.625, 46.41],
  DRAIN,
  [0, 0, 0],
);
box("drain-shaft-e", [0.06, 3.3, 0.7], [-25.68, -0.95, 46.15], SHAFT);
box("drain-shaft-w", [0.06, 3.3, 0.7], [-26.32, -0.95, 46.15], SHAFT);
box("drain-shaft-n", [0.76, 3.3, 0.06], [-26.0, -0.95, 46.53], SHAFT);
box("drain-shaft-s", [0.76, 3.3, 0.06], [-26.0, -0.95, 45.77], SHAFT);

floorX("toothbrush-ramp", CORAL, 46.5, -32.0, -41.0, 0.7, 1.3);
wallsX("ramp-up", 46.5, -32.0, -41.0, 0.7, 1.3);
floorX("crest", COUNTER, 46.5, -41.0, -43.3, 1.3, 1.3);

// Shortcut: narrow toothpaste plank bridging the basin near the far wall,
// flush with the approach (1.2) and the crest (1.3). Falling off lands on
// the wet basin floor — recoverable.
floorX("shortcut-plank", MINT, 46.9, -8.0, -41.0, 1.2, 1.3, 0.35);

// ------------------------------------------------------------ corner 2 pad
box("corner-2", [W, FLOOR_T, 3.4], [-44.0, 1.25, 45.5], COUNTER);
box("crest-wall-near", [2.45, WALL_H, WALL_T], [-42.125, 1.425, 45.75], TILE);
box("corner-2-wall-far", [3.85, WALL_H, WALL_T], [-42.875, 1.425, 47.25], TILE);
box("corner-2-wall-west", [WALL_T, WALL_H, 3.5], [-44.75, 1.425, 45.45], TILE);
box(
  "corner-2-wall-east",
  [WALL_T, WALL_H, 1.95],
  [-43.25, 1.425, 44.775],
  TILE,
);

// ------------------------------------------- leg 3: toothpaste straight
// x = -44, z 43.8 → 14.0, top 1.3 → 1.15: one continuous floor with
// the two boost stripes as chamfered overlays (-Z travel).
const L3_Z0 = 43.8;
const L3_Z1 = 14.0;
const L3_Y0 = 1.3;
const L3_Y1 = 1.15;
const l3Top = (z) => L3_Y1 + ((L3_Y0 - L3_Y1) * (z - L3_Z1)) / (L3_Z0 - L3_Z1);
floorZ("mint-run", COUNTER, -44.0, L3_Z1, L3_Z0, l3Top(L3_Z1), l3Top(L3_Z0));
wallsZ("mint-run", -44.0, L3_Z1, L3_Z0, l3Top(L3_Z1), l3Top(L3_Z0));
surfaceOverlay(
  "boost-stripe-1",
  "boost-1-lip",
  MINT,
  -44.0,
  33.0,
  38.0,
  l3Top,
  -1,
);
surfaceOverlay(
  "boost-stripe-2",
  "boost-2-lip",
  MINT,
  -44.0,
  22.0,
  27.0,
  l3Top,
  -1,
);

// ------------------------------------------------- drop and towel finish
// Counter edge (1.15) → ledge (0.75) → towel pit (0.15): the recoverable
// crash zone. Walled so the soap cannot escape the pit.
// Reaches z 11.0 over the pit's north wall (lowered below it): the old
// 2.5 m ledge stopped at z 11.5 and left a 0.4 m hole into the void
// between ledge and wall (track-bot finding, plan 011).
box("drop-ledge", [W, FLOOR_T, 3.0], [-44.0, 0.7, 12.5], COUNTER);
box("ledge-wall-west", [WALL_T, WALL_H, 3.2], [-44.75, 0.925, 12.5], TILE);
box("ledge-wall-east", [WALL_T, WALL_H, 3.2], [-43.25, 0.925, 12.5], TILE);
box("towel-floor", [2.4, 0.3, 4.6], [-44.0, 0.0, 8.7], TOWEL);
box("pit-wall-west", [WALL_T, 0.85, 4.8], [-45.25, 0.525, 8.7], TILE);
box("pit-wall-east", [WALL_T, 0.85, 4.8], [-42.75, 0.525, 8.7], TILE);
box("pit-wall-south", [2.6, 0.85, WALL_T], [-44.0, 0.525, 6.35], TILE);
box("pit-wall-north", [2.6, 0.55, WALL_T], [-44.0, 0.325, 11.05], TILE);

// ------------------------------------------------------- decor (visual only)
const decor = { visualOnly: true };
box("faucet-pillar-1", [0.5, 1.6, 0.5], [-14.0, 1.5, 48.0], CHROME, decor);
box("faucet-pillar-2", [0.5, 1.6, 0.5], [-14.0, 1.5, 44.8], CHROME, decor);
box("faucet-arch", [0.5, 0.5, 4.0], [-14.0, 2.5, 46.4], CHROME, decor);
box("mirror", [22.0, 6.0, 0.2], [-25.0, 4.2, 48.6], MIRROR, decor);
box("toothpaste-tube", [1.2, 0.6, 3.0], [-47.0, 1.6, 30.0], TUBE, decor);
box("tube-cap", [0.5, 0.5, 0.6], [-47.0, 1.55, 28.2], MINT, decor);
box("toothbrush-handle", [0.8, 0.3, 6.0], [-36.0, 1.0, 48.3], CORAL, decor);

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "visual.glb"),
  await buildGlb(parts, { withMaterials: true }),
);
writeFileSync(
  join(outDir, "collision.glb"),
  await buildGlb(parts, { withMaterials: false }),
);
console.log(
  `wrote visual.glb and collision.glb to ${outDir} (${parts.length} parts)`,
);

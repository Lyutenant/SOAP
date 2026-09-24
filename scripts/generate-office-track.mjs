/**
 * Generates tracks/office-01/{visual,collision}.glb: "Desk Dash", the
 * office track (docs/plans/007-office-track.md). Point-to-point across
 * two desks: coaster start → desk straight past the coffee mug (spill
 * patch) → keyboard-city slalom with a notebook-plank shortcut → stapler
 * tunnel → cable bridge over the desk gap (open fall zones) → paper
 * straight → mouse-pad drift hairpin around a pen → drawer-pit finish.
 *
 * All layout constants live in this file; track.json (hand-authored)
 * mirrors the checkpoint/respawn/centerline numbers derived here.
 * Deterministic; rerun after changes and commit the result.
 * Usage: pnpm generate:office-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";

const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  "office-01",
);

// Track cross-section
const W = 1.4; // floor width
const FLOOR_T = 0.1; // floor thickness
const WALL_T = 0.12;
const WALL_H = 0.45; // wall box height; embedded 0.1 into the floor

// Palette: authored color + visual material preset (TRACK_FORMAT.md).
const DESK = { color: [0.72, 0.55, 0.38], material: "wood" };
const PAPER = { color: [0.95, 0.95, 0.92], material: "paper" };
const COFFEE = { color: [0.45, 0.3, 0.18], material: "liquid" };
const MOUSEPAD = { color: [0.25, 0.3, 0.4], material: "rubber" };
const KEY_DECK = { color: [0.35, 0.35, 0.38], material: "plastic" };
const KEYCAP = { color: [0.9, 0.9, 0.88], material: "plastic" };
const NOTEBOOK = { color: [0.95, 0.75, 0.3], material: "paper" };
const CABLE = { color: [0.16, 0.16, 0.18], material: "rubber" };
const TRAY = { color: [0.55, 0.57, 0.6], material: "metal" };
const STAPLER = { color: [0.85, 0.2, 0.2], material: "plastic" };
const MUG = { color: [0.95, 0.95, 0.97], material: "porcelain" };
const COASTER = { color: [0.65, 0.5, 0.32], material: "wood" };
const DRAWER = { color: [0.55, 0.4, 0.28], material: "wood" };
const CARPET = { color: [0.42, 0.45, 0.5], material: "carpet" };

const parts = [];
const box = (name, size, center, color, extra = {}) =>
  parts.push({ name, kind: "box", size, center, color, ...extra });
const wedge = (name, size, center, color, rotationDeg) =>
  parts.push({ name, kind: "wedge", size, center, color, rotationDeg });
const cylinder = (name, size, center, color, extra = {}) =>
  parts.push({ name, kind: "cylinder", size, center, color, ...extra });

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

/** Cable-guardrail pair for a Z-leg segment, pitched with the floor. */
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
      CABLE,
      { rotationDeg: [pitch, 0, 0] },
    );
  }
}

/** Cable-guardrail pair for an X-leg segment (x0 > x1), pitched with the floor. */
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
      CABLE,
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
 * kicks — found as an intermittent full stall at the segment seam.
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

// ------------------------------------------------------------- coaster start
// Square cork coaster (top 1.75) with a wedge ramp down to desk A (top
// 1.5). A box, not a cylinder: driving across a cylinder cap's triangle
// fan picks up lateral ghost-edge impulses (cylinder collision is fine
// side-on, as with the pen divider, but not as a drivable floor).
box("coaster", [2.4, 0.1, 2.4], [0, 1.7, 2.0], COASTER);
box("coaster-rim-back", [2.64, 0.35, 0.12], [0, 1.875, 0.74], COASTER);
box("coaster-rim-left", [0.12, 0.35, 2.4], [-1.26, 1.875, 2.0], COASTER);
box("coaster-rim-right", [0.12, 0.35, 2.4], [1.26, 1.875, 2.0], COASTER);
// Tall side toward the coaster, sloping down to the desk. Overlaps the
// desk floor by 0.1 so its thin tip lands ~1 mm above the floor top: a
// step down in the travel direction cannot catch the soap's nose.
wedge("coaster-exit", [1.4, 0.25, 1.8], [0, 1.625, 4.1], COASTER, [0, 180, 0]);

// ------------------------------------------------- leg 1: desk A straight
// x = 0, z 4.9 → 22, top 1.5 → 1.36 (uniform grade), then the flat
// keyboard deck. One continuous floor box (see surfaceOverlay) with the
// coffee spill as a chamfered overlay on top.
const L1_Z0 = 4.9;
const L1_Z1 = 22.0;
const L1_Y0 = 1.5;
const L1_Y1 = 1.36;
const l1Top = (z) => L1_Y0 + ((L1_Y1 - L1_Y0) * (z - L1_Z0)) / (L1_Z1 - L1_Z0);
floorZ("desk-run", DESK, 0, L1_Z0, L1_Z1, L1_Y0, L1_Y1);
wallsZ("desk-run", 0, L1_Z0, L1_Z1, L1_Y0, L1_Y1);
surfaceOverlay("coffee-spill-1", "spill-lip", COFFEE, 0, 11.0, 16.0, l1Top, 1);

// ---------------------------------------------------------- keyboard city
// Widened flat deck (top 1.36) with a staggered keycap slalom. The
// notebook plank on the east side is the shortcut over it: wedge up,
// narrow plank, wedge down. Falling off lands in the slalom.
box("keyboard-deck", [3.2, FLOOR_T, 12.0], [0, 1.31, 28.0], KEY_DECK);
box("keyboard-wall-l", [WALL_T, WALL_H, 12.1], [-1.66, 1.485, 28.0], CABLE);
box("keyboard-wall-r", [WALL_T, WALL_H, 12.1], [1.66, 1.485, 28.0], CABLE);
// stubs closing the corners where the 1.4 m lane meets the 3.2 m deck
box("deck-stub-in-l", [0.96, WALL_H, WALL_T], [-1.18, 1.485, 21.95], CABLE);
box("deck-stub-in-r", [0.96, WALL_H, WALL_T], [1.18, 1.485, 21.95], CABLE);
box("deck-stub-out-l", [0.96, WALL_H, WALL_T], [-1.18, 1.485, 34.05], CABLE);
box("deck-stub-out-r", [0.96, WALL_H, WALL_T], [1.18, 1.485, 34.05], CABLE);
const keycaps = [
  [-0.9, 23.5],
  [0.1, 25.0],
  [-0.4, 26.5],
  [0.6, 28.0],
  [-1.1, 29.5],
  [0.2, 31.0],
  [-0.7, 32.5],
];
keycaps.forEach(([x, z], i) => {
  box(`keycap-${i + 1}`, [0.55, 0.18, 0.55], [x, 1.45, z], KEYCAP, {
    rotationDeg: [0, (i % 2 === 0 ? 1 : -1) * 12, 0],
  });
});
wedge(
  "notebook-ramp-up",
  [0.35, 0.25, 1.5],
  [1.1, 1.485, 22.95],
  NOTEBOOK,
  [0, 0, 0],
);
box("notebook-plank", [0.35, 0.1, 8.6], [1.1, 1.56, 28.0], NOTEBOOK);
wedge(
  "notebook-ramp-down",
  [0.35, 0.25, 1.5],
  [1.1, 1.485, 33.05],
  NOTEBOOK,
  [0, 180, 0],
);

// exit lane back to 1.4 m width, flat to the corner
floorZ("desk-run-3", DESK, 0, 34.0, 38.6, 1.36, 1.36);
wallsZ("desk-run-3", 0, 34.0, 38.6, 1.36, 1.36);

// ------------------------------------------------------------ corner 1 pad
// Flat pad (top 1.36) turning the route from +Z onto -X.
box("corner-1", [3.0, FLOOR_T, W], [-0.8, 1.31, 39.3], DESK);
box("corner-1-wall-far", [3.2, WALL_H, WALL_T], [-0.8, 1.535, 40.06], CABLE);
box("corner-1-wall-end", [WALL_T, WALL_H, 1.6], [0.81, 1.535, 39.3], CABLE);
box("corner-1-wall-near", [1.7, WALL_H, WALL_T], [-1.55, 1.535, 38.54], CABLE);

// ---------------------------------- leg 2: stapler tunnel and cable bridge
// z = 39.3, x -2.3 → -17.5, flat desk A (top 1.36) through the stapler
// tunnel, then the open desk edge: walls stop at x = -11.5 and the cable
// bridge (0.9 m wide, rails only) crosses the gap down to desk B (1.2).
// Off either side is the fall zone — nothing below until failHeight.
floorX("desk-a-run-1", DESK, 39.3, -2.3, -6.0, 1.36, 1.36);
floorX("stapler-floor", DESK, 39.3, -6.0, -9.5, 1.36, 1.36);
floorX("desk-a-run-2", DESK, 39.3, -9.5, -11.5, 1.36, 1.36);
wallsX("desk-a-run-1", 39.3, -2.3, -6.0, 1.36, 1.36);
wallsX("desk-a-run-2", 39.3, -9.5, -11.5, 1.36, 1.36);
box("stapler-side-near", [3.5, 0.55, WALL_T], [-7.75, 1.635, 38.54], STAPLER);
box("stapler-side-far", [3.5, 0.55, WALL_T], [-7.75, 1.635, 40.06], STAPLER);
box("stapler-roof", [3.5, 0.12, 1.64], [-7.75, 1.97, 39.3], STAPLER);
floorX("bridge-approach", DESK, 39.3, -11.5, -13.5, 1.36, 1.36);
floorX("cable-bridge", TRAY, 39.3, -13.5, -17.5, 1.36, 1.2, 0.9);
const bridgePitch = deg(Math.atan((1.36 - 1.2) / 4.0));
for (const [suffix, side] of [
  ["near", -1],
  ["far", 1],
]) {
  box(
    `cable-rail-${suffix}`,
    [0.08, 0.16, 4.4],
    [-15.5, 1.34, 39.3 + side * 0.48],
    CABLE,
    { rotationDeg: [bridgePitch, -90, 0] },
  );
}

// -------------------------------------------- desk B landing and corner 2
box("bridge-landing", [2.3, FLOOR_T, W], [-18.65, 1.15, 39.3], DESK);
box("corner-2", [W, FLOOR_T, 2.9], [-20.5, 1.15, 38.65], DESK);
box("corner-2-wall-far", [3.8, WALL_H, WALL_T], [-19.4, 1.425, 40.06], CABLE);
box("corner-2-wall-west", [WALL_T, WALL_H, 3.0], [-21.26, 1.425, 38.65], CABLE);
box("corner-2-wall-east", [WALL_T, WALL_H, 1.4], [-19.81, 1.425, 37.9], CABLE);

// ------------------------------------------------- leg 3: paper straight
// x = -20.5, z 37.2 → 22.4, top 1.2 → 1.1: one continuous floor with
// the coffee-drip stripe as a chamfered overlay (lips chamfer both
// ends, so the -Z travel direction is covered the same way).
const L3_Z0 = 37.2;
const L3_Z1 = 22.4;
const L3_Y0 = 1.2;
const L3_Y1 = 1.1;
const l3Top = (z) => L3_Y1 + ((L3_Y0 - L3_Y1) * (z - L3_Z1)) / (L3_Z0 - L3_Z1);
floorZ("paper-run", PAPER, -20.5, L3_Z1, L3_Z0, l3Top(L3_Z1), l3Top(L3_Z0));
wallsZ("paper-run", -20.5, L3_Z1, L3_Z0, l3Top(L3_Z1), l3Top(L3_Z0));
surfaceOverlay("coffee-drip", "drip-lip", COFFEE, -20.5, 28.5, 31.5, l3Top, -1);

// ------------------------------------------------- mouse-pad drift hairpin
// Flat pad (top 1.1): enter the east lane going -Z, hairpin around the
// pen divider at the south end, exit the west lane going +Z. The pen is
// collision — a lying cylinder between the lanes.
box("mousepad-floor", [3.5, FLOOR_T, 9.2], [-21.5, 1.05, 17.8], MOUSEPAD);
box("mousepad-wall-e", [WALL_T, WALL_H, 9.3], [-19.69, 1.225, 17.8], CABLE);
box("mousepad-wall-w", [WALL_T, WALL_H, 9.3], [-23.31, 1.225, 17.8], CABLE);
box("mousepad-wall-s", [3.74, WALL_H, WALL_T], [-21.5, 1.225, 13.14], CABLE);
box("mousepad-stub-n", [0.5, WALL_H, WALL_T], [-21.5, 1.225, 22.46], CABLE);
cylinder("pen-divider", [0.16, 6.9, 0.16], [-21.45, 1.18, 18.95], CABLE, {
  rotationDeg: [90, 0, 0],
});

// -------------------------------------------- exit lane and drawer finish
// West lane exits the pad going +Z, turns -X onto a ledge, and drops off
// the open west edge into the walled drawer pit: the recoverable finish.
box("exit-lane", [1.5, FLOOR_T, 3.4], [-22.5, 1.05, 24.1], PAPER);
box("exit-lane-wall-e", [WALL_T, WALL_H, 3.5], [-21.69, 1.225, 24.1], CABLE);
box("exit-lane-wall-w", [WALL_T, WALL_H, 1.9], [-23.31, 1.225, 23.3], CABLE);
box("drawer-ledge", [1.7, FLOOR_T, 1.6], [-24.15, 1.05, 25.0], DESK);
box("ledge-wall-north", [3.4, WALL_H, WALL_T], [-23.35, 1.225, 25.86], CABLE);
box("ledge-wall-south", [1.7, WALL_H, WALL_T], [-24.15, 1.225, 24.14], CABLE);
box("drawer-floor", [2.4, 0.3, 3.4], [-26.3, 0.4, 24.95], PAPER);
box("drawer-wall-west", [WALL_T, 0.9, 3.6], [-27.56, 0.9, 24.95], DRAWER);
box("drawer-wall-north", [2.6, 0.9, WALL_T], [-26.3, 0.9, 26.71], DRAWER);
box("drawer-wall-south", [2.6, 0.9, WALL_T], [-26.3, 0.9, 23.19], DRAWER);
box("drawer-wall-east", [WALL_T, 0.5, 3.6], [-25.04, 0.8, 24.95], DRAWER);

// ------------------------------------------------------- decor (visual only)
const decor = { visualOnly: true };
cylinder("mug", [3.0, 3.4, 3.0], [-3.2, 3.14, 13.5], MUG, decor);
cylinder("mug-coffee", [2.7, 0.06, 2.7], [-3.2, 4.87, 13.5], COFFEE, decor);
box("mug-handle", [0.5, 1.3, 0.3], [-1.6, 3.2, 13.5], MUG, decor);
box("mug-puddle", [1.6, 0.04, 2.4], [-1.9, 1.45, 13.5], COFFEE, decor);
box("monitor", [0.3, 4.4, 7.0], [3.3, 3.9, 28.0], CABLE, decor);
box("monitor-stand", [0.4, 0.5, 0.6], [3.3, 1.62, 28.0], CABLE, decor);
box("stapler-body", [3.9, 0.45, 1.9], [-7.75, 2.25, 39.3], STAPLER, decor);
box("stapler-hinge", [1.2, 0.55, 1.9], [-6.1, 2.3, 39.3], STAPLER, decor);
box("pen-tip", [0.14, 0.14, 0.4], [-21.45, 1.17, 15.28], NOTEBOOK, decor);
box("carpet", [70, 0.2, 70], [-12, -4.1, 22], CARPET, decor);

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

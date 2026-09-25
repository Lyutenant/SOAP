/**
 * Generates tracks/kitchen-01/{visual,collision}.glb and track.json:
 * "Countertop Grand Prix" — the first spline-ribbon track (plan 011).
 * Butcher-block lane from the start, an S through the spice jars, a
 * dish-soap boost streak, an olive-oil slick, a baking-tray descent onto
 * the stovetop, a banked hairpin round the kettle, a flour patch, a
 * second soap streak, and the finish by the fruit bowl.
 *
 * Geometry, checkpoints, respawns and the centerline all derive from the
 * constants here, so track.json is generated too. Deterministic.
 * Usage: pnpm generate:kitchen-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";
import { ribbonTrack } from "./lib/ribbon.mjs";
import {
  ellipsoid,
  lathe,
  roundedBox,
  torus,
  transformGeometry,
} from "./lib/geometry.mjs";

const ID = "kitchen-01";
const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  ID,
);

// Palette: authored color + visual material preset (TRACK_FORMAT.md).
const BLOCK = { color: [0.8, 0.58, 0.37], material: "wood" };
const CURB = { color: [0.97, 0.96, 0.93], material: "porcelain" };
const OIL = { color: [0.88, 0.72, 0.22], material: "liquid" };
const FLOUR = { color: [0.98, 0.97, 0.94], material: "paper" };
const SOAP = { color: [0.35, 0.78, 1.0], material: "gel" };
const COUNTER = { color: [0.92, 0.9, 0.86], material: "marble" };
const STOVE = { color: [0.24, 0.25, 0.28], material: "porcelain" };
const SILICONE = { color: [0.93, 0.33, 0.28], material: "rubber" };
const TRAY = { color: [0.72, 0.74, 0.77], material: "metal" };
const CHROME = { color: [0.86, 0.88, 0.9], material: "chrome" };
const BURNER = { color: [1.0, 0.36, 0.12], material: "glow" };
const RED = { color: [0.86, 0.25, 0.22], material: "porcelain" };
const BLUE = { color: [0.28, 0.5, 0.86], material: "porcelain" };
const CREAM = { color: [0.97, 0.93, 0.84], material: "porcelain" };
const JAR = { color: [0.85, 0.94, 0.96], material: "glass" };
const PAPRIKA = { color: [0.8, 0.22, 0.1], material: "rubber" };
const TURMERIC = { color: [0.95, 0.64, 0.08], material: "rubber" };
const BASIL = { color: [0.3, 0.55, 0.22], material: "rubber" };
const ORANGE = { color: [1.0, 0.55, 0.12], material: "plastic" };
const LEMON = { color: [1.0, 0.86, 0.22], material: "plastic" };
const APPLE = { color: [0.78, 0.1, 0.12], material: "plastic" };
const WOOD_DARK = { color: [0.46, 0.3, 0.17], material: "wood" };
const TILE = { color: [0.98, 0.84, 0.66], material: "tile" };

const W = 1.8;
const COUNTER_Y = 1.0;
const STOVE_Y = 0.55;
const FLOOR_T = 0.14;

const spec = {
  width: W,
  points: [
    [0, COUNTER_Y, 0],
    [0, COUNTER_Y, 9],
    [2.5, COUNTER_Y, 16],
    [8, COUNTER_Y, 20],
    [14, COUNTER_Y, 19.5],
    [18, COUNTER_Y, 14],
    [19.5, COUNTER_Y, 7],
    [24, COUNTER_Y, 2.5],
    [30.5, COUNTER_Y, 3],
    [34, COUNTER_Y - 0.03, 9],
    [35, 0.8, 16],
    [34.5, STOVE_Y + 0.04, 23],
    [31, STOVE_Y, 29],
    [25, STOVE_Y, 31],
    [20.5, STOVE_Y, 28],
    [18, STOVE_Y, 32.5],
    [19, STOVE_Y, 38.5],
    [24, STOVE_Y, 42],
    [31, STOVE_Y, 42.5],
    [37, STOVE_Y, 41],
  ],
  // Bank the kettle hairpin into the turn (it curves right, so the left
  // edge rises).
  bank: (s) => {
    const k = Math.max(0, 1 - Math.abs(s - 76) / 10);
    return 0.14 * Math.sin((k * Math.PI) / 2);
  },
  floor: { color: BLOCK, thickness: FLOOR_T, name: "block" },
  curbs: {
    color: CURB,
    height: 0.28,
    thickness: 0.12,
    left: true,
    right: true,
  },
};

// Floor look by section (visual only; collision stays one seamless
// strip): butcher block on the counter, the metal baking tray down the
// descent, a red silicone mat on the stovetop. Arc lengths come from a
// first build of the same route.
const probe = ribbonTrack(spec);
const descentStart = probe.nearestS([34, COUNTER_Y - 0.03, 9]);
const descentEnd = probe.nearestS([34.5, STOVE_Y + 0.04, 23]);
const track = ribbonTrack({
  ...spec,
  floor: {
    ...spec.floor,
    segments: [
      { from: 0, to: descentStart, color: BLOCK },
      { from: descentStart, to: descentEnd, color: TRAY },
      { from: descentEnd, to: probe.length, color: SILICONE },
    ],
  },
});
const L = track.length;

// Surface zones by arc length.
track.addZone({ name: "soap-streak-1", from: 20, to: 25, color: SOAP });
track.addZone({ name: "oil-slick", from: 38, to: 44, color: OIL });
track.addZone({ name: "flour-patch", from: L - 28, to: L - 23, color: FLOUR });
track.addZone({ name: "soap-streak-2", from: L - 16, to: L - 11, color: SOAP });

const parts = [...track.parts];
let propCount = 0;
/** Visual-only decor from raw geometry + transform. */
function prop(geometry, color, transform) {
  parts.push({
    name: `decor-${propCount++}`,
    kind: "mesh",
    color,
    visualOnly: true,
    geometry: transformGeometry(geometry, transform),
  });
}
/** A point beside the track: `side` +1 left / -1 right, `out` meters past the curb. */
function beside(s, side, out) {
  const f = track.at(s);
  const d = W / 2 + 0.12 + out;
  return [
    f.p[0] + f.l[0] * d * side,
    f.p[1] - FLOOR_T,
    f.p[2] + f.l[2] * d * side,
  ];
}

// ------------------------------------------------------------ slabs
// Marble counter under the upper lane, dark stovetop under the lower one.
// Stops at x 32: the baking-tray descent (x 33–36) runs off its edge
// down to the stove; a wider slab swallowed the ramp and the camera.
prop(roundedBox([40, 1.2, 30], 0.08), COUNTER, {
  position: [12, COUNTER_Y - FLOOR_T - 0.6, 9],
});
prop(roundedBox([30, 0.9, 26], 0.06), STOVE, {
  position: [27, STOVE_Y - FLOOR_T - 0.45, 36.5],
});
// Tiled backsplash behind the counter.
prop(roundedBox([46, 4, 0.4], 0.05), TILE, {
  position: [15, COUNTER_Y + 1.4, -6.2],
});
// Baking tray under the descent.
// Pitched with the lane (it drops ~0.4 m over ~14 m toward +z; a
// positive x rotation lowers the +z end) and tucked just under it —
// tilted the other way it rose through the lane and hid it.
prop(roundedBox([3.2, 0.08, 16], 0.04), TRAY, {
  position: [34.8, 0.6, 16],
  rotationDeg: [1.7, 4, 0],
});
// Hob burners glowing on the stovetop (bloom catches them).
for (const [x, z, r] of [
  [26, 35.5, 2.2],
  [33, 36, 1.6],
  [23, 46, 1.8],
]) {
  prop(torus(r, 0.07, 48, 8), BURNER, {
    position: [x, STOVE_Y - FLOOR_T + 0.01, z],
  });
  prop(torus(r * 0.62, 0.05, 40, 8), BURNER, {
    position: [x, STOVE_Y - FLOOR_T + 0.01, z],
  });
}

// ------------------------------------------------------------ spice jars
const jarProfile = [
  [0, 0],
  [0.55, 0],
  [0.6, 0.08],
  [0.6, 1.5],
  [0.5, 1.62],
  [0.45, 1.66],
  [0, 1.66],
];
const spiceProfile = [
  [0, 0.04],
  [0.56, 0.04],
  [0.56, 1.0],
  [0.3, 1.08],
  [0, 1.1],
];
const lidProfile = [
  [0, 1.64],
  [0.5, 1.64],
  [0.52, 1.7],
  [0.52, 1.9],
  [0.48, 1.94],
  [0, 1.95],
];
[
  [6, -1, 1.2, PAPRIKA],
  [11, 1, 1.4, TURMERIC],
  [16, -1, 1.0, BASIL],
  [27, 1, 1.3, PAPRIKA],
  [31, -1, 1.1, TURMERIC],
].forEach(([s, side, out, spice]) => {
  const at = beside(s, side, out);
  prop(lathe(spiceProfile, 28), spice, { position: at });
  prop(lathe(jarProfile, 28), JAR, { position: at });
  prop(lathe(lidProfile, 28), CHROME, { position: at });
});

// ------------------------------------------------------------ mug near start
{
  const at = beside(3, 1, 1.6);
  prop(
    lathe(
      [
        [0, 0],
        [0.7, 0],
        [0.78, 0.1],
        [0.8, 1.5],
        [0.72, 1.5],
        [0.7, 0.14],
        [0, 0.14],
      ],
      36,
    ),
    RED,
    { position: at },
  );
  prop(torus(0.36, 0.08, 24, 10), RED, {
    position: [at[0] + 0.86, at[1] + 0.8, at[2]],
    rotationDeg: [90, 0, 0],
  });
}

// ------------------------------------------------------------ toaster
{
  const at = beside(48, 1, 1.8);
  prop(roundedBox([2.6, 1.8, 1.5], 0.35), CHROME, {
    position: [at[0], at[1] + 0.9, at[2]],
    rotationDeg: [0, 20, 0],
  });
  prop(roundedBox([0.5, 0.2, 0.2], 0.08), WOOD_DARK, {
    position: [at[0] + 1.25, at[1] + 1.2, at[2] + 0.3],
    rotationDeg: [0, 20, 0],
  });
}

// ------------------------------------------------------------ kettle in the hairpin
{
  const f = track.at(77);
  const inside = -1;
  const d = 2.4;
  const at = [
    f.p[0] + f.l[0] * d * inside,
    STOVE_Y - FLOOR_T,
    f.p[2] + f.l[2] * d * inside,
  ];
  prop(
    lathe(
      [
        [0, 0],
        [1.2, 0],
        [1.35, 0.3],
        [1.4, 1.0],
        [1.25, 1.7],
        [0.8, 2.1],
        [0.3, 2.2],
        [0.28, 2.35],
        [0, 2.4],
      ],
      40,
    ),
    CHROME,
    { position: at },
  );
  prop(torus(0.8, 0.09, 32, 10), WOOD_DARK, {
    position: [at[0], at[1] + 2.35, at[2]],
    rotationDeg: [90, 0, 0],
  });
}

// ------------------------------------------------------------ plates + spoon
{
  const at = beside(58, -1, 1.5);
  for (let i = 0; i < 5; i++) {
    prop(
      lathe(
        [
          [0, 0],
          [0.8, 0],
          [1.25, 0.12],
          [1.3, 0.16],
          [0, 0.1],
        ],
        40,
      ),
      CREAM,
      { position: [at[0], at[1] + i * 0.17, at[2]] },
    );
  }
  const spoon = beside(66, 1, 0.8);
  prop(roundedBox([0.2, 0.12, 3.2], 0.06), WOOD_DARK, {
    position: [spoon[0], spoon[1] + 0.06, spoon[2]],
    rotationDeg: [0, 35, 0],
  });
}

// ------------------------------------------------------------ fruit bowl at the finish
{
  const at = beside(L - 3, 1, 2.2);
  prop(
    lathe(
      [
        [0, 0],
        [0.9, 0],
        [1.8, 0.5],
        [2.3, 1.1],
        [2.38, 1.16],
        [2.2, 1.12],
        [1.7, 0.6],
        [0.8, 0.12],
        [0, 0.12],
      ],
      44,
    ),
    BLUE,
    { position: at },
  );
  [
    [0, 0.9, 0, 0.7, ORANGE],
    [0.9, 0.95, 0.4, 0.6, LEMON],
    [-0.8, 0.95, 0.5, 0.62, APPLE],
    [0.2, 1.3, -0.7, 0.6, ORANGE],
    [-0.4, 1.45, 0.1, 0.55, LEMON],
  ].forEach(([dx, dy, dz, r, color]) =>
    prop(ellipsoid([r, r * 0.95, r], 22, 14), color, {
      position: [at[0] + dx, at[1] + dy, at[2] + dz],
    }),
  );
}

// ------------------------------------------------------------ manifest
const gateS = [0.22, 0.44, 0.63, 0.82].map((k) => Math.round(L * k));
const checkpoints = [
  ...gateS.map((s, i) => ({ id: `cp-${i + 1}`, ...track.gate(s) })),
  // A 6 m run-off past the finish to the end cap.
  { id: "finish", ...track.gate(L - 6, { width: W + 0.3, height: 1.2 }) },
];
const respawnPoints = checkpoints.map((cp, i) => ({
  checkpointId: cp.id,
  ...track.transform(i < gateS.length ? gateS[i] + 0.5 : L - 7.5),
}));
const manifest = {
  format: "soaptrack",
  formatVersion: "1.2.0",
  metadata: {
    id: ID,
    name: "Countertop Grand Prix",
    author: "SOAP",
    description:
      "Butcher-block sprint through the spice jars, an olive-oil slick, a baking-tray drop onto the stovetop, and a banked hairpin round the kettle.",
  },
  scene: {
    visualModel: "visual.glb",
    collisionModel: "collision.glb",
    units: "meters",
    upAxis: "Y",
    theme: "kitchen",
  },
  startGrid: [track.transform(1.2)],
  route: { closedLoop: false, centerline: track.centerline(2), trackWidth: W },
  checkpoints,
  respawnPoints,
  // From the headless track bot's best run (plan 011, re-timed 2026-09-24
  // for the decoupled steer/brake handling): gold ≈ bot × 1.05,
  // silver × 1.25, bronze × 1.6, rounded to 0.5 s.
  medals: { gold: 22.5, silver: 27, bronze: 34.5 },
  pickups: [
    track.pickup(track.nearestS([18.4, 1.0, 12.67])),
    track.pickup(track.nearestS([34.92, 0.64, 20.81])),
  ],
  surfaces: [
    {
      id: "olive-oil",
      meshes: ["oil-slick"],
      friction: 0.02,
      lateralGripMultiplier: 0.3,
      steeringMultiplier: 0.85,
    },
    {
      id: "flour",
      meshes: ["flour-patch"],
      friction: 0.2,
      lateralGripMultiplier: 1.6,
      forwardDragMultiplier: 1.8,
    },
    {
      id: "dish-soap",
      meshes: ["soap-streak-1", "soap-streak-2"],
      friction: 0.02,
      lateralGripMultiplier: 0.6,
      boostMultiplier: 1.5,
    },
  ],
};

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "visual.glb"),
  await buildGlb(parts, { withMaterials: true }),
);
writeFileSync(
  join(outDir, "collision.glb"),
  await buildGlb(parts, { withMaterials: false }),
);
writeFileSync(
  join(outDir, "track.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  `wrote ${ID}: length ${L.toFixed(1)} m, ${parts.length} parts, ${checkpoints.length} checkpoints`,
);

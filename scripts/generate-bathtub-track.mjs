/**
 * Generates tracks/bathtub-01/{visual,collision}.glb and track.json:
 * "Bubble Bath Bobsled" — a spline-ribbon track (plan 011). Start on the
 * tub rim past the shampoo bottles, a bath-oil boost, a banked U-turn
 * along the back of the tub, the long slide down the tub wall, then a
 * slalom across the wet tub floor between foam piles and a giant rubber
 * duck to the finish under the faucet.
 *
 * Geometry, checkpoints, respawns and the centerline all derive from the
 * constants here, so track.json is generated too. Deterministic.
 * Usage: pnpm generate:bathtub-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";
import { ribbonTrack } from "./lib/ribbon.mjs";
import {
  bottle,
  createDecor,
  ellipsoid,
  foamPile,
  lathe,
  roundedBox,
  rubberDuck,
  torus,
} from "./lib/decor.mjs";

const ID = "bathtub-01";
const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  ID,
);

// Palette: authored color + visual material preset (TRACK_FORMAT.md).
const LANE = { color: [0.9, 0.86, 0.95], material: "porcelain" };
const CURB = { color: [0.93, 0.72, 0.85], material: "gel" };
const TUB = { color: [0.98, 0.97, 0.98], material: "porcelain" };
const WET = { color: [0.72, 0.84, 0.96], material: "porcelain" };
const OIL = { color: [0.98, 0.55, 0.78], material: "gel" };
const FOAM_ZONE = { color: [1.0, 1.0, 1.0], material: "foam" };
const FOAM = { color: [0.98, 0.98, 1.0], material: "foam" };
const DUCK = {
  body: { color: [1.0, 0.82, 0.12], material: "plastic" },
  beak: { color: [1.0, 0.45, 0.1], material: "plastic" },
  eye: { color: [0.05, 0.05, 0.06], material: "plastic" },
};
const CHROME = { color: [0.88, 0.9, 0.93], material: "chrome" };
const SHAMPOO = { color: [0.55, 0.35, 0.85], material: "plastic" };
const CONDITIONER = { color: [0.2, 0.75, 0.7], material: "plastic" };
const BODYWASH = { color: [1.0, 0.5, 0.45], material: "plastic" };
const CAP_WHITE = { color: [0.96, 0.96, 0.96], material: "plastic" };
const LOOFAH = { color: [1.0, 0.55, 0.7], material: "fabric" };
const CANDLE = { color: [0.99, 0.95, 0.86], material: "paper" };
const FLAME = { color: [1.0, 0.72, 0.3], material: "glow" };
const TILE = { color: [0.93, 0.8, 0.9], material: "tile" };

const W = 1.6;
const RIM_Y = 2.5;
const TUB_Y = 0.3;
const FLOOR_T = 0.14;

const track = ribbonTrack({
  width: W,
  points: [
    [0, RIM_Y, 0],
    [0, RIM_Y, 10],
    [0, RIM_Y, 20],
    [1.5, RIM_Y, 26.5],
    [6.5, RIM_Y, 30],
    [12, RIM_Y, 28.5],
    [14, RIM_Y - 0.1, 23],
    [14, 1.9, 16],
    [13.3, 1.2, 9.5],
    [11.5, 0.6, 4.5],
    [8, TUB_Y + 0.05, 2],
    [4.8, TUB_Y, 5],
    [5, TUB_Y, 10],
    [7, TUB_Y, 14.5],
    [5.8, TUB_Y, 19],
    [7.2, TUB_Y, 23],
    [6.8, TUB_Y, 27.5],
  ],
  // Bank the U-turn along the back of the tub (it curves right).
  bank: (s) => {
    const k = Math.max(0, 1 - Math.abs(s - 28) / 8);
    return 0.16 * Math.sin((k * Math.PI) / 2);
  },
  floor: { color: LANE, thickness: FLOOR_T, name: "lane" },
  curbs: {
    color: CURB,
    height: 0.3,
    thickness: 0.12,
    left: true,
    right: true,
    endCap: true,
  },
});
const L = track.length;

track.addZone({ name: "bath-oil-1", from: 8, to: 13, color: OIL });
track.addZone({ name: "wet-slide", from: 46, to: 58, color: WET });
// Foam on the straight across the tub floor, before the slalom.
const foamS = track.nearestS([4.9, TUB_Y, 7.5]);
track.addZone({
  name: "foam-1",
  from: foamS - 2,
  to: foamS + 2,
  color: FOAM_ZONE,
});
track.addZone({ name: "bath-oil-2", from: L - 14, to: L - 9, color: OIL });

const parts = [...track.parts];
const { prop, beside } = createDecor(parts, track, FLOOR_T);

// ------------------------------------------------------------ the tub
// Floor, then the rim walls the upper lanes rest on.
prop(roundedBox([22, 0.6, 40], 0.3), TUB, {
  position: [7, TUB_Y - FLOOR_T - 0.3, 14],
});
prop(roundedBox([2.8, RIM_Y, 40], 0.4), TUB, {
  position: [-0.2, (RIM_Y - FLOOR_T) / 2, 14],
});
prop(roundedBox([22, RIM_Y, 3.2], 0.4), TUB, {
  position: [7, (RIM_Y - FLOOR_T) / 2, 32.3],
});
prop(roundedBox([2.4, RIM_Y + 0.2, 40], 0.4), TUB, {
  position: [16.4, (RIM_Y - FLOOR_T + 0.2) / 2, 14],
});
prop(roundedBox([22, RIM_Y + 0.2, 2.4], 0.4), TUB, {
  position: [7, (RIM_Y - FLOOR_T + 0.2) / 2, -4.6],
});
// Tiled wall behind the tub.
prop(roundedBox([30, 9, 0.5], 0.05), TILE, {
  position: [7, 4, 35],
});

// ------------------------------------------------------------ faucet at the finish end
{
  const base = [7, RIM_Y - FLOOR_T + 0.2, -4.6];
  prop(
    lathe(
      [
        [0, 0],
        [0.7, 0],
        [0.7, 0.2],
        [0.35, 0.35],
        [0.3, 1.6],
        [0, 1.6],
      ],
      32,
    ),
    CHROME,
    { position: base },
  );
  prop(torus(1.2, 0.28, 32, 14), CHROME, {
    position: [base[0], base[1] + 1.6, base[2] + 1.2],
    rotationDeg: [0, 90, 90],
  });
  for (const dx of [-2.2, 2.2]) {
    prop(
      lathe(
        [
          [0, 0],
          [0.45, 0],
          [0.5, 0.5],
          [0.8, 0.62],
          [0.8, 0.75],
          [0, 0.8],
        ],
        24,
      ),
      CHROME,
      { position: [base[0] + dx, base[1], base[2]] },
    );
  }
}

// ------------------------------------------------------------ rim bottles
bottle(prop, beside(4, 1, 0.4, W), 2.6, SHAMPOO, CAP_WHITE);
bottle(prop, beside(7, 1, 1.4, W), 2.1, CONDITIONER, CAP_WHITE);
bottle(prop, beside(15, 1, 0.5, W), 2.4, BODYWASH, CAP_WHITE);

// Candles glowing on the rim corner (bloom).
for (const [x, z, h] of [
  [-0.8, 33.2, 1.0],
  [0.6, 33.6, 1.4],
  [14.5, 33.4, 1.2],
]) {
  const y = RIM_Y - FLOOR_T;
  prop(
    lathe(
      [
        [0, 0],
        [0.42, 0],
        [0.42, h],
        [0, h],
      ],
      24,
    ),
    CANDLE,
    { position: [x, y, z] },
  );
  prop(ellipsoid([0.08, 0.2, 0.08], 12, 8), FLAME, {
    position: [x, y + h + 0.2, z],
  });
}

// ------------------------------------------------------------ in the tub
rubberDuck(prop, beside(L - 30, -1, 2.0, W), 3.2, 200, DUCK);
foamPile(prop, beside(L - 20, 1, 0.9, W), 1.6, FOAM, 3);
foamPile(prop, beside(L - 12, -1, 1.1, W), 1.8, FOAM, 7);
foamPile(prop, beside(L - 38, 1, 1.4, W), 1.4, FOAM, 11);
prop(ellipsoid([1.3, 1.1, 1.6], 24, 16), LOOFAH, {
  position: beside(L - 5, -1, 1.6, W).map((v, i) => (i === 1 ? v + 1.0 : v)),
});

// ------------------------------------------------------------ manifest
const gateS = [0.2, 0.4, 0.6, 0.8].map((k) => Math.round(L * k));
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
    name: "Bubble Bath Bobsled",
    author: "SOAP",
    description:
      "Rim run past the shampoo bottles, a banked U-turn, the long wet slide down the tub wall, and a foam slalom round the rubber duck.",
  },
  scene: {
    visualModel: "visual.glb",
    collisionModel: "collision.glb",
    units: "meters",
    upAxis: "Y",
    theme: "bathtub",
  },
  startGrid: [track.transform(1.2)],
  route: { closedLoop: false, centerline: track.centerline(2), trackWidth: W },
  checkpoints,
  respawnPoints,
  // From the headless track bot's best run (plan 011, re-timed 2026-09-24
  // for the decoupled steer/brake handling): gold ≈ bot × 1.05,
  // silver × 1.25, bronze × 1.6, rounded to 0.5 s.
  medals: { gold: 14.5, silver: 17, bronze: 22 },
  pickups: [
    track.pickup(track.nearestS([-0.03, 2.5, 12.0])),
    track.pickup(track.nearestS([13.49, 1.32, 10.52])),
  ],
  surfaces: [
    {
      id: "bath-oil",
      meshes: ["bath-oil-1", "bath-oil-2"],
      friction: 0.02,
      lateralGripMultiplier: 0.6,
      boostMultiplier: 1.5,
    },
    {
      id: "wet-porcelain",
      meshes: ["wet-slide"],
      friction: 0.02,
      lateralGripMultiplier: 0.35,
      steeringMultiplier: 0.85,
    },
    {
      id: "foam",
      meshes: ["foam-1"],
      friction: 0.2,
      lateralGripMultiplier: 1.5,
      forwardDragMultiplier: 1.7,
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

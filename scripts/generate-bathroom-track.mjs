/**
 * Generates tracks/bathroom-01/{visual,collision}.glb and track.json:
 * "Sink Run", rebuilt on the spline ribbon (plan 011). Soap-dish start,
 * the long counter straight (toothpaste dab, wet patch), a sweep along
 * the mirror, the wet dive into the sink basin round the hungry drain,
 * the toothbrush climb back out — or the toothpaste-plank shortcut
 * straight across the basin — a boost stripe down the far counter, and
 * the descent onto the towel stack at the finish.
 *
 * The basin is a real collision bowl under the lane: anything that
 * leaves the lane there (the open inside of the drain bend, or off the
 * curbless plank) slides down the porcelain into the drain and falls
 * out of the world — the recoverable crash zone, a respawn.
 *
 * Geometry, checkpoints, respawns and the centerline all derive from the
 * constants here, so track.json is generated too. Deterministic.
 * Usage: pnpm generate:bathroom-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";
import { ribbonTrack } from "./lib/ribbon.mjs";
import { computeNormals, finish } from "./lib/geometry.mjs";
import {
  bottle,
  createDecor,
  ellipsoid,
  lathe,
  roundedBox,
  torus,
} from "./lib/decor.mjs";

const ID = "bathroom-01";
const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  ID,
);

// Palette: authored color + visual material preset (TRACK_FORMAT.md).
const LANE = { color: [0.93, 0.95, 0.96], material: "tile" };
const CORAL = { color: [0.95, 0.5, 0.42], material: "plastic" };
const TOWEL = { color: [0.97, 0.78, 0.84], material: "fabric" };
const CURB = { color: [0.36, 0.7, 0.74], material: "porcelain" };
const COUNTER = { color: [0.86, 0.82, 0.76], material: "marble" };
const PORCELAIN = { color: [0.97, 0.97, 0.98], material: "porcelain" };
const WET = { color: [0.62, 0.78, 0.95], material: "porcelain" };
const MINT = { color: [0.5, 0.9, 0.72], material: "gel" };
const CHROME = { color: [0.86, 0.88, 0.91], material: "chrome" };
const MIRROR = { color: [0.85, 0.9, 0.95], material: "mirror" };
const TILE = { color: [0.72, 0.87, 0.88], material: "tile" };
const SHAFT = { color: [0.06, 0.06, 0.08], material: "rubber" };
const GLASS = { color: [0.82, 0.94, 0.96], material: "glass" };
const TUBE = { color: [0.95, 0.96, 0.98], material: "plastic" };
const RED = { color: [0.85, 0.22, 0.24], material: "plastic" };
const BLUE = { color: [0.25, 0.5, 0.9], material: "plastic" };
const YELLOW = { color: [1.0, 0.8, 0.2], material: "plastic" };
const BRISTLE = { color: [0.97, 0.97, 1.0], material: "fabric" };
const LILAC = { color: [0.7, 0.55, 0.88], material: "plastic" };
const TEAL = { color: [0.2, 0.62, 0.66], material: "plastic" };
const SPONGE = { color: [1.0, 0.86, 0.35], material: "fabric" };

const W = 1.8;
const FLOOR_T = 0.3; // visual skirt: the lane reads as a thick tiled shelf
const DISH_Y = 1.42;
const COUNTER_Y = 1.3;
const BASIN_Y = 0.8;
const SHELF_Y = 1.12;
const TOWEL_Y = 0.74;
const SLAB_TOP = 1.0; // top of the marble counter the lane rests on

// ------------------------------------------------------------ the sink bowl
// An elliptical porcelain bowl sunk into the counter, deepest at the
// drain. Parametrized by t (0 at the drain hole, 1 at the rim) so the
// hole stays round while the rim is a wide oval.
const BOWL = { cx: 20.5, cz: 31.2, a: 10.8, b: 5.8, hole: 0.3, drainY: 0.3 };
const bowlAxes = (t) => [
  BOWL.hole + (BOWL.a - BOWL.hole) * t,
  BOWL.hole + (BOWL.b - BOWL.hole) * t,
];
const bowlHeight = (t) => BOWL.drainY + (SLAB_TOP - BOWL.drainY) * t ** 1.5;
/** Bowl surface height under (x, z), or null outside the rim. */
function bowlY(x, z) {
  const inside = (t) => {
    const [ax, bz] = bowlAxes(t);
    return ((x - BOWL.cx) / ax) ** 2 + ((z - BOWL.cz) / bz) ** 2 <= 1;
  };
  if (!inside(1)) {
    return null;
  }
  if (inside(0)) {
    return -Infinity; // the drain hole
  }
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2;
    if (inside(mid)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return bowlHeight(hi);
}
/** A ring mesh between parametric rings, normals facing up. */
function ringMesh(rings, segments, point) {
  const positions = [];
  const indices = [];
  for (let k = 0; k < rings.length; k++) {
    for (let j = 0; j <= segments; j++) {
      positions.push(...point(rings[k], (j / segments) * Math.PI * 2));
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    for (let j = 0; j < segments; j++) {
      const a = k * (segments + 1) + j;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const normals = computeNormals(positions, indices);
  for (let i = 0; i < normals.length; i += 3) {
    if (normals[i + 1] < 0) {
      normals[i] *= -1;
      normals[i + 1] *= -1;
      normals[i + 2] *= -1;
    }
  }
  return finish(positions, normals, indices);
}
const bowlPoint = (t, th) => {
  const [ax, bz] = bowlAxes(t);
  return [
    BOWL.cx + ax * Math.cos(th),
    bowlHeight(t),
    BOWL.cz + bz * Math.sin(th),
  ];
};

// ------------------------------------------------------------ the route
const spec = {
  width: W,
  points: [
    // Soap dish, then the long counter straight (keep ≥ 25 m straight:
    // e2e handling.spec.ts runs its boost choreography on it).
    [0, DISH_Y, 0],
    [0, DISH_Y - 0.02, 2.5],
    [0, COUNTER_Y, 6],
    [0, COUNTER_Y, 16],
    [0, COUNTER_Y, 21],
    [0, COUNTER_Y, 26],
    // Sweep left along the mirror.
    [1.3, COUNTER_Y, 31],
    [4.6, COUNTER_Y, 33.7],
    [9, COUNTER_Y, 34.3],
    // Over the basin rim and down round the drain.
    [12.6, COUNTER_Y - 0.01, 33.8],
    [15.8, 1.12, 31.3],
    [19.2, 0.86, 28.4],
    [22.6, BASIN_Y, 28.1],
    [25.6, 0.92, 29.9],
    // The toothbrush climb back out onto the far counter, straightening
    // out where the plank lands.
    [28, 1.05, 32.3],
    [30.8, 1.11, 33.8],
    [33.4, SHELF_Y, 34.3],
    // Left down the far counter, a lazy S past the dispenser.
    [36.4, SHELF_Y, 33.9],
    [38.6, SHELF_Y, 32],
    [39.3, SHELF_Y, 28.6],
    [39.3, SHELF_Y, 22],
    [39.1, SHELF_Y, 15],
    [39.1, SHELF_Y, 8],
    // Right off the counter's end and down onto the towel stack.
    [39.8, SHELF_Y, 4],
    [42.2, 1.06, 1.5],
    [45.2, 0.86, 0.7],
    [48.2, TOWEL_Y, 0.6],
    [53.6, TOWEL_Y, 0.6],
  ],
};

// A first build of the route gives the arc lengths the curbs and zones
// hang on. No banking: banked slopes (and zone overlays on banked
// sections) kicked the soap into the curbs in track-bot runs.
const probe = ribbonTrack({ ...spec, floor: { color: LANE } });
const sDescent = probe.nearestS([12.6, COUNTER_Y, 33.8]);
const sBottom = probe.nearestS([22.6, BASIN_Y, 28.1]);
const sClimb = probe.nearestS([25.6, 0.92, 29.9]);
const sShelf = probe.nearestS([33.4, SHELF_Y, 34.3]);
const sTowel = probe.nearestS([45.2, 0.86, 0.7]);
// The shortcut plank leaves the lane's right edge at the rim and lands
// back on it at the top of the climb.
const sSplit = sDescent - 2.5;
const sRejoin = sShelf - 1.0;

const track = ribbonTrack({
  ...spec,
  floor: {
    color: LANE,
    thickness: FLOOR_T,
    name: "lane",
    segments: [
      { from: 0, to: 4, color: PORCELAIN },
      { from: 4, to: sDescent, color: LANE },
      { from: sDescent, to: sClimb, color: PORCELAIN },
      { from: sClimb, to: sShelf, color: CORAL },
      { from: sShelf, to: sTowel, color: LANE },
      { from: sTowel, to: probe.length, color: TOWEL },
    ],
  },
  curbs: {
    color: CURB,
    height: 0.28,
    thickness: 0.12,
    left: true,
    // Deliberate gaps on the drain side only: the plank's take-off and
    // landing, and the open inside of the drain bend.
    right: [
      [0, sSplit - 0.6],
      [sSplit + 3.2, sBottom - 2.2],
      [sBottom + 2.2, sRejoin - 5],
      [sRejoin + 1.0, Infinity],
    ],
    endCap: true,
  },
});
const L = track.length;

/**
 * A surface zone with its bounds snapped to route samples, so both lips
 * start and end buried 1 mm under the floor: bounds between samples
 * leave a lip edge up to ~2 mm proud, which kicked the soap (a no-steer
 * drive tripped on the spill's leading edge and stalled on the curb).
 */
const zone = (name, from, to, color) =>
  track.addZone({ name, from: track.at(from).s, to: track.at(to).s, color });
zone("start-dab", 8, 12, MINT);
zone("start-wet-patch", 17, 20, WET);
zone("basin-slide", sDescent + 1, sDescent + 4.5, WET);
const sStripe = track.nearestS([39.2, SHELF_Y, 20]);
zone("boost-stripe", sStripe - 2, sStripe + 3, MINT);

// The toothpaste plank: straight, narrow and curbless over the basin.
// It starts 6 cm under the lane's right edge (a small step down off the
// lane) and ends 14 cm above the lane, overhanging its right edge (a
// small drop back onto it) — no seams, only step-downs. Its first 4 m
// flare from 0.9 m to 0.5 m wide so the take-off is catchable.
const PLANK_W = 0.5;
const edgePoint = (s, inset, dy) => {
  const f = track.at(s);
  const d = -(W / 2 - inset);
  return [f.p[0] + f.l[0] * d, f.p[1] + dy, f.p[2] + f.l[2] * d];
};
const plankA = edgePoint(sSplit, 0.3, -0.06);
const plankB = edgePoint(sRejoin, 0.45, 0.14);
const plank = ribbonTrack({
  width: (s) => PLANK_W + 0.4 * Math.max(0, 1 - s / 4),
  points: [plankA, plankB],
  floor: { color: MINT, thickness: 0.06, name: "shortcut-plank" },
});

const bowlPart = {
  name: "sink-bowl",
  kind: "mesh",
  color: PORCELAIN,
  geometry: ringMesh(
    Array.from({ length: 29 }, (_, k) => 1 - k / 28),
    96,
    bowlPoint,
  ),
};

/** Rounded box with few corner segments (decor is small on screen). */
const rbox = (size, radius) => roundedBox(size, radius, radius >= 0.2 ? 3 : 2);
const parts = [...track.parts, ...plank.parts, bowlPart];
const { prop, beside, cluster } = createDecor(parts, track, FLOOR_T);
/** A point beside the lane standing on the counter top. */
const onCounter = (s, side, out) => {
  const p = beside(s, side, out, W);
  return [p[0], SLAB_TOP, p[2]];
};

/** A few foam bubbles heaped on a point (visual only). */
function foamDots(at) {
  [
    [0.6, 1.15, 0.2, 0.35],
    [-0.4, 1.2, -0.3, 0.3],
    [0.1, 1.35, 0.1, 0.25],
    [-1.0, 1.1, 0.4, 0.22],
  ].forEach(([dx, dy, dz, r]) =>
    prop(ellipsoid([r, r * 0.9, r], 16, 10), GLASS, {
      position: [at[0] + dx, at[1] + dy, at[2] + dz],
    }),
  );
}

// ------------------------------------------------------------ checks
// The bowl must stay under the lane and the plank everywhere (else it
// pokes through the floor), and the plank must never dip into the lane.
{
  const problems = [];
  for (let s = 0; s <= L; s += 0.25) {
    const f = track.at(s);
    for (const d of [-(W / 2 + 0.12), -W / 2, 0, W / 2, W / 2 + 0.12]) {
      const p = [f.p[0] + f.l[0] * d, f.p[1] + f.l[1] * d, f.p[2] + f.l[2] * d];
      const y = bowlY(p[0], p[2]);
      if (y !== null && p[1] - y < 0.06) {
        problems.push(`lane over bowl at s ${s.toFixed(1)} (${d})`);
      }
    }
  }
  // Where the plank runs under or over the lane, the soap (2.5 cm tall)
  // must fit between them: the lane ≥ 4 cm above, or the plank ≥ 10 cm
  // above (the take-off and landing overlaps).
  for (let s = 0; s <= plank.length; s += 0.25) {
    const f = plank.at(s);
    for (const k of [-0.5, 0, 0.5]) {
      const d = k * (PLANK_W + 0.4 * Math.max(0, 1 - s / 4));
      const p = [f.p[0] + f.l[0] * d, f.p[1], f.p[2] + f.l[2] * d];
      const y = bowlY(p[0], p[2]);
      if (y !== null && p[1] - y < 0.06) {
        problems.push(`plank over bowl at ${s.toFixed(1)}`);
      }
      const lf = track.at(track.nearestS(p));
      const off = Math.hypot(p[0] - lf.p[0], p[2] - lf.p[2]);
      const gap = lf.p[1] - p[1];
      if (off < W / 2 && gap < 0.04 && -gap < 0.1) {
        problems.push(`plank meets lane at plank s ${s.toFixed(2)} (${k})`);
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`bathroom-01 layout:\n${problems.join("\n")}`);
  }
}

// ------------------------------------------------------------ counter
// Marble slab in pieces round the bowl's cut-out, plus a rim plate that
// fills between the oval rim and the cut-out's rectangle.
{
  const x0 = -4.5;
  const x1 = 41.8;
  const z0 = -4;
  const z1 = 39;
  const bx0 = BOWL.cx - BOWL.a - 0.6;
  const bx1 = BOWL.cx + BOWL.a + 0.6;
  const bz0 = BOWL.cz - BOWL.b - 0.6;
  const bz1 = BOWL.cz + BOWL.b + 0.6;
  const slab = (xa, xb, za, zb) =>
    prop(rbox([xb - xa, 1.0, zb - za], 0.04), COUNTER, {
      position: [(xa + xb) / 2, SLAB_TOP - 0.5, (za + zb) / 2],
    });
  slab(x0, bx0, z0, z1);
  slab(bx1, x1, z0, z1);
  slab(bx0, bx1, z0, bz0);
  slab(bx0, bx1, bz1, z1);
  const hx = (bx1 - bx0) / 2;
  const hz = (bz1 - bz0) / 2;
  parts.push({
    name: "sink-rim",
    kind: "mesh",
    color: PORCELAIN,
    visualOnly: true,
    geometry: ringMesh([0, 0.35, 1], 96, (k, th) => {
      const c = Math.cos(th);
      const sn = Math.sin(th);
      const rim = [BOWL.a * c, BOWL.b * sn];
      const lip = [(BOWL.a + 0.25) * c, (BOWL.b + 0.25) * sn];
      const edge = Math.min(
        hx / Math.max(Math.abs(c), 1e-6),
        hz / Math.max(Math.abs(sn), 1e-6),
      );
      const rect = [edge * c, edge * sn];
      const [dx, dz, y] =
        k === 0
          ? [...rim, SLAB_TOP]
          : k === 0.35
            ? [...lip, SLAB_TOP + 0.05]
            : [...rect, SLAB_TOP + 0.002];
      return [BOWL.cx + dx, y, BOWL.cz + dz];
    }),
  });
}
// Drain: chrome ring round the hole and a dark shaft below it.
prop(torus(BOWL.hole + 0.05, 0.05, 40, 10), CHROME, {
  position: [BOWL.cx, BOWL.drainY + 0.01, BOWL.cz],
});
prop(
  lathe(
    [
      [BOWL.hole, 0],
      [BOWL.hole, -1.6],
      [0, -1.6],
    ],
    32,
  ),
  SHAFT,
  { position: [BOWL.cx, BOWL.drainY, BOWL.cz] },
);
// Tiled backsplash and the big mirror above it.
prop(rbox([44, 1.6, 0.4], 0.05), TILE, {
  position: [17, SLAB_TOP + 0.8, 39.2],
});
prop(rbox([34, 5.2, 0.16], 0.1), CHROME, {
  position: [18, SLAB_TOP + 4.4, 39.3],
});
prop(rbox([33.2, 4.6, 0.1], 0.05), MIRROR, {
  position: [18, SLAB_TOP + 4.4, 39.2],
});

// ------------------------------------------------------------ faucet + taps
{
  const base = [BOWL.cx, SLAB_TOP, BOWL.cz + BOWL.b + 1.1];
  prop(
    lathe(
      [
        [0, 0],
        [0.75, 0],
        [0.75, 0.15],
        [0.42, 0.3],
        [0.36, 3.1],
        [0, 3.1],
      ],
      36,
    ),
    CHROME,
    { position: base },
  );
  // Spout arm reaching out over the bowl, and its nozzle.
  prop(rbox([0.62, 0.5, 3.4], 0.24), CHROME, {
    position: [base[0], base[1] + 3.0, base[2] - 1.5],
    rotationDeg: [-6, 0, 0],
  });
  prop(
    lathe(
      [
        [0, 0],
        [0.26, 0],
        [0.3, 0.4],
        [0, 0.4],
      ],
      24,
    ),
    CHROME,
    { position: [base[0], base[1] + 2.45, base[2] - 3.05] },
  );
  // Hot and cold taps either side.
  for (const [dx, cap] of [
    [-3.2, RED],
    [3.2, BLUE],
  ]) {
    const at = [base[0] + dx, base[1], base[2] - 0.2];
    prop(
      lathe(
        [
          [0, 0],
          [0.5, 0],
          [0.5, 0.12],
          [0.28, 0.25],
          [0.26, 0.9],
          [0, 0.9],
        ],
        28,
      ),
      CHROME,
      { position: at },
    );
    for (const yaw of [0, 90]) {
      prop(rbox([1.3, 0.16, 0.2], 0.08), CHROME, {
        position: [at[0], at[1] + 0.95, at[2]],
        rotationDeg: [0, yaw + 20, 0],
      });
    }
    prop(ellipsoid([0.18, 0.12, 0.18], 16, 10), cap, {
      position: [at[0], at[1] + 1.08, at[2]],
    });
  }
}

// ------------------------------------------------------------ soap dish at the start
{
  const at = [0, SLAB_TOP - 0.02, 1.2];
  prop(
    lathe(
      [
        [0, 0],
        [1.3, 0],
        [1.6, 0.25],
        [1.62, 0.34],
        [1.5, 0.3],
        [0, 0.12],
      ],
      48,
    ),
    PORCELAIN,
    { position: at, scale: [1.3, 1, 1.7] },
  );
}

// ------------------------------------------------------------ toothpaste tube by the dab
{
  const at = onCounter(5, 1, 0.9);
  prop(ellipsoid([0.8, 0.45, 2.6], 28, 14), TUBE, {
    position: [at[0], at[1] + 0.45, at[2]],
    rotationDeg: [0, -12, 0],
  });
  prop(rbox([1.5, 0.12, 0.5], 0.05), TUBE, {
    position: [at[0] + 0.5, at[1] + 0.2, at[2] - 2.6],
    rotationDeg: [0, -12, 0],
  });
  prop(
    lathe(
      [
        [0, 0],
        [0.32, 0],
        [0.32, 0.55],
        [0, 0.6],
      ],
      20,
    ),
    MINT,
    {
      position: [at[0] - 0.55, at[1] + 0.45, at[2] + 2.55],
      rotationDeg: [90, -12, 0],
    },
  );
  // A squeezed-out curl of paste pointing at the dab.
  prop(torus(0.35, 0.16, 24, 10), MINT, {
    position: [at[0] - 0.5, at[1] + 0.16, at[2] + 3.3],
  });
}

// ------------------------------------------------------------ sponge + mouthwash on the straight
prop(rbox([1.6, 0.7, 2.4], 0.25), SPONGE, {
  position: onCounter(15, -1, 0.9).map((v, i) => (i === 1 ? v + 0.35 : v)),
  rotationDeg: [0, 18, 0],
});
bottle(prop, onCounter(22, 1, 0.7), 3.0, TEAL, TUBE);

// ------------------------------------------------------------ toothbrush cup at the sweep
{
  const at = onCounter(track.nearestS([2.2, COUNTER_Y, 31.5]), -1, 1.1);
  prop(
    lathe(
      [
        [0, 0],
        [0.75, 0],
        [0.8, 1.9],
        [0.72, 1.9],
        [0.68, 0.12],
        [0, 0.12],
      ],
      36,
    ),
    GLASS,
    { position: at },
  );
  [
    [RED, 12, 0],
    [BLUE, -10, 70],
    [YELLOW, 8, 150],
  ].forEach(([color, tilt, yaw]) => {
    const r = (yaw * Math.PI) / 180;
    const top = [
      at[0] + Math.sin(r) * 0.35,
      at[1] + 2.6,
      at[2] + Math.cos(r) * 0.35,
    ];
    prop(rbox([0.18, 3.0, 0.3], 0.08), color, {
      position: [top[0], at[1] + 1.5, top[2]],
      rotationDeg: [tilt, yaw, 0],
    });
    prop(rbox([0.34, 0.5, 0.36], 0.1), BRISTLE, {
      position: [top[0], top[1] + 0.35, top[2]],
      rotationDeg: [tilt, yaw, 0],
    });
  });
}

// ------------------------------------------------------------ giant toothbrush by the climb
{
  const a = track.at(sClimb);
  const b = track.at(sShelf);
  const d = W / 2 + 0.7;
  const pa = [a.p[0] - a.l[0] * d, 0, a.p[2] - a.l[2] * d];
  const pb = [b.p[0] - b.l[0] * d, 0, b.p[2] - b.l[2] * d];
  const len = Math.hypot(pb[0] - pa[0], pb[2] - pa[2]);
  const yaw = (Math.atan2(pb[0] - pa[0], pb[2] - pa[2]) * 180) / Math.PI;
  const pitch = (-Math.atan2(b.p[1] - a.p[1], len) * 180) / Math.PI;
  prop(rbox([0.45, 0.3, len + 2], 0.14), CORAL, {
    position: [
      (pa[0] + pb[0]) / 2,
      (a.p[1] + b.p[1]) / 2 - 0.05,
      (pa[2] + pb[2]) / 2,
    ],
    rotationDeg: [pitch, yaw, 0],
  });
  prop(rbox([0.7, 0.55, 1.4], 0.12), BRISTLE, {
    position: [pb[0], b.p[1] + 0.25, pb[2]],
    rotationDeg: [pitch, yaw, 0],
  });
}

// ------------------------------------------------------------ soap dispenser + bottles down the far counter
{
  const at = onCounter(track.nearestS([39.2, SHELF_Y, 21]), -1, 1.0);
  bottle(prop, at, 3.4, LILAC, CHROME);
  // Pump head and nozzle.
  prop(rbox([0.3, 0.9, 0.3], 0.1), CHROME, {
    position: [at[0], at[1] + 3.8, at[2]],
  });
  prop(rbox([0.26, 0.24, 1.1], 0.1), CHROME, {
    position: [at[0] - 0.4, at[1] + 4.2, at[2]],
    rotationDeg: [0, 90, 0],
  });
}
bottle(
  prop,
  onCounter(track.nearestS([39.1, SHELF_Y, 16]), 1, 1.2),
  2.4,
  TEAL,
  CHROME,
);
bottle(
  prop,
  onCounter(track.nearestS([39.1, SHELF_Y, 10]), -1, 0.8),
  2.0,
  CORAL,
  TUBE,
);

// ------------------------------------------------------------ hairbrush + comb along the straight
{
  const at = onCounter(18, -1, 1.3);
  const yaw = 15;
  prop(ellipsoid([0.95, 0.22, 1.35], 28, 12), LILAC, {
    position: [at[0], at[1] + 0.22, at[2]],
    rotationDeg: [0, yaw, 0],
  });
  prop(rbox([0.45, 0.3, 3.2], 0.14), LILAC, {
    position: [at[0] - 0.62, at[1] + 0.15, at[2] - 2.3],
    rotationDeg: [0, yaw, 0],
  });
  const bristles = [];
  for (let i = -2; i <= 2; i++) {
    for (let j = -3; j <= 3; j++) {
      if (Math.abs(i) === 2 && Math.abs(j) === 3) {
        continue;
      }
      const r = (yaw * Math.PI) / 180;
      const lx = i * 0.3;
      const lz = j * 0.3;
      bristles.push([
        ellipsoid([0.06, 0.2, 0.06], 8, 6),
        {
          position: [
            at[0] + lx * Math.cos(r) + lz * Math.sin(r),
            at[1] + 0.5,
            at[2] - lx * Math.sin(r) + lz * Math.cos(r),
          ],
        },
      ]);
    }
  }
  cluster(bristles, BRISTLE);
  const comb = onCounter(24, 1, 1.4);
  prop(rbox([0.35, 0.12, 3.8], 0.05), TEAL, {
    position: [comb[0], comb[1] + 0.06, comb[2]],
    rotationDeg: [0, -8, 0],
  });
  const teeth = [];
  for (let i = 0; i < 16; i++) {
    const dz = -1.75 + i * 0.233;
    const r = (-8 * Math.PI) / 180;
    teeth.push([
      rbox([0.8, 0.08, 0.09], 0.03),
      {
        position: [
          comb[0] - 0.55 + dz * Math.sin(r),
          comb[1] + 0.05,
          comb[2] + dz * Math.cos(r),
        ],
        rotationDeg: [0, -8, 0],
      },
    ]);
  }
  cluster(teeth, TEAL);
}

// ------------------------------------------------------------ cotton-swab jar by the mirror run
{
  const at = onCounter(track.nearestS([6, COUNTER_Y, 34]), 1, 1.0);
  prop(
    lathe(
      [
        [0, 0],
        [0.7, 0],
        [0.72, 1.6],
        [0.64, 1.6],
        [0.62, 0.1],
        [0, 0.1],
      ],
      32,
    ),
    GLASS,
    { position: at },
  );
  const sticks = [];
  const tips = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const tilt = 8 + (i % 3) * 5;
    const top = [
      at[0] + Math.cos(a) * 0.45,
      at[1] + 2.3,
      at[2] + Math.sin(a) * 0.45,
    ];
    sticks.push([
      rbox([0.07, 2.4, 0.07], 0.03),
      {
        position: [top[0] - Math.cos(a) * 0.15, at[1] + 1.2, top[2]],
        rotationDeg: [0, (a * 180) / Math.PI, tilt],
      },
    ]);
    tips.push([ellipsoid([0.14, 0.22, 0.14], 12, 8), { position: top }]);
  }
  cluster(sticks, TUBE);
  cluster(tips, BRISTLE);
}

// ------------------------------------------------------------ a rival bar of soap in the middle of the counter
{
  const at = [20, SLAB_TOP, 15];
  prop(
    lathe(
      [
        [0, 0],
        [1.6, 0],
        [2.0, 0.3],
        [2.05, 0.38],
        [1.9, 0.34],
        [0, 0.14],
      ],
      40,
    ),
    GLASS,
    { position: at, scale: [1.5, 1, 1] },
  );
  prop(rbox([3.2, 0.9, 2.0], 0.4), LILAC, {
    position: [at[0], at[1] + 0.6, at[2]],
    rotationDeg: [0, 12, 0],
  });
  foamDots(at);
}

// ------------------------------------------------------------ razor + perfume on the far counter
{
  const at = onCounter(track.nearestS([39.2, SHELF_Y, 13]), 1, 1.3);
  prop(rbox([0.34, 0.28, 3.4], 0.14), BLUE, {
    position: [at[0], at[1] + 0.14, at[2]],
    rotationDeg: [0, 20, 0],
  });
  prop(rbox([1.6, 0.32, 0.5], 0.12), CHROME, {
    position: [at[0] - 0.62, at[1] + 0.2, at[2] - 1.65],
    rotationDeg: [0, 20, 0],
  });
  const perfume = [41.2, SLAB_TOP, 36.2];
  prop(
    lathe(
      [
        [0, 0],
        [0.9, 0],
        [1.0, 0.2],
        [1.0, 1.5],
        [0.5, 1.9],
        [0.25, 2.0],
        [0, 2.0],
      ],
      36,
    ),
    GLASS,
    { position: perfume },
  );
  prop(
    lathe(
      [
        [0, 1.95],
        [0.35, 1.95],
        [0.35, 2.6],
        [0, 2.7],
      ],
      24,
    ),
    YELLOW,
    { position: perfume },
  );
}

// ------------------------------------------------------------ towel ring by the counter's end
{
  const post = [41.3, SLAB_TOP, -2.6];
  prop(
    lathe(
      [
        [0, 0],
        [0.45, 0],
        [0.2, 0.2],
        [0.16, 3.4],
        [0, 3.4],
      ],
      24,
    ),
    CHROME,
    { position: post },
  );
  prop(torus(1.1, 0.1, 40, 10), CHROME, {
    position: [post[0] + 1.2, post[1] + 2.4, post[2]],
    rotationDeg: [90, 0, 0],
  });
  prop(rbox([2.4, 1.8, 0.25], 0.12), TOWEL, {
    position: [post[0] + 1.2, post[1] + 1.8, post[2] + 0.1],
  });
}

// ------------------------------------------------------------ towel stack at the finish
{
  const end = track.at(L - 3);
  for (let i = 0; i < 3; i++) {
    prop(rbox([7, 0.34, 4.2], 0.16), i === 1 ? TEAL : TOWEL, {
      position: [end.p[0] - 1, TOWEL_Y - FLOOR_T - 0.17 - i * 0.34, end.p[2]],
    });
  }
  prop(rbox([7.4, 0.2, 4.6], 0.05), COUNTER, {
    position: [end.p[0] - 1, TOWEL_Y - FLOOR_T - 1.12, end.p[2]],
  });
}

// ------------------------------------------------------------ manifest
const gateS = [
  24,
  track.nearestS([7.5, COUNTER_Y, 34.3]),
  sShelf + 2.5,
  sStripe + 5,
];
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
    name: "Sink Run",
    author: "SOAP",
    description:
      "Soap-dish start, the counter straight, a wet dive into the sink round the hungry drain, the toothbrush climb or the toothpaste plank across, and a towel landing.",
  },
  scene: {
    visualModel: "visual.glb",
    collisionModel: "collision.glb",
    units: "meters",
    upAxis: "Y",
    theme: "bathroom",
  },
  startGrid: [track.transform(1.2)],
  route: { closedLoop: false, centerline: track.centerline(2), trackWidth: W },
  checkpoints,
  respawnPoints,
  // From the headless track bot's best run (plan 011, re-timed 2026-09-24
  // for the decoupled steer/brake handling): gold ≈ bot × 1.05,
  // silver × 1.25, bronze × 1.6, rounded to 0.5 s.
  medals: { gold: 18, silver: 21, bronze: 27 },
  // None on the first straight: e2e handling.spec.ts counts charges there.
  pickups: [track.pickup(sBottom), track.pickup(sStripe + 9)],
  surfaces: [
    {
      id: "toothpaste",
      meshes: ["start-dab", "boost-stripe", "shortcut-plank"],
      friction: 0.03,
      lateralGripMultiplier: 0.5,
      boostMultiplier: 1.5,
    },
    {
      id: "wet-porcelain",
      meshes: ["start-wet-patch", "basin-slide", "sink-bowl"],
      friction: 0.02,
      lateralGripMultiplier: 0.3,
      steeringMultiplier: 0.85,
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
  `wrote ${ID}: length ${L.toFixed(1)} m, plank ${plank.length.toFixed(1)} m (s ${sSplit.toFixed(1)} → ${sRejoin.toFixed(1)}), ${parts.length} parts, ${checkpoints.length} checkpoints`,
);

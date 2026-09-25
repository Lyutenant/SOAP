/**
 * Generates tracks/office-01/{visual,collision}.glb and track.json:
 * "Desk Dash", rebuilt on the spline ribbon (plan 011). Coaster start,
 * the coffee-spill boost down the first straight past the mug, a slalom
 * cut through the giant keyboard's keys, a sweep onto the ruler bridge
 * down to the second desk, a sticky-note patch past the stapler and the
 * pencils, the mouse-pad drift hairpin round a pen, a coffee drip on the
 * way back past the monitor and the lamp, and the finish in the in-tray.
 *
 * Geometry, checkpoints, respawns and the centerline all derive from the
 * constants here, so track.json is generated too. Deterministic.
 * Usage: pnpm generate:office-track
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildGlb } from "./lib/track-builder.mjs";
import { ribbonTrack } from "./lib/ribbon.mjs";
import {
  createDecor,
  ellipsoid,
  lathe,
  roundedBox,
  torus,
} from "./lib/decor.mjs";

const ID = "office-01";
const outDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tracks",
  ID,
);

// Palette: authored color + visual material preset (TRACK_FORMAT.md).
const DESK = { color: [0.72, 0.55, 0.38], material: "wood" };
const DESK_DARK = { color: [0.52, 0.37, 0.24], material: "wood" };
const CORK = { color: [0.74, 0.58, 0.38], material: "fabric" };
const CABLE = { color: [0.14, 0.14, 0.16], material: "rubber" };
const CURB = { color: [0.9, 0.88, 0.84], material: "plastic" };
const KEY_DECK = { color: [0.66, 0.68, 0.72], material: "plastic" };
const KEYCAP = { color: [0.9, 0.9, 0.88], material: "plastic" };
const KEY_ACCENT = { color: [0.95, 0.45, 0.2], material: "plastic" };
const RULER = { color: [0.98, 0.85, 0.3], material: "plastic" };
const PAPER = { color: [0.96, 0.96, 0.93], material: "paper" };
const MOUSEPAD = { color: [0.24, 0.46, 0.86], material: "rubber" };
const TRAY = { color: [0.62, 0.64, 0.68], material: "metal" };
const COFFEE = { color: [0.42, 0.26, 0.14], material: "liquid" };
const STICKY = { color: [1.0, 0.9, 0.35], material: "paper" };
const STICKY_PINK = { color: [1.0, 0.6, 0.72], material: "paper" };
const MUG = { color: [0.95, 0.95, 0.97], material: "porcelain" };
const MUG_BAND = { color: [0.2, 0.45, 0.8], material: "porcelain" };
const STAPLER = { color: [0.85, 0.18, 0.18], material: "plastic" };
const CHROME = { color: [0.86, 0.88, 0.9], material: "chrome" };
const PENCIL = { color: [1.0, 0.78, 0.15], material: "wood" };
const PENCIL_TIP = { color: [0.93, 0.8, 0.62], material: "wood" };
const GRAPHITE = { color: [0.2, 0.2, 0.22], material: "metal" };
const ERASER = { color: [0.98, 0.55, 0.6], material: "rubber" };
const PEN_BLUE = { color: [0.15, 0.3, 0.75], material: "plastic" };
const SCREEN = { color: [0.45, 0.75, 1.0], material: "glow" };
const MONITOR = { color: [0.12, 0.12, 0.14], material: "plastic" };
const LAMP = { color: [0.2, 0.5, 0.45], material: "metal" };
const BULB = { color: [1.0, 0.85, 0.55], material: "glow" };
const NOTEBOOK = { color: [0.95, 0.55, 0.25], material: "paper" };
const MOUSE = { color: [0.9, 0.9, 0.92], material: "plastic" };

const W = 1.8;
const FLOOR_T = 0.16;
const COASTER_Y = 1.28;
const DESK_A = 1.2; // lane height on the first desk
const DESK_B = 0.95; // lane height on the second, lower desk
const TOP_A = DESK_A - FLOOR_T; // desk tops the lane rests on
const TOP_B = DESK_B - FLOOR_T;

// Hairpin round the pen: a left-hand half circle.
const PIN = { x: -30, z: 59.1, r: 3.3 };
const pinPoint = (deg) => [
  PIN.x + PIN.r * Math.sin((deg * Math.PI) / 180),
  DESK_B,
  PIN.z - PIN.r * Math.cos((deg * Math.PI) / 180),
];

const spec = {
  width: W,
  points: [
    // Coaster start, then the coffee-spill straight.
    [0, COASTER_Y, 0],
    [0, COASTER_Y - 0.02, 2.5],
    [0, DESK_A, 6],
    [0, DESK_A, 14],
    [0, DESK_A, 20],
    [0, DESK_A, 24],
    // Keyboard slalom through the keys.
    [0.8, DESK_A, 29],
    [-0.8, DESK_A, 34],
    [0.8, DESK_A, 39],
    [-0.8, DESK_A, 44],
    [0, DESK_A, 48.5],
    // Sweep right to the desk edge.
    [-1.3, DESK_A, 52.8],
    [-4.6, DESK_A, 55.3],
    [-9, DESK_A, 55.9],
    // The ruler bridge down to the second desk.
    [-11, DESK_A - 0.02, 55.9],
    [-15.5, DESK_B + 0.02, 55.9],
    [-18, DESK_B, 55.9],
    // Sticky notes past the stapler, then the mouse-pad hairpin.
    [-23, DESK_B, 55.8],
    pinPoint(0),
    pinPoint(-45),
    pinPoint(-90),
    pinPoint(-135),
    pinPoint(-180),
    // Back past the monitor and the lamp, then right into the in-tray.
    [-24, DESK_B, PIN.z + PIN.r + 0.1],
    [-19.5, DESK_B, PIN.z + PIN.r + 0.3],
    [-16.8, DESK_B, 64.6],
    [-16.3, DESK_B, 67.5],
    [-16.3, DESK_B, 73],
  ],
};

// A first build of the route gives the arc lengths the looks and zones
// hang on. No banking: zone overlays on banked sections (and banked
// slopes) kicked the soap into the curbs in track-bot runs.
const probe = ribbonTrack({ ...spec, floor: { color: DESK } });
const sKeysIn = probe.nearestS([0, DESK_A, 25.5]);
const sKeysOut = probe.nearestS([0, DESK_A, 48.5]);
const sBridgeIn = probe.nearestS([-10.6, DESK_A, 55.9]);
const sBridgeOut = probe.nearestS([-16, DESK_B, 55.9]);
const sPinIn = probe.nearestS(pinPoint(0));
const sPinOut = probe.nearestS(pinPoint(-180));
const sTray = probe.nearestS([-16.3, DESK_B, 68]);

const track = ribbonTrack({
  ...spec,
  floor: {
    color: DESK,
    thickness: FLOOR_T,
    name: "desk-lane",
    segments: [
      { from: 0, to: 3.5, color: CORK },
      { from: 3.5, to: sKeysIn, color: DESK },
      { from: sKeysIn, to: sKeysOut, color: KEY_DECK },
      { from: sKeysOut, to: sBridgeIn, color: DESK },
      { from: sBridgeIn, to: sBridgeOut, color: RULER },
      { from: sBridgeOut, to: sPinIn - 1, color: PAPER },
      { from: sPinIn - 1, to: sPinOut + 1, color: MOUSEPAD },
      { from: sPinOut + 1, to: sTray, color: PAPER },
      { from: sTray, to: probe.length, color: TRAY },
    ],
  },
  curbs: {
    color: CURB,
    height: 0.28,
    thickness: 0.12,
    left: true,
    right: true,
    endCap: true,
  },
});
const L = track.length;

// Surface zones by arc length. The first spill sits on the start
// straight (e2e office.spec.ts drives through it without steering).
/**
 * A surface zone with its bounds snapped to route samples, so both lips
 * start and end buried 1 mm under the floor: bounds between samples
 * leave a lip edge up to ~2 mm proud, which kicked the soap (a no-steer
 * drive tripped on the spill's leading edge and stalled on the curb).
 */
const zone = (name, from, to, color) =>
  track.addZone({ name, from: track.at(from).s, to: track.at(to).s, color });
zone("coffee-spill-1", 9, 14, COFFEE);
const sSticky = track.nearestS([-21, DESK_B, 55.85]);
zone("sticky-note", sSticky - 2, sSticky + 1.5, STICKY);
zone("mouse-pad", sPinIn + 0.5, sPinOut - 0.5, MOUSEPAD);
const sDrip = track.nearestS([-21, DESK_B, PIN.z + PIN.r + 0.2]);
zone("coffee-drip", sDrip - 2, sDrip + 2, COFFEE);

/** Rounded box with few corner segments (decor is small on screen). */
const rbox = (size, radius) => roundedBox(size, radius, radius >= 0.2 ? 3 : 2);
const parts = [...track.parts];
const { prop, beside, cluster } = createDecor(parts, track, FLOOR_T);
/** A point beside the lane standing on the desk top under it. */
const onDesk = (s, side, out) => beside(s, side, out, W);
// ------------------------------------------------------------ desks
prop(rbox([19, 1.4, 68], 0.06), DESK_DARK, {
  position: [-2.2, TOP_A - 0.7, 28.5],
});
prop(rbox([25, 1.4, 30], 0.06), DESK_DARK, {
  position: [-26.5, TOP_B - 0.7, 59],
});

// ------------------------------------------------------------ coaster under the start
prop(
  lathe(
    [
      [0, 0],
      [2.3, 0],
      [2.4, 0.08],
      [2.3, 0.14],
      [0, 0.14],
    ],
    48,
  ),
  CORK,
  { position: [0, COASTER_Y - FLOOR_T - 0.14, 1.2] },
);

// ------------------------------------------------------------ coffee mug + spill trail
{
  const at = onDesk(11.5, 1, 1.8);
  const mug = [
    [0, 0],
    [1.35, 0],
    [1.45, 0.12],
    [1.5, 3.2],
    [1.38, 3.2],
    [1.34, 0.2],
    [0, 0.2],
  ];
  prop(lathe(mug, 40), MUG, { position: at });
  prop(
    lathe(
      [
        [1.505, 1.6],
        [1.52, 1.6],
        [1.52, 2.2],
        [1.505, 2.2],
      ],
      40,
    ),
    MUG_BAND,
    { position: at },
  );
  prop(
    lathe(
      [
        [0, 2.7],
        [1.36, 2.7],
        [1.36, 2.72],
        [0, 2.72],
      ],
      40,
    ),
    COFFEE,
    { position: at },
  );
  prop(torus(0.75, 0.16, 28, 10), MUG, {
    position: [at[0] + 1.9, at[1] + 1.7, at[2]],
    rotationDeg: [90, 0, 0],
  });
  // The spill trailing from the mug's foot across to the lane.
  prop(ellipsoid([1.6, 0.02, 2.4], 24, 6), COFFEE, {
    position: [at[0] - 1.4, at[1] + 0.01, at[2] - 0.3],
  });
}

// ------------------------------------------------------------ notebook near the start
prop(rbox([3.2, 0.5, 4.4], 0.08), NOTEBOOK, {
  position: onDesk(6, -1, 1.9).map((v, i) => (i === 1 ? v + 0.25 : v)),
  rotationDeg: [0, -14, 0],
});
prop(rbox([3.0, 0.4, 4.2], 0.05), PAPER, {
  position: onDesk(6, -1, 1.9).map((v, i) => (i === 1 ? v + 0.26 : v)),
  rotationDeg: [0, -14, 0],
});

// ------------------------------------------------------------ the keyboard
// A giant keyboard the lane is cut through: a dark deck flush under
// the lane, and keycaps everywhere clear of the lane and its curbs.
{
  const x0 = -5.2;
  const x1 = 5.2;
  const z0 = 24;
  const z1 = 49.5;
  prop(rbox([x1 - x0 + 0.6, 0.5, z1 - z0 + 0.6], 0.2), KEY_DECK, {
    position: [(x0 + x1) / 2, DESK_A - 0.27, (z0 + z1) / 2],
  });
  const caps = [];
  const accents = [];
  const PITCH = 0.95;
  let n = 0;
  for (let z = z0 + 0.5; z <= z1 - 0.4; z += PITCH) {
    const row = Math.round((z - z0) / PITCH);
    for (let x = x0 + 0.5 + (row % 2) * 0.3; x <= x1 - 0.4; x += PITCH) {
      const s = track.nearestS([x, DESK_A, z]);
      const f = track.at(s);
      if (Math.hypot(f.p[0] - x, f.p[2] - z) < W / 2 + 0.6) {
        continue;
      }
      n++;
      (n % 23 === 0 ? accents : caps).push([
        roundedBox([0.78, 0.34, 0.78], 0.12, 1),
        { position: [x, DESK_A + 0.1, z] },
      ]);
    }
  }
  cluster(caps, KEYCAP);
  cluster(accents, KEY_ACCENT);
}

// ------------------------------------------------------------ paper stacks by the desk edge
{
  const sheets = [];
  for (const [s, side, out, h, yaw] of [
    [track.nearestS([-6, DESK_A, 55.6]), 1, 1.1, 0.9, 8],
    [track.nearestS([-8.5, DESK_A, 55.9]), -1, 1.4, 1.5, -12],
  ]) {
    const at = onDesk(s, side, out);
    for (let i = 0; i < 4; i++) {
      sheets.push([
        rbox([2.6, h / 4, 3.4], 0.03),
        {
          position: [at[0], at[1] + (h / 4) * (i + 0.5), at[2]],
          rotationDeg: [0, yaw + i * 3, 0],
        },
      ]);
    }
  }
  cluster(sheets, PAPER);
}

// ------------------------------------------------------------ pencil cup at the sweep
{
  const at = onDesk(track.nearestS([-2.2, DESK_A, 54]), 1, 1.4);
  prop(
    lathe(
      [
        [0, 0],
        [0.95, 0],
        [1.0, 2.3],
        [0.92, 2.3],
        [0.88, 0.12],
        [0, 0.12],
      ],
      36,
    ),
    LAMP,
    { position: at },
  );
  [
    [PENCIL, 8, 0],
    [PEN_BLUE, -10, 60],
    [STAPLER, 12, 130],
    [PENCIL, -8, 210],
    [LAMP, 10, 290],
  ].forEach(([color, tilt, yaw]) => {
    const r = (yaw * Math.PI) / 180;
    prop(rbox([0.24, 4.2, 0.24], 0.1), color, {
      position: [
        at[0] + Math.sin(r) * 0.45,
        at[1] + 2.1,
        at[2] + Math.cos(r) * 0.45,
      ],
      rotationDeg: [tilt, yaw, 0],
    });
  });
}

// ------------------------------------------------------------ binder clips holding the ruler bridge
for (const s of [sBridgeIn + 0.4, sBridgeOut - 0.4]) {
  for (const side of [1, -1]) {
    const f = track.at(s);
    const d = (W / 2 + 0.34) * side;
    const at = [f.p[0] + f.l[0] * d, f.p[1] - 0.1, f.p[2] + f.l[2] * d];
    prop(rbox([0.7, 0.5, 0.36], 0.08), CABLE, {
      position: at,
      rotationDeg: [0, 0, 0],
    });
    prop(torus(0.28, 0.04, 20, 6), CHROME, {
      position: [at[0], at[1] + 0.45, at[2]],
      rotationDeg: [90, 0, 0],
    });
  }
}

// ------------------------------------------------------------ stapler + sticky notes on desk B
{
  const at = onDesk(track.nearestS([-19, DESK_B, 55.9]), -1, 1.6);
  prop(rbox([4.2, 0.45, 1.3], 0.2), STAPLER, {
    position: [at[0], at[1] + 0.22, at[2]],
  });
  prop(rbox([4.0, 0.5, 1.1], 0.22), STAPLER, {
    position: [at[0] + 0.1, at[1] + 0.85, at[2]],
    rotationDeg: [0, 0, -5],
  });
  prop(rbox([3.4, 0.14, 1.0], 0.06), CHROME, {
    position: [at[0] + 0.2, at[1] + 0.52, at[2]],
  });
  const notes = onDesk(track.nearestS([-22.5, DESK_B, 55.8]), 1, 1.3);
  cluster(
    Array.from({ length: 6 }, (_, i) => [
      rbox([1.8, 0.08, 1.8], 0.02),
      {
        position: [notes[0], notes[1] + 0.04 + i * 0.08, notes[2]],
        rotationDeg: [0, i * 4, 0],
      },
    ]),
    STICKY,
  );
  prop(rbox([1.8, 0.04, 1.8], 0.02), STICKY_PINK, {
    position: [notes[0] + 2.1, notes[1] + 0.02, notes[2] - 0.6],
    rotationDeg: [0, 25, 0],
  });
}

// ------------------------------------------------------------ pencils beside the bridge run
[
  [track.nearestS([-17, DESK_B, 55.9]), 1, 0.7, 70],
  [track.nearestS([-25.5, DESK_B, 55.8]), -1, 1.0, 95],
].forEach(([s, side, out, yaw]) => {
  const at = onDesk(s, side, out);
  const t = {
    position: [at[0], at[1] + 0.22, at[2]],
    rotationDeg: [0, yaw, 90],
  };
  prop(
    lathe(
      [
        [0, -2.2],
        [0.22, -2.2],
        [0.22, 1.6],
        [0, 1.6],
      ],
      6,
    ),
    PENCIL,
    t,
  );
  prop(
    lathe(
      [
        [0.22, 1.6],
        [0.07, 2.3],
        [0, 2.3],
      ],
      6,
    ),
    PENCIL_TIP,
    t,
  );
  prop(
    lathe(
      [
        [0.07, 2.28],
        [0, 2.45],
      ],
      6,
    ),
    GRAPHITE,
    t,
  );
  prop(
    lathe(
      [
        [0, -2.7],
        [0.2, -2.7],
        [0.2, -2.2],
        [0, -2.2],
      ],
      16,
    ),
    ERASER,
    t,
  );
});

// ------------------------------------------------------------ the pen in the hairpin + the mouse
{
  // Lying between the hairpin's two lanes, tip pointing into the turn.
  const t = {
    position: [PIN.x + 2.6, TOP_B + 0.2, PIN.z],
    rotationDeg: [0, 0, 90],
  };
  prop(
    lathe(
      [
        [0, -2.4],
        [0.2, -2.4],
        [0.2, 1.6],
        [0.12, 2.0],
        [0, 2.1],
      ],
      20,
    ),
    PEN_BLUE,
    t,
  );
  prop(
    lathe(
      [
        [0, -2.5],
        [0.24, -2.5],
        [0.24, -1.3],
        [0, -1.3],
      ],
      20,
    ),
    CHROME,
    t,
  );
  const mouse = [PIN.x - PIN.r - 3.2, TOP_B, PIN.z + 0.4];
  prop(ellipsoid([1.2, 0.7, 1.9], 28, 16), MOUSE, {
    position: [mouse[0], mouse[1] + 0.35, mouse[2]],
    rotationDeg: [0, 10, 0],
  });
  prop(rbox([0.08, 0.2, 1.2], 0.04), CABLE, {
    position: [mouse[0] + 0.2, mouse[1] + 1.0, mouse[2] + 1.0],
    rotationDeg: [0, 10, 0],
  });
  for (let i = 0; i < 6; i++) {
    prop(rbox([0.14, 0.14, 1.4], 0.06), CABLE, {
      position: [
        mouse[0] + 0.5 + i * 0.25,
        mouse[1] + 0.07,
        mouse[2] + 2.5 + i * 1.3,
      ],
      rotationDeg: [0, 10 + i * 4, 0],
    });
  }
}

// ------------------------------------------------------------ monitor + lamp on the way back
{
  const at = onDesk(track.nearestS([-22, DESK_B, PIN.z + PIN.r]), -1, 3.2);
  prop(rbox([3.4, 0.2, 2.2], 0.08), MONITOR, {
    position: [at[0], at[1] + 0.1, at[2]],
  });
  prop(rbox([0.7, 3.2, 0.4], 0.12), MONITOR, {
    position: [at[0], at[1] + 1.7, at[2] + 0.4],
  });
  prop(rbox([9, 5.2, 0.4], 0.1), MONITOR, {
    position: [at[0], at[1] + 5.2, at[2] + 0.2],
  });
  prop(rbox([8.4, 4.6, 0.1], 0.05), SCREEN, {
    position: [at[0], at[1] + 5.2, at[2] - 0.02],
  });
  const lamp = onDesk(track.nearestS([-20.5, DESK_B, 62.6]), 1, 2.4);
  prop(
    lathe(
      [
        [0, 0],
        [1.1, 0],
        [1.1, 0.2],
        [0.3, 0.3],
        [0, 0.3],
      ],
      32,
    ),
    LAMP,
    { position: lamp },
  );
  prop(rbox([0.18, 3.2, 0.18], 0.08), LAMP, {
    position: [lamp[0] + 0.5, lamp[1] + 1.7, lamp[2]],
    rotationDeg: [0, 0, 18],
  });
  prop(rbox([0.18, 2.6, 0.18], 0.08), LAMP, {
    position: [lamp[0] + 0.4, lamp[1] + 3.6, lamp[2]],
    rotationDeg: [0, 0, -55],
  });
  prop(
    lathe(
      [
        [0.25, 0.6],
        [0.9, 0],
        [0.95, -0.05],
        [0.3, 0.7],
      ],
      32,
    ),
    LAMP,
    { position: [lamp[0] - 0.9, lamp[1] + 3.7, lamp[2]] },
  );
  prop(ellipsoid([0.35, 0.35, 0.35], 16, 10), BULB, {
    position: [lamp[0] - 0.9, lamp[1] + 3.8, lamp[2]],
  });
}

// ------------------------------------------------------------ in-tray at the finish
{
  const end = track.at(L - 3);
  const cx = end.p[0];
  const cz = end.p[2];
  prop(rbox([4.2, 0.1, 7.6], 0.04), TRAY, {
    position: [cx, TOP_B + 0.05, cz],
  });
  for (const [dx, dz, w, d] of [
    [-2.05, 0, 0.1, 7.6],
    [2.05, 0, 0.1, 7.6],
    [0, 3.75, 4.2, 0.1],
  ]) {
    prop(rbox([w, 0.7, d], 0.04), TRAY, {
      position: [cx + dx, TOP_B + 0.35, cz + dz],
    });
  }
  prop(rbox([3.2, 0.3, 4.6], 0.03), PAPER, {
    position: [cx + 0.2, TOP_B + 0.25, cz + 1.2],
    rotationDeg: [0, 6, 0],
  });
}

// ------------------------------------------------------------ manifest
const gateS = [20, sKeysOut + 3, sBridgeOut + 1.5, sPinOut + 3];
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
    name: "Desk Dash",
    author: "SOAP",
    description:
      "Coaster start, a coffee-spill boost past the mug, a slalom through the giant keyboard, the ruler bridge, and a mouse-pad drift hairpin round a pen.",
  },
  scene: {
    visualModel: "visual.glb",
    collisionModel: "collision.glb",
    units: "meters",
    upAxis: "Y",
    theme: "office",
  },
  startGrid: [track.transform(1.2)],
  route: { closedLoop: false, centerline: track.centerline(2), trackWidth: W },
  checkpoints,
  respawnPoints,
  // From the headless track bot's best run (plan 011, re-timed 2026-09-24
  // for the decoupled steer/brake handling): gold ≈ bot × 1.05,
  // silver × 1.25, bronze × 1.6, rounded to 0.5 s.
  medals: { gold: 18, silver: 21.5, bronze: 28 },
  pickups: [
    track.pickup(track.nearestS([0.8, DESK_A, 39])),
    track.pickup(track.nearestS([-26, DESK_B, PIN.z + PIN.r])),
  ],
  surfaces: [
    {
      id: "coffee-spill",
      meshes: ["coffee-spill-1", "coffee-drip"],
      friction: 0.02,
      lateralGripMultiplier: 0.55,
      boostMultiplier: 1.45,
    },
    {
      id: "mouse-pad",
      meshes: ["mouse-pad"],
      friction: 0.05,
      lateralGripMultiplier: 0.5,
      steeringMultiplier: 0.9,
    },
    {
      id: "sticky-note",
      meshes: ["sticky-note"],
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

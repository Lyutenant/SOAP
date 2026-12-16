import { pose } from "@soap/physics";
import type { Loop, Pose } from "@soap/physics";
import type { Point, Paint } from "./sculpt";
import { Sculpt, tint } from "./sculpt";
import { CHECKS, GLOW, ROAD } from "./finish";
import type { Theme } from "../arcade/catalog";
import type { Obstacle } from "../arcade/race";

const ink = 0x102456;

export function world(p: Pose, x = 0, y = 0): Point {
  return [p.x + x * Math.cos(p.yaw), p.y + y, p.z - x * Math.sin(p.yaw)];
}
export function onRoad(s: Sculpt, p: Pose, draw: () => void) {
  s.group(world(p), [-Math.atan(p.slope), p.yaw, 0], draw);
}

// A continuous ribbon. Curb, floor, edge paint and barrier share vertices
// on section boundaries, including the join between the first and last.
export function buildRoad(
  s: Sculpt,
  loop: Loop,
  theme: Theme,
  landmarks: readonly { x: number; z: number; r: number }[],
) {
  // Bake broad, soft shadows once per vertex. Each landmark shadows a
  // capsule projected away from the room's windows on the near counter.
  function tile(p: Point, intensity: number): Point {
    let occlusion = 0;
    for (const o of landmarks) {
      const x = p[0] - o.x,
        z = p[2] - o.z;
      const along = Math.max(0, Math.min(o.r * 2.35, x * 0.81 + z * 0.586));
      const dist = (x - along * 0.81) ** 2 + (z - along * 0.586) ** 2;
      occlusion = Math.max(
        occlusion,
        Math.min(1, 1.28 - dist / (o.r * o.r * 1.37)),
      );
    }
    const [r, g, b] = tint(theme.road, intensity);
    return [
      r * (1 - 0.36 * occlusion),
      g * (1 - 0.28 * occlusion),
      b * (1 - 0.137 * occlusion),
    ];
  }
  const w = loop.width / 2;
  const n = Math.ceil(loop.length / 5.2) * 4;
  const tiles = Math.round(loop.length / 3.42);
  const a = pose(),
    b = pose();
  const normal: Point = [0, 1, 0];
  const stripe = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: Paint,
    finish = 0.18,
  ) => {
    s.quad(
      world(a, x1, y1),
      world(a, x2, y2),
      world(b, x2, y2),
      world(b, x1, y1),
      normal,
      color,
      finish,
    );
  };
  const wall = (
    x: number,
    low: number,
    high: number,
    side: number,
    color: Paint,
    finish = 0.29,
  ) => {
    const nx = -side * Math.cos(a.yaw),
      nz = side * Math.sin(a.yaw);
    s.quad(
      world(a, x, low),
      world(a, x, high),
      world(b, x, high),
      world(b, x, low),
      [nx, 0, nz],
      color,
      finish,
    );
  };
  for (let i = 0; i < n; i++) {
    loop.sample((i * loop.length) / n, a);
    loop.sample(((i + 1) * loop.length) / n, b);
    const white = i % 4 < 2;
    const curb = white ? 0xfffff5 : theme.accent;
    const grid = i < 2;
    // A checkerboard spans the finish line. Cool occlusion near the
    // guardrail keeps the drivable space distinct from the surroundings.
    const row = [
      -w + 1,
      -w + 2.4,
      -w * 0.5,
      -w * 0.25,
      0,
      w * 0.25,
      w * 0.5,
      w - 2.4,
      w - 1,
    ];
    const cols = grid ? Math.round(loop.width * 1.16) : 5;
    for (let j = 0; j < row.length; j++) {
      const x = row[j]!;
      for (let k = 0; k < 2; k++) {
        const p = k === 0 ? a : b;
        const shade =
          (j === 0 || j === row.length - 1 ? 0.66 : 0.926) *
          (0.965 + 0.035 * Math.sin(((i + k) / n) * Math.PI * 28));
        const u = ((x + w - 1) / (2 * w - 2)) * cols;
        const v = grid ? (i + k) * 1.5 : ((i + k) * tiles) / n;
        const position = world(p, x);
        s.vertex(
          position,
          [-Math.sin(p.yaw) * p.slope, 1, -Math.cos(p.yaw) * p.slope],
          grid ? ink : tile(position, shade),
          grid ? CHECKS : ROAD,
          u,
          v,
        );
      }
      const v = s.size;
      if (j > 0) s.join(v - 4, v - 3, v - 1, v - 2);
    }
    for (const d of [-1, 1]) {
      stripe(d * (w - 1), 0, d * (w - 0.83), 0.008, 0xffffff, GLOW);
      stripe(d * (w - 0.83), 0.008, d * w, 0.11, curb);
      wall(d * w, 0.11, 0.82, d, theme.trim);
      wall(d * (w - 0.012), 0.38, 0.53, d, 0xdefdff, GLOW);
      stripe(
        d * w,
        0.82,
        d * (w + 0.55),
        0.82,
        white ? theme.trim : theme.accent,
      );
      wall(d * (w + 0.55), -1.37, 0.82, -d, theme.trim);
      wall(d * (w + 0.56), -0.64, -0.29, -d, theme.accent, GLOW);
      if (i % 9 === 1)
        s.box(
          world(a, d * (w + 0.24), 0.51),
          [0.66, 1.27, 0.66],
          theme.trim,
          0.11,
          0.3,
          1,
        );
    }
  }
  for (let i = 0; i < loop.length; i += 17) {
    loop.sample(i, a);
    onRoad(s, a, () => {
      s.box([0, -0.77, 0], [2.3, 0.82, 1.2], theme.trim);
      s.cylinder(
        [0, -(a.y + 4) / 2 - 0.26, 0],
        1.22,
        a.y + 4,
        theme.trim,
        0,
        0.3,
        12,
      );
    });
  }
  // Read the turn before the player arrives, including at low camera angles.
  for (let i = 16; i < loop.length - 16; i += 8.2) {
    loop.sample(i, a);
    if (Math.abs(a.bend) < 0.018) continue;
    const side = Math.sign(a.bend);
    loop.sample(i, a, -(w + 0.63) * side);
    s.group(world(a), [0, a.yaw - side * 0.94, 0], () => {
      s.box([0, 1.15, 0], [0.21, 1.1, 0.21], ink);
      s.box([0, 2.21, 0], [3.07, 2.24, 0.22], ink, 0.11, 0.2, 1);
      s.box([0, 2.21, -0.128], [2.88, 2.08, 0.055], 0xffcb0e, 0, GLOW);
      for (const x of [-0.601, 0.601]) {
        const u = side * x,
          v = side * (x + 0.7);
        for (const h of [-0.89, 0.89]) {
          s.quad(
            [u - 0.46 * side, 2.21 + h, -0.175],
            [u + 0.2 * side, 2.21 + h, -0.175],
            [v + 0.2 * side, 2.21, -0.175],
            [v - 0.46 * side, 2.21, -0.175],
            [0, 0, -1],
            ink,
            GLOW,
          );
        }
      }
    });
  }
}

function arrows(
  s: Sculpt,
  x: number,
  z: number,
  width: number,
  y: number,
  paint: Paint,
) {
  for (const dir of [-1, 1]) {
    s.quad(
      [x, y, z + 0.51],
      [x + dir * width, y, z - 0.21],
      [x + dir * width, y, z - 0.72],
      [x, y, z - 0.01],
      [0, 1, 0],
      paint,
      GLOW,
    );
  }
}

export function groundFeature(s: Sculpt, loop: Loop, f: Obstacle) {
  const w = f.halfWidth;
  // Trace the track surface for the length of the pad to avoid floating
  // platform ends near crests and troughs.
  const sections = f.kind === "ramp" ? 5 : 4;
  for (let i = 0; i < sections; i++) {
    const q = loop.sample(f.at - 1.5 - sections + i + 0.5, pose(), f.offset);
    onRoad(s, q, () => {
      if (f.kind === "ramp") {
        const y = i * 0.174;
        s.box([0, y * 0.5 + 0.021, 0], [w * 2, y + 0.12, 1.32], 0x593abb);
        s.group([0, y + 0.122, 0], [-0.17, 0, 0], () => {
          s.box([0, 0, 0], [w * 2, 0.06, 1.05], 0xb546ff, 0, GLOW);
          for (const sign of [-1, 1])
            s.box(
              [sign * (w - 0.152), 0.025, 0],
              [0.29, 0.04, 1.05],
              0xffec94,
              0,
              GLOW,
            );
          if (i === 1 || i === 3) arrows(s, 0, 0, w - 0.41, 0.046, 0xffffff);
        });
      } else {
        s.box([0, 0.031, 0], [w * 2, 0.07, 1.18], 0x00ddeb, 0, GLOW);
        s.box([0, 0.06, 0], [w * 2 - 0.44, 0.045, 1.21], 0x0075e5, 0, GLOW);
        if (i === 1 || i === 3) arrows(s, 0, -0.39, w - 0.36, 0.105, 0xe9ffff);
      }
    });
  }
}

export function startingGate(s: Sculpt, loop: Loop, theme: Theme) {
  const w = loop.width / 2;
  onRoad(s, loop.sample(0, pose()), () => {
    for (const side of [-1, 1]) {
      s.box([side * (w + 0.64), 4.02, 0], [1.33, 9.01, 1.48], theme.trim, 0.22);
      s.box(
        [side * (w + 0.64), 4.22, -0.76],
        [0.71, 7.81, 0.15],
        0xfff3c1,
        0.07,
        GLOW,
      );
      s.box(
        [side * (w + 0.61), 0.51, 0],
        [2.26, 2.61, 2.52],
        theme.accent,
        0.39,
      );
      s.box(
        [side * (w - 0.72), 7.56, 0],
        [4.99, 2.63, 1.73],
        theme.accent,
        0.21,
      );
      for (const z of [-0.89, 0.89]) {
        s.quad(
          [side * (w - 3), 6.76, z],
          [side * (w + 1.45), 6.76, z],
          [side * (w + 1.45), 8.36, z],
          [side * (w - 3), 8.36, z],
          [0, 0, z],
          ink,
          CHECKS,
          8,
          3,
        );
      }
    }
    s.box([0, 7.62, 0], [2 * w - 4.2, 3.14, 1.96], ink, 0.53, 0.48, 4);
    for (const z of [-0.91, 0.91])
      s.box([0, 7.62, z], [2 * w - 4.68, 2.61, 0.28], 0x0b5ac5, 0.14, 0.22);
    s.box([0, 5.93, 0], [5.88, 0.64, 0.8], ink, 0.17, 0.43);
    for (let j = 0; j < 3; j++) {
      s.egg(
        [(j - 1) * 1.52, 5.91, -0.39],
        [0.248, 0.248, 0.12],
        0x1e4274,
        0.51,
        12,
      );
    }
  });
  for (let i = 0; i < 6; i++) {
    const p = loop.sample(
      -16 + Math.ceil(i / 2) * 4.25,
      pose(),
      i === 0 ? 0 : i % 2 === 1 ? -3.56 : 3.56,
    );
    onRoad(s, p, () => {
      s.box([0, 0.025, 1.53], [3.01, 0.02, 0.21], 0xffffff);
      for (const side of [-1, 1])
        s.box([side * 1.44, 0.025, 0.97], [0.14, 0.02, 1.04], 0xffffff);
    });
  }
}

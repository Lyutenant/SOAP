import {
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import { basket, trailing } from "../kit/household";
import { bend, box, fours, pairs, sheet, triples, zero } from "../kit/shapes";
import { CLOTH, GLOW, LEAF, METAL, WOOD } from "../kit/surface";
import { clock, cutout } from "../kitchen/dining";
import { books, boxFiles } from "./storage";

// Seats, soft things and what hangs on the walls of the office, in centimetres.
// Each thing stands on the floor at 0, 0. If it belongs against a wall, the wall
// is at Z 0 and it faces +Z. For someone who looks at a thing from the front, +X
// is on the left.

const WALNUT = 0x6b4730;
const OAK = 0xb98d5b;
const LINEN = 0xe9e1cf;
const RUST = 0xa9583c;
const PETROL = 0x33565f;
const SAGE = 0x8a9a86;
const MUSTARD = 0xc2922e;
const PAPER = 0xf6f3ea;
const BLUEPRINT = 0x35639c;
const CHALK = 0xe3ebf2;
const INK = 0x3a4250;

/** What a thing is made of: its paint, and how that looks. */
type Stuff = [Paint, number];
const BRASS: Stuff = [0xb08d57, METAL + 0.2];
const STEEL: Stuff = [0xc6c9ca, METAL + 0.26];
const BLACK: Stuff = [0x1b1b1c, 0.45];
const IRON: Stuff = [0x262b2c, 0.42];
const cloth = (paint: Paint): Stuff => [paint, CLOTH];
/** Wood with its grain along X, Y or Z. */
const wood = (paint: Paint, axis: 1 | 2 | 3): Stuff => [
  paint,
  WOOD + axis / 10,
];

type Spot = [number, number];
/** What `f` gives from 0 to 1, in `n` steps. */
const steps = <T>(n: number, f: (t: number) => T) =>
  Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Between 0 and 1 along a list, straight from one entry to the next. */
function along<T extends number[]>(list: T[], t: number) {
  const at = Math.min(1, Math.max(0, t)) * (list.length - 1),
    i = Math.min(list.length - 2, Math.floor(at));
  return list[i]!.map((v, k) => v + (list[i + 1]![k]! - v) * (at - i)) as T;
}
/** Makes a sine or a cosine squarer. */
const squared = (x: number, square: number) =>
  Math.sign(x) * Math.abs(x) ** (2 / square);
const minus = (a: Point, b: Point): Point => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const block = (
  s: Sculpt,
  at: Point,
  size: Point,
  [paint, finish]: Stuff,
  radius = 0,
) => box(s, at, size, paint, radius, finish);

const rod = (
  s: Sculpt,
  from: Point,
  to: Point,
  r: number,
  stuff: Stuff,
  sides = 8,
) => s.tube([from, to], r, ...stuff, sides);

/** A bent tube through points, X, Y and Z by turns. It can have more than one
 * radius on its way. */
function hose(
  s: Sculpt,
  path: number[],
  r: number | number[],
  stuff: Stuff,
  sides = 8,
  finer = 3,
) {
  const points = bend(triples(path), finer),
    radii = [r].flat().map((v) => [v]);
  s.tube(
    points,
    points.map((_, i) =>
      radii.length > 1
        ? along(radii, i / (points.length - 1))[0]!
        : radii[0]![0]!,
    ),
    ...stuff,
    sides,
  );
}

/** Turned on a lathe from heights and radii. */
const turned = (
  s: Sculpt,
  at: Point,
  profile: number[],
  stuff: Stuff,
  sides = 24,
) => s.lathe(at, pairs(profile), ...stuff, sides);

/** A disc or a bar, round the direction X, Y or Z. */
function wheel(
  s: Sculpt,
  axis: "x" | "y" | "z",
  at: Point,
  r: number,
  long: number,
  stuff: Stuff,
  sides = 16,
  bevel = 0.25,
) {
  const h = long / 2,
    b = Math.min(bevel, h);
  const turn: Point =
    axis === "x" ? [0, 0, TAU / 4] : axis === "z" ? [TAU / 4, 0, 0] : zero;
  s.group(at, turn, () =>
    turned(
      s,
      zero,
      [-h, 0, -h, r - b, b - h, r, h - b, r, h, r - b, h, 0],
      stuff,
      sides,
    ),
  );
}

/** A rectangle round its middle. */
const patch = (x: number, y: number, w: number, h: number) =>
  [-1, 1, 1, -1].map((side, i): Spot => [
    x + (side * w) / 2,
    y + ((i < 2 ? -1 : 1) * h) / 2,
  ]);
/** Part of a circle, counted in turns. */
const arc = (x: number, y: number, r: number, from = 0, to = 1, n = 20) =>
  steps(n, (t): Spot => {
    const a = (from + (to - from) * t) * TAU;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
const closed = (corners: Spot[]) => [...corners, corners[0]!];

/** A flat line that faces +Z. */
function pen(
  s: Sculpt,
  points: Spot[],
  z: number,
  paint: Paint,
  wide: number,
  finish = 0.8,
) {
  const first = s.size;
  points.forEach(([x, y], i) => {
    const [a, b] = points[Math.max(0, i - 1)]!,
      [c, d] = points[Math.min(points.length - 1, i + 1)]!;
    const k = wide / 2 / (Math.hypot(c - a, d - b) || 1);
    for (const e of [-k, k])
      s.vertex([x - (d - b) * e, y + (c - a) * e, z], [0, 0, 1], paint, finish);
    const n = first + i * 2;
    if (i) s.join(n - 2, n, n + 1, n - 1);
  });
}
/** Handwriting, from too far away to read. */
function scribble(
  s: Sculpt,
  [x, y, z]: Point,
  long: number,
  size: number,
  paint: Paint = INK,
) {
  const line = steps(Math.round((long / size) * 2.6), (t): Spot => {
    const a = (t * long * 5.7) / size;
    return [
      x - t * long + size * 0.2 * Math.cos(a),
      y + size * (0.28 * Math.sin(a) + 0.16 * Math.sin(a * 0.41 + x)),
    ];
  });
  pen(s, line, z, paint, size * 0.16);
}

/** An architect's drawing, 40 by 28: a floor plan, the front of a house, or a
 * round hall from above. */
function drawing(s: Sculpt, kind: number, ink: Paint) {
  const line = (points: Spot[], wide = 0.12) => pen(s, points, 0.1, ink, wide);
  const lines = (...all: number[][]) => {
    for (const n of all) line(pairs(n));
  };
  const fill = (shape: Spot[]) => cutout(s, shape, 0.1, ink);
  const frame = (x: number, y: number, w: number, h: number, wide = 0.12) =>
    line(closed(patch(x, y, w, h)), wide);
  const each = (n: number[], draw: (shape: Spot[]) => void) => {
    for (const [x, y, w, h] of fours(n)) draw(patch(x, y, w, h));
  };
  /** With a mark at each place that it measures. */
  const measure = (y: number, places: number[]) => {
    lines([places[0]! - 0.8, y, places.at(-1)! + 0.8, y]);
    for (const x of places)
      line(pairs([x - 0.4, y - 0.4, x + 0.4, y + 0.4]), 0.2);
  };
  // What it is and who drew it.
  frame(-14.6, -12, 8, 2.6);
  lines([-18.6, -11.7, -10.6, -11.7], [-13.4, -13.3, -13.4, -10.7]);

  if (kind % 3 === 0) {
    // Walls with openings between them, and windows in those.
    each(
      [
        14.5, 10, 5.8, 0.8, 4, 10, 6.8, 0.8, -11, 10, 12.8, 0.8, 14, -8, 6.8,
        0.8, 0.5, -8, 9.8, 0.8, -13, -8, 8.8, 0.8, 12.5, 1, 9.8, 0.8, 0.8, 1,
        8.4, 0.8, -9.3, -1.4, 7.4, 0.8, -16.5, -1.4, 1.8, 0.8, 17, 8, 0.8, 4,
        17, -3, 0.8, 10, -17, 7, 0.8, 6, -17, -4, 0.8, 8, -3, 8.8, 0.8, 2.4, -3,
        2.5, 0.8, 3, -6, -2.2, 0.8, 1.6, -6, -7.2, 0.8, 1.6,
      ],
      fill,
    );
    each(
      [
        9.5, 10, 5, 0.6, -2, 10, 6, 0.6, 8, -8, 6, 0.6, -6.5, -8, 5, 0.6, 17, 4,
        0.6, 4, -17, 2, 0.6, 4,
      ],
      (shape) => line(closed(shape)),
    );
    // The way that doors open.
    for (const [x, y, from, to] of [
      [8, 1, 0.5, 0.75],
      [-12.6, -1.4, 0.5, 0.25],
      [-3, 4, 0.25, 0],
      [-6, -3, 0.75, 1],
    ] as const)
      line([[x, y], ...arc(x, y, 3.4, from, to, 6)]);
    // A table with chairs, a bed, and stairs.
    line(arc(1, -3.6, 2.2));
    for (const [x, y] of arc(1, -3.6, 3, 0.125, 0.875, 3))
      line(arc(x, y, 0.6, 0, 1, 8));
    frame(12.6, 6, 6, 5.4);
    frame(14.2, 6, 1.8, 4.4);
    for (let i = 0; i < 9; i++) frame(-7 - i, 7.6, 1, 3.6);
    measure(12.4, [-17, -5, 1, 7, 12, 17]);
    measure(-10, [-9, -4, 5, 11, 17]);
  } else if (kind % 3 === 1) {
    line(pairs([18.5, -9, -18.5, -9]), 0.4);
    frame(0, -1.6, 22, 14.4, 0.24);
    // Ledges, and a steep roof with chimneys and dormers.
    frame(0, 5.8, 23.4, 0.6);
    frame(0, 6.5, 24, 0.6);
    frame(0, -3.8, 22.8, 0.6);
    line(pairs([11.4, 6.8, 9, 11.6, -9, 11.6, -11.4, 6.8]), 0.24);
    for (const x of [-7.4, 7.4]) frame(x, 12.4, 2, 1.8);
    for (const x of [-5.4, 0, 5.4]) {
      frame(x, 8.4, 2, 2.8);
      lines([x - 1.4, 9.8, x, 11.2, x + 1.4, 9.8]);
    }
    for (const x of [-8.4, -4.2, 0, 4.2, 8.4])
      for (const y of [-6.6, -0.6, 3.4]) {
        if (!x && y < -6) continue;
        const tall = y > 3 ? 2.6 : 3.6;
        frame(x, y, 2, tall);
        lines([x, y - tall / 2, x, y + tall / 2]);
        lines([x - 1, y + 0.4, x + 1, y + 0.4]);
        if (y < 0 && y > -2) line(arc(x, y + 1.8, 1.2, 0, 0.5, 6));
      }
    line([[1.4, -9], ...arc(0, -5.4, 1.4, 0, 0.5, 8), [-1.4, -9]], 0.2);
    // Trees beside it, and the shade on one side.
    for (const [x, y, r] of [
      [15, -2, 3.2],
      [-14.8, -3.4, 2.6],
    ] as const) {
      const crown = arc(0, 0, r, 0, 1, 26).map(([a, b], i): Spot => {
        const k = i % 2 ? 1.09 : 0.95;
        return [x + a * k, y + b * k];
      });
      line(crown);
      lines([x, y + 1, x, -9], [x, y - 1, x + 1.2, y + 0.4]);
    }
    for (let i = 0; i < 12; i++) lines([-11, 5 - i, -9.8, 5.6 - i]);
  } else {
    line(arc(0, 0, 8.8, 0, 1, 36), 1);
    for (const r of [4.4, 10.6]) line(arc(0, 0, r, 0, 1, 32));
    // Columns all round, and two porches with steps.
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) / 16,
        at = (r: number) => arc(0, 0, r, a, a, 1)[0]!;
      fill(arc(...at(6.4), 0.5, 0, 0.875, 7));
      line([at(4.4), at(5.9)]);
      line([at(6.9), at(8.3)]);
    }
    for (const side of [-1, 1]) {
      for (const y of [-4, -1.4, 1.4, 4])
        fill(arc(side * 13, y, 0.55, 0, 0.875, 7));
      for (const y of [-4.4, 4.4]) fill(patch(side * 11.2, y, 4, 0.7));
      for (let i = 0; i < 4; i++) frame(side * (14.6 + i * 0.7), 0, 0.7, 9.4);
    }
    // The lines through its middle.
    for (let i = -9; i < 9; i++) {
      const [from, to] = [i * 2.1 + 0.3, i * 2.1 + 1.7];
      lines([from, 0, to, 0]);
      if (Math.abs(i) < 6) lines([0, from, 0, to]);
    }
    measure(12.6, [-13, -8.8, 0, 8.8, 13]);
  }
}

/** Paper that hangs from the middle of its top edge. The bottom stands off a
 * little. What's drawn on it is drawn round its middle, at `scale`. */
function paper(
  s: Sculpt,
  at: Point,
  [w, h]: Spot,
  paint: Paint,
  draw: () => void,
  scale = 1,
) {
  s.group(at, [-0.02, 0, 0], () => {
    cutout(s, patch(0, -h / 2, w, h), 0.06, paint, 0.85);
    s.group([0, -h / 2, 0.06], zero, draw, scale);
  });
}

/** How high the outside of a cushion is, and how far out. */
const CUSHION = pairs([
  -0.5, 0, -0.5, 0.8, -0.42, 0.94, -0.32, 0.99, 0, 1, 0.32, 0.99, 0.42, 0.94,
  0.5, 0.8, 0.56, 0.5, 0.6, 0,
]);
/** A stuffed cushion that lies flat, with piping along its seams. */
function cushion(
  s: Sculpt,
  at: Point,
  [w, h, d]: Point,
  paint: Paint,
  turn: Point = zero,
  bent = (p: Point) => p,
) {
  const on = (a: number, y: number, k: number) =>
    bent([
      (w / 2) * k * squared(Math.cos(a), 6),
      y * h,
      (d / 2) * k * squared(Math.sin(a), 6),
    ]);
  s.group(at, turn, () => {
    const side = (u: number, v: number) => on(u * TAU, ...along(CUSHION, v));
    sheet(s, 28, CUSHION.length - 1, side, paint, CLOTH);
    for (const y of [-0.34, 0.34]) {
      const seam = steps(28, (t) => on(t * TAU, y, 1));
      s.tube(seam, 0.4, tint(paint, 0.8), CLOTH, 5);
    }
  });
}

/** A loose square cushion that stands and faces +Z, thinner at its edges. */
function pillow(s: Sculpt, size: number, paint: Paint, edge: Paint) {
  const flat = (x: number) => Math.max(0, 1 - x ** 4);
  const at = (x: number, y: number, side: number): Point => [
    (x * size * (0.93 + 0.07 * y * y)) / 2,
    (y * size * (0.93 + 0.07 * x * x)) / 2,
    side * size * 0.17 * flat(x) * flat(y),
  ];
  for (const side of [-1, 1]) {
    const face = (u: number, v: number) =>
      at((1 - u * 2) * side, v * 2 - 1, side);
    sheet(s, 10, 10, face, paint, CLOTH);
  }
  const corners = closed(patch(0, 0, 2, 2));
  const rim = steps(24, (t) => at(...along(corners, t), 1));
  s.tube(rim, 0.45, edge, CLOTH, 5);
}

/** The skin of a flat band that follows `path` and is `thick` through. `across`
 * goes from its left edge to its right one. */
function band(path: number[], across: Point, thick: number) {
  const points = bend(triples(path), 4);
  const skin = (u: number, v: number): Point => {
    const way = minus(along(points, v + 0.02), along(points, v - 0.02));
    const out = cross(across, way);
    // It gets thin at both ends, which closes it.
    const half = (thick / 2) * Math.min(1, 0.2 + 20 * v, 20.2 - 20 * v);
    const up = (half * Math.sin(u * TAU)) / Math.hypot(...out),
      side = squared(Math.cos(u * TAU), 8) / 2;
    return along(points, v).map(
      (k, i) => k + across[i]! * side + out[i]! * up,
    ) as Point;
  };
  return { skin, spans: points.length - 1 };
}

/** A thick cloth that follows `path` from hem to hem, in stripes: how long each
 * one is, and what colour. */
function woven(
  s: Sculpt,
  path: number[],
  across: Point,
  sizes: number[],
  paints: Paint[],
) {
  const { skin, spans } = band(path, across, 1.4);
  const at = (u: number, v: number): Point => {
    const [x, y, z] = skin(u, v);
    const wave = 0.35 * Math.sin(4 * Math.cos(u * TAU) + v * 5);
    return [x + wave, y + wave, z];
  };
  const long = sizes.reduce((sum, size) => sum + size, 0);
  let from = 0;
  for (const [i, size] of sizes.entries()) {
    const [start, part] = [from / long, size / long];
    const face = (u: number, v: number) => at(u, start + v * part);
    sheet(s, 12, Math.ceil(part * spans), face, paints[i]!, CLOTH);
    from += size;
  }
  const threads = Math.round(Math.hypot(...across) / 1.3);
  for (const end of [0, 1])
    for (let k = 0; k < threads; k++) {
      const [x, y, z] = at(Math.acos(1 - (2 * k + 1) / threads) / TAU, end);
      const loose: Point = [x + 0.2 * Math.sin(k * 5), y - 4, z];
      rod(s, [x, y + 0.2, z], loose, 0.24, cloth(paints.at(-end)!), 5);
    }
}

/** A modern desk chair, which faces +Z. All of it is within 32 cm of its column,
 * so it can stand close to the road. */
export function officeChair(s: Sculpt, paint: Paint) {
  for (let i = 0; i < 5; i++)
    s.group(zero, [0, (i / 5) * TAU + 0.3, 0], () => {
      const leg = [0, 10, 2, 0, 9.6, 12, 0, 7.6, 26, 0, 7, 28];
      hose(s, leg, [2.6, 2.1, 1.7, 1.3], STEEL, 10);
      s.ball([0, 7, 28], 1.3, ...STEEL, 10);
      s.group([0, 0, 27.4], [0, i * 1.9, 0], () => {
        rod(s, [0, 4.6, 0], [0, 7, 0], 0.6, STEEL);
        s.egg([0, 3.7, -0.3], [0.9, 2.3, 2.7], ...BLACK, 10);
        for (const x of [-1.5, 1.5])
          wheel(s, "x", [x, 2.7, 0], 2.7, 1.4, BLACK, 14, 0.5);
      });
    });
  turned(
    s,
    zero,
    [7.4, 0, 7.4, 3, 11.6, 3.4, 12, 2.7, 25, 2.5, 25.4, 2, 25.4, 1.4, 37, 1.4],
    BLACK,
    18,
  );
  block(s, [0, 38.4, -3], [13, 4, 24], BLACK, 1);
  // A lever on one side sets the height.
  rod(s, [-6, 39, 4], [-17, 38.6, 5], 0.5, BLACK, 7);
  block(s, [-18.4, 38.6, 5.1], [5, 0.8, 2.4], BLACK, 0.3);

  // The seat curves down in front of the knees.
  cushion(s, [0, 44, 0.5], [47, 6.6, 46], paint, zero, ([x, y, z]) => [
    x,
    y - 3.4 * Math.max(0, z / 23 - 0.3) ** 2 + 1.2 * (x / 24) ** 2,
    z,
  ]);
  block(s, [0, 40.6, -1], [40, 2.4, 38], BLACK, 1.2);
  const arm = [
    8, 39.4, -2, 21, 39.4, -2, 26, 41.6, -2, 26.4, 48, -2, 26, 66, 0,
  ];
  for (const x of [-1, 1]) {
    const path = arm.map((v, i) => (i % 3 ? v : v * x));
    hose(s, path, 1.4, BLACK);
    block(s, [x * 25.6, 67, 0.4], [7.2, 2.6, 22], [0x232426, 0.6], 1.1);
  }

  // The back: a frame with a net that you can see through.
  const [LOW, TOP, SQUARE] = [53, 95, 4.4];
  const middle = (LOW + TOP) / 2,
    half = (TOP - LOW) / 2;
  /** `x` goes from -1 to 1. */
  const net = (x: number, y: number, behind = 0): Point => {
    const up = (y - LOW) / (TOP - LOW);
    return [
      x * (21.4 - 4.6 * up * up),
      y,
      -20.6 - 5.4 * up * up + 1.8 * Math.sin(up * 4.2) + 3.4 * x * x - behind,
    ];
  };
  /** How far the net reaches on one axis, where it is `k` out on the other. */
  const reach = (k: number) => (1 - Math.abs(k) ** SQUARE) ** (1 / SQUARE);
  const edge = arc(0, 0, 1, 0, 1, 36).map(([x, y]) =>
    net(squared(x, SQUARE), middle + half * squared(y, SQUARE)),
  );
  s.tube(edge, 1.1, ...BLACK, 8);
  const thread = tint(paint, 0.62);
  for (let k = -0.93; k < 0.95; k += 0.0715) {
    const flat = (u: number, v: number) =>
      net((1 - u * 2) * reach(k), middle + k * half + (v - 0.5) * 0.85);
    sheet(s, 6, 1, flat, thread, 0.8);
    const upright = (u: number, v: number) =>
      net(k - (u - 0.5) * 0.025, middle + (v * 2 - 1) * half * reach(k), 0.1);
    sheet(s, 1, 6, upright, thread, 0.8);
  }
  // What holds it, and a support for the loins.
  const spine = [
    0, 38.6, -13, 0, 39, -20, 0, 44, -24.8, 0, 57, -24, 0, 70, -23,
  ];
  hose(s, spine, [2, 2.1, 2.2, 1.9, 1.3], BLACK, 10);
  s.ball([0, 70, -23], 1.3, ...BLACK, 10);
  for (const y of [57, 69]) {
    const bar = [-1, -0.5, 0, 0.5, 1].flatMap((x) => net(x, y, 1.4));
    hose(s, bar, [0.8, 1.3, 0.8], BLACK, 8, 1);
  }
}

/** What gives an upholstered seat its shape. `wing` is where the arms begin to
 * rise towards the back, and `soft` how far they need for that. */
interface Shape {
  width: number;
  arm: number;
  back: number;
  thick: number;
  corner: number;
  wing: number;
  soft: number;
}
const DEPTH = 85;
const FOOT = 13;
const LEAN = 7;

/** The arms and the back in one piece, from the front of one arm round the back
 * to the front of the other. */
function surround(s: Sculpt, shape: Shape, paint: Paint) {
  const { width, arm, back, thick, corner, wing, soft } = shape;
  const half = (width - thick) / 2,
    front = DEPTH / 2,
    rear = -DEPTH / 2 + LEAN + thick / 2;
  const side = front - rear - corner,
    round = (corner * TAU) / 4,
    total = 2 * (side + round + half - corner);
  /** `d` along the middle of the padding, and which way is outside there. */
  const line = (d: number): [x: number, z: number, nx: number, nz: number] => {
    if (d > total / 2) {
      const [x, z, nx, nz] = line(total - d);
      return [-x, z, -nx, nz];
    }
    if (d < side) return [half, front - d, 1, 0];
    const a = Math.min(1, (d - side) / round) * (TAU / 4);
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const behind = Math.max(0, d - side - round);
    return [
      half - corner + corner * x - behind,
      rear + corner * (1 - z),
      x,
      -z,
    ];
  };
  /** Round the padding with `u`, from the middle of its outside up. */
  const at = (u: number, d: number, k: number): Point => {
    const [x, z, nx, nz] = line(d);
    const t = Math.min(1, Math.max(0, (wing - z) / soft));
    const top = arm + (back - arm) * t * t * (3 - 2 * t);
    const out = (squared(Math.cos(u * TAU), 3.6) * k * thick) / 2,
      up = (squared(Math.sin(u * TAU), 3.6) * k * (top - FOOT)) / 2;
    const y = (top + FOOT) / 2 + up,
      above = Math.max(0, (y - arm + 10) / (back - arm + 10));
    return [x + nx * out, y, z + nz * out - LEAN * above ** 1.4];
  };
  // It's closed and round at both ends, and has most of its rows in the corners.
  const ahead = [
    ...pairs([0, 0, 0, 0.62, 0.4, 0.86, 1.6, 1]),
    ...steps(7, (t): Spot => [side * (0.125 + 0.875 * t), 1]),
    ...steps(5, (t): Spot => [side + (round * (1 + t * 5)) / 6, 1]),
  ];
  const stations = [
    ...ahead,
    ...ahead.map(([d, k]): Spot => [total - d, k]).reverse(),
  ];
  const skin = (u: number, v: number) => at(u, ...along(stations, v));
  sheet(s, 26, stations.length - 1, skin, paint, CLOTH);
  for (const d of [0.3, total - 0.3]) {
    const seam = steps(26, (t) => at(t, d, 0.88));
    s.tube(seam, 0.45, tint(paint, 0.8), CLOTH, 5);
  }
  // What the cushions lie on, and turned feet that go up into the padding.
  const inner = width - thick * 2;
  block(
    s,
    [0, (FOOT + 30) / 2, (front + rear) / 2 - 1],
    [inner + 2, 30 - FOOT, front - rear - 1],
    cloth(paint),
    1.4,
  );
  const foot = [
    0, 0, 0, 1.7, 0.6, 2, 2, 2, 2.4, 1.6, 6, 2.6, 8.6, 3.4, 9.6, 3.2, 10, 2.4,
    10.8, 2.4, 11.2, 3.8, 16, 4, 16, 0,
  ];
  for (const x of [1 - half, half - 1])
    for (const z of [rear + 3, front - 7])
      turned(s, [x, 0, z], foot, wood(WALNUT, 2), 14);
  return { half, inner, front, rear };
}

/** A deep armchair whose arms rise into a winged back. */
export function armchair(s: Sculpt, paint: Paint) {
  const { inner, front, rear } = surround(
    s,
    { width: 80, arm: 60, back: 90, thick: 13, corner: 15, wing: 4, soft: 26 },
    paint,
  );
  const deep = front - rear - 5;
  cushion(s, [0, 36.6, front - deep / 2 + 1], [inner, 13, deep], paint);
  s.group([1, 62, rear + 12.4], [-0.3, 0.1, 0.03], () =>
    pillow(s, 40, LINEN, PETROL),
  );
}

/** Two seats, with a blanket over one arm. */
export function sofa(s: Sculpt, width: number, paint: Paint) {
  const { half, inner, front, rear } = surround(
    s,
    { width, arm: 60, back: 80, thick: 15, corner: 11, wing: -14, soft: 14 },
    paint,
  );
  const deep = front - rear - 5,
    wide = inner / 2;
  for (const x of [-wide / 2, wide / 2]) {
    cushion(s, [x, 36.6, front - deep / 2 + 1], [wide - 0.3, 13, deep], paint);
    const back: Point = [TAU / 4 - 0.24, 0, 0];
    cushion(s, [x, 60, rear + 11.4], [wide - 1, 13, 38], paint, back);
  }
  s.group([wide - 20, 62, rear + 25], [-0.34, -0.35, 0], () =>
    pillow(s, 42, RUST, LINEN),
  );
  s.group([24 - wide, 62, rear + 25], [-0.34, 0.3, 0], () =>
    pillow(s, 42, LINEN, PETROL),
  );
  // Over the arm, and down on both sides.
  const over = [
    9, 24, 0, 8.7, 42, 0, 8.4, 54, 0, 4.4, 60.9, 0, -4.4, 60.9, 0, -8.4, 54, 0,
    -8.6, 46, 0,
  ];
  s.group([half, 0, 12], zero, () =>
    woven(
      s,
      over,
      [0, 0, 34],
      [4, 3, 2, 6, 2, 3, 36],
      [LINEN, RUST, LINEN, PETROL, LINEN, RUST, LINEN],
    ),
  );
}

/** A round padded stool with a button in the middle. */
export function footstool(s: Sculpt) {
  turned(
    s,
    zero,
    [
      17, 0, 17, 20, 17.6, 21.6, 22, 22.4, 27, 22.6, 32, 22.3, 34.4, 21, 36.6,
      17, 37.8, 11, 37.9, 5, 37, 2, 36.4, 0,
    ],
    cloth(SAGE),
    36,
  );
  const seam = cloth(tint(SAGE, 0.78));
  s.ring([0, 18, 0], 21.9, 0.5, ...seam, 32);
  s.ring([0, 33.6, 0], 21.7, 0.5, ...seam, 32);
  s.egg([0, 36.9, 0], [1.6, 0.8, 1.6], ...seam, 10);
  for (const [x, z] of arc(0, 0, 14, 0.125, 0.875, 3))
    turned(
      s,
      [x, 0, z],
      [
        0, 0, 0, 1.3, 0.5, 1.5, 9, 2.1, 12, 2.6, 13, 2.2, 13.6, 2.2, 14.2, 3,
        17.2, 3,
      ],
      wood(WALNUT, 2),
      12,
    );
}

/** A round table for a cup and a book. Its top is a tray. */
export function sideTable(s: Sculpt) {
  turned(
    s,
    zero,
    [
      46, 0, 46, 20.6, 46.6, 21.6, 49.4, 22.4, 50, 22.4, 50, 21.8, 48.2, 20.8,
      47.6, 20, 47.6, 0,
    ],
    wood(WALNUT, 1),
    48,
  );
  const reach = (y: number) => 19.6 - y * 0.12;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const at = (y: number): Point => [
      Math.cos(a) * reach(y),
      y,
      Math.sin(a) * reach(y),
    ];
    rod(s, at(0.1), at(46.4), 0.9, BLACK, 10);
    rod(s, at(0.1), at(4), 1.1, BRASS, 10);
  }
  s.ring([0, 16, 0], reach(16) - 0.5, 0.6, ...BRASS, 32);
}

/** A reading lamp on three legs, with a shade of linen. */
export function floorLamp(s: Sculpt) {
  const [LOW, TOP] = [134, 163];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5,
      [c, d] = [Math.cos(a), Math.sin(a)];
    const at = (r: number, y: number): Point => [c * r, y, d * r];
    const leg = [at(25, 0.2), at(15, 56), at(4, 118)];
    s.tube(leg, [1.1, 1.8, 1.5], ...wood(OAK, 2));
    rod(s, at(25.2, 0.3), at(24.6, 4), 1.35, BRASS, 10);
    rod(s, at(0, 62), at(13.6, 62), 0.35, BRASS, 6);
    rod(s, at(0, TOP - 0.6), at(16.8, TOP - 0.6), 0.25, BRASS, 5);
  }
  wheel(s, "y", [0, 62, 0], 1.6, 2.8, BRASS, 14);
  turned(
    s,
    zero,
    [
      111, 0, 111, 3, 112, 4.6, 119, 5.6, 121, 5.6, 121.6, 4, 123, 1.4, 135,
      1.2, 136, 2.2, 142, 2.2, 142, 0,
    ],
    BRASS,
    20,
  );
  s.ball([0, 146, 0], 4, 0xffe6bd, GLOW + 0.6, 14);
  // Both sides of the shade glow, and its hems are thicker.
  turned(s, zero, [LOW, 23, TOP, 17], [0xf0d3a2, GLOW + 0.1], 40);
  turned(s, zero, [TOP, 16.7, LOW, 22.7], [0xf7dfb4, GLOW + 0.16], 40);
  for (const [y, r] of [
    [LOW, 23],
    [TOP - 1.4, 17.4],
  ] as const) {
    const hem = [0, r - 0.4, 0, r + 0.1, 1.4, r - 0.2, 1.4, r - 0.7];
    turned(s, [0, y, 0], hem, cloth(0xcdbb98), 40);
  }
  rod(s, [0, 142, 0], [0, 164, 0], 0.4, BRASS, 6);
  s.ball([0, 164.1, 0], 0.9, ...BRASS, 10);
  // A chain to pull.
  rod(s, [2, 139, 1], [2, 126, 1], 0.14, BRASS, 5);
  s.ball([2, 125.4, 1], 0.7, ...BRASS, 8);
}

/** A closed umbrella that stands on its tip at 0, 0, 0. */
function umbrella(s: Sculpt, paint: Paint) {
  rod(s, [0, 4, 0], [0, 72, 0], 0.6, BLACK);
  s.tube(
    [
      [0, 0, 0],
      [0, 4, 0],
    ],
    [0.3, 0.6],
    ...BLACK,
    8,
  );
  // The cloth is wound round it.
  const wound = pairs([7, 0.7, 14, 1.7, 40, 3, 56, 3.3, 62, 2.6, 64, 1.2]);
  const folds = (u: number, v: number): Point => {
    const [y, r] = along(wound, v);
    const a = u * TAU,
      fold = r * (1 + 0.16 * Math.sin(a * 6 + y * 0.09));
    return [Math.cos(a) * fold, y, Math.sin(a) * fold];
  };
  sheet(s, 24, wound.length - 1, folds, paint, 0.6);
  s.ring([0, 50, 0], 3.7, 0.45, tint(paint, 0.7), 0.6, 14);
  const handle = [
    0, 70, 0, 0, 80, 0, 1.6, 85, 0, 5.2, 86.4, 0, 8.4, 84, 0, 8.6, 80, 0,
  ];
  hose(s, handle, 1.15, wood(OAK, 2));
  s.ball([8.6, 80, 0], 1.15, ...wood(OAK, 2), 8);
}

/** A long coat. The hook that it hangs from is at 0, 0, 0 and its front is
 * towards +Z. */
function coat(s: Sculpt, paint: Paint) {
  // How far down, and half its width and its depth.
  const shape = triples([
    -3, 5, 3, 1, 7.4, 4.4, 5, 13, 5.4, 10, 17.6, 6, 18, 18.6, 6.4, 34, 18, 6.6,
    52, 18.6, 7.2, 76, 21, 8.2, 100, 23.4, 9,
  ]);
  /** Round it from +X with `u`, and up from its hem. */
  const at = (u: number, v: number, puff = 0, rise = 0): Point => {
    const [down, wide, deep] = along(shape, 1 - v);
    const a = u * TAU,
      loose = 0.13 * (1 - v) ** 1.4;
    const fold =
      1 + loose * (Math.sin(a * 7 + 0.6) + 0.5 * Math.sin(a * 12 + v * 4));
    return [
      Math.cos(a) * (wide * fold + puff),
      rise - down + 0.8 * (1 - v) * Math.sin(a * 3),
      Math.sin(a) * (deep * fold + puff),
    ];
  };
  sheet(s, 48, 16, at, paint, CLOTH);
  // One front over the other, with buttons. It's open above them.
  const dark = tint(paint, 0.62),
    pale = tint(paint, 0.87);
  const [FRONT, SHUT, NECK] = [0.25, 0.44, 0.46];
  const seam = steps(8, (t) => at(0.265, SHUT * (1 - t), 0.1));
  s.tube(seam, 0.28, dark, CLOTH, 5);
  for (const v of [0.41, 0.33, 0.25])
    s.egg(at(0.225, v, 0.35), [1.2, 1.2, 0.5], 0x3b2a1e, 0.35, 8);
  const open = (v: number) => 0.075 * v ** 0.8;
  const lining = (u: number, v: number) =>
    at(FRONT + open(v) * (2 * u - 1), SHUT + NECK * v, 0.3);
  sheet(s, 4, 6, lining, dark, CLOTH);
  const sleeve = [
    11, -9.4, 0, 17.6, -15.4, 0.4, 22, -34, 2, 23.6, -54, 4, 23, -72, 6.4,
  ];
  for (const side of [-1, 1]) {
    const lapel = (u: number, v: number) => {
      const wide = 0.085 * Math.sin(Math.PI * (0.08 + 0.74 * v)),
        k = side > 0 ? u : 1 - u;
      return at(FRONT + side * (open(v) + wide * k), SHUT + NECK * v, 0.8);
    };
    sheet(s, 4, 6, lapel, pale, CLOTH);
    const pocket = at(FRONT - side * 0.1, 0.29, 0.5);
    s.group(pocket, [0, side * 0.45, side * 0.08], () =>
      block(s, zero, [9, 4, 0.8], cloth(pale), 0.3),
    );
    const path = sleeve.map((v, i) => (i % 3 ? v : v * side));
    hose(s, path, [3, 5.6, 5.8, 5.4, 5.5], cloth(paint), 14);
  }
  // The collar comes up from the lapels, turns over and goes down inside: how
  // far up the coat, how far out, and how much higher.
  const fold = triples([
    0.76, 1.5, 0, 0.86, 2.2, 0.2, 1, 1.8, 1.4, 1, 1, 1.8, 1, 0.4, 1, 0.92, 0.3,
    0,
  ]);
  const collar = (u: number, v: number) => {
    const [up, out, higher] = along(fold, v);
    const point = 0.09 * (1 - v) * Math.abs(2 * u - 1) ** 5;
    return at(FRONT + 0.06 + 0.88 * u, up - point, out, higher);
  };
  sheet(s, 20, 10, collar, pale, CLOTH);
}

/** A felt hat, whose crown is hollow above 0, 0, 0. */
function hat(s: Sculpt, paint: Paint) {
  // Out over the brim, up the crown, and into the dent on top.
  const shape = pairs([
    -0.4, 9, -0.6, 11, -0.4, 14, 0.6, 16, 0.9, 15.8, 0, 13, 0, 10, 0.4, 9.2, 6,
    8.6, 10, 7.6, 11.6, 6, 11.4, 4, 10, 1.6, 9.8, 0,
  ]);
  const felt = (u: number, v: number): Point => {
    const [y, r] = along(shape, v);
    const [c, d] = [Math.cos(u * TAU), Math.sin(u * TAU)];
    const up = Math.max(0, y / 11),
      brim = 1.4 * ((c * Math.max(0, r - 9)) / 7) ** 2;
    // Longer than it's wide, and pinched in front.
    const pinch = 1 - 0.16 * up ** 3 * Math.max(0, d) ** 2;
    return [c * r * 0.9 * pinch, y + brim - up * 1.2 * d, d * r * 1.06];
  };
  sheet(s, 32, shape.length - 1, felt, paint, CLOTH);
  const ribbon = (u: number, v: number): Point => {
    const r = 9.3 - v * 0.4;
    return [
      Math.cos(u * TAU) * r * 0.92,
      0.4 + v * 3,
      Math.sin(u * TAU) * r * 1.08,
    ];
  };
  sheet(s, 32, 1, ribbon, ...BLACK);
}

/** A stand of bent wood, for what people wear outside. */
export function coatStand(s: Sculpt) {
  const beech: Stuff = [0x5a3522, 0.28];
  turned(
    s,
    zero,
    [
      50, 0, 50, 1.6, 51.4, 2.3, 100, 2.3, 168, 2.1, 169, 2.8, 170, 2.8, 171,
      1.6, 173, 2.4, 175, 2, 176, 0,
    ],
    beech,
    18,
  );
  /** Four of the same, from the pole out: `path` says how far out and how high. */
  const four = (turn: number, r: number, path: number[]) => {
    const points = pairs(path).map(([out, y]): Point => [out, y, 0]);
    for (let i = 0; i < 4; i++)
      s.group(zero, [0, (i / 4 + turn) * TAU, 0], () => {
        hose(s, points.flat(), r, beech, 8, 2);
        s.ball(points.at(-1)!, r, ...beech, 8);
        // Hooks have two ends, and what begins at the pole has one.
        if (points[0]![0] > 5) s.ball(points[0]!, r, ...beech, 8);
      });
  };
  four(
    0.125,
    1.5,
    [3.2, 92, 3.6, 74, 9, 60, 15, 48, 15.6, 34, 14, 20, 18, 8, 26, 2, 31, 1.6],
  );
  // Each is a small hook below and a big one above.
  four(
    0,
    1.2,
    [
      19.4, 153, 19.6, 147.6, 15, 144.6, 9, 146.6, 4, 153, 3.2, 161, 6, 168.6,
      12, 172, 16.8, 175, 17, 178.8,
    ],
  );
  s.ring([0, 40, 0], 17.4, 1, ...beech, 32);
  s.ring([0, 64, 0], 7.6, 0.9, ...beech, 20);

  s.group([0, 151, 19.4], zero, () => coat(s, 0xab8152));
  s.group([-17, 168.4, 0], [0.1, 0.5, 0.3], () => hat(s, 0x5d5f55));
  // It leans against the ring.
  s.group([-9, 0.1, 0], [0, 0, 0.1], () => umbrella(s, 0x2c4a44));
  // Over the hollow of a hook, and down on both sides.
  s.group([14.4, 0, 0], [0, 0.45, 0], () =>
    woven(
      s,
      [
        0, 92, -4.6, 0, 120, -4.2, 0, 140, -3, 0, 147.6, 0, 0, 139, 3, 0, 122,
        4, 0, 104, 4.4,
      ],
      [-10, 0, 0],
      [4, 4, 16, 3, 90, 3, 10, 4, 4],
      [RUST, LINEN, RUST, PETROL, RUST, PETROL, RUST, LINEN, RUST],
    ),
  );
}

/** An old drawing board on two iron legs. The middle of its top is 95 high, and
 * its low edge is at +Z. */
export function draughtingTable(s: Sculpt) {
  const pine = 0xdcbd8c,
    ledge = tint(pine, 0.86);
  const feet = [
    0, 1.6, -33, 0, 4.4, -27, 0, 13, -13, 0, 18, 0, 0, 13, 13, 0, 4.4, 27, 0,
    1.6, 33,
  ];
  const post = [
    14, 3.4, 20, 3.6, 21, 4.4, 23, 4.4, 24, 3, 26, 2.5, 60, 2.2, 61, 3.4, 63,
    3.4, 64, 2.6, 78, 2.4, 82, 2.4,
  ];
  for (const x of [-38, 38])
    s.group([x, 0, 0], zero, () => {
      hose(s, feet, [1.6, 1.9, 2.5, 3, 2.5, 1.9, 1.6], IRON, 10);
      for (const z of [-33, 33])
        turned(s, [0, 0, z], [0, 0, 0, 3.2, 1, 3.2, 2.6, 2, 3.2, 0], IRON, 14);
      turned(s, zero, post, IRON, 14);
      // A disc sets how steep the board is.
      wheel(s, "x", [0, 84, 0], 7.4, 1.6, IRON, 28);
      wheel(s, "x", [0, 84, 0], 1.8, 6, BRASS, 12);
    });
  rod(s, [-38, 22, 0], [38, 22, 0], 1.4, IRON, 10);
  rod(s, [-38, 62, 0], [38, 62, 0], 1, IRON, 10);
  // A handwheel to clamp it.
  wheel(s, "x", [43, 84, 0], 1.3, 6, IRON, 10);
  s.group([45, 84, 0], [0, 0, TAU / 4], () => {
    s.ring(zero, 6, 0.8, ...IRON, 22);
    for (const [x, z] of arc(0, 0, 6, 0, 2 / 3, 2))
      rod(s, zero, [x, 0, z], 0.6, IRON, 6);
  });

  // From here on Z is up from the board, and Y goes up along it.
  s.group([0, 95, 0], [(25 / 360 - 1 / 4) * TAU, 0, 0], () => {
    block(s, [0, 0, -1.5], [113, 85, 3], wood(pine, 1), 0.3);
    for (const x of [-58.2, 58.2])
      block(s, [x, 0, -1.5], [3.6, 85, 3.1], wood(ledge, 3), 0.4);
    for (const x of [-38, 38])
      block(s, [x, 0, -4.9], [5, 66, 3.8], wood(OAK, 3), 0.4);
    block(s, [0, -43.2, 0], [116, 1.6, 5.4], wood(ledge, 1), 0.4);
    s.group([3, 5, 0.1], [0, 0, 0.012], () => {
      cutout(s, patch(0, 0, 88, 62), 0, PAPER);
      s.group(zero, zero, () => drawing(s, 1, INK), 2);
      patch(0, 0, 86.8, 60.8).forEach(([x, y], i) =>
        s.group([x, y, 0.12], [0, 0, ((i % 2 ? -1 : 1) * TAU) / 8], () =>
          cutout(s, patch(0, 0, 7, 2.4), 0, 0xe2cf94, 0.6),
        ),
      );
    });
    // The ruler hangs on two cords that run round pulleys at the top.
    const at = -19;
    block(s, [0, at, 0.9], [114, 6, 0.8], wood(0xcda267, 1), 0.15);
    for (const y of [-3.4, 3.4])
      block(s, [0, at + y, 0.7], [114, 1, 0.4], [0xb9cfc6, 0.1]);
    for (const x of [-54.6, 54.6]) {
      rod(s, [x, -41, 0.8], [x, 40, 0.8], 0.14, [LINEN, 0.7], 5);
      for (const [y, r] of [
        [-41, 1.3],
        [40, 1.3],
        [at, 1.1],
      ] as const)
        wheel(s, "z", [x, y, 0.9], r, 1.6, BRASS, 14);
    }
    // A set square on it, with a hole in the middle.
    const square = (k: number, z: number) =>
      pairs([-9, -3, 13, -3, -9, 19]).map(([x, y]): Point => [
        x * k - 24,
        y * k - 12,
        z,
      ]);
    const [outer, inner, foot] = [
      square(1, 0.6),
      square(0.52, 0.6),
      square(1, 0.3),
    ];
    for (const [i, k] of pairs([0, 1, 1, 2, 2, 0]))
      for (const [a, b] of [
        [inner, outer],
        [outer, foot],
      ] as const) {
        const [p, q, r] = [a[i]!, a[k]!, b[k]!];
        s.quad(
          p,
          b[i]!,
          r,
          q,
          cross(minus(b[i]!, p), minus(r, p)),
          0xd59a4e,
          0.08,
        );
      }
    // Pencils and a rubber against the ledge.
    for (const [x, long, paint] of [
      [30, 17, PETROL],
      [8, 15, MUSTARD],
      [-12, 16.4, RUST],
    ] as const)
      s.tube(
        [long, 0, 0, -2, -2.5].map((v): Point => [x + v, -41.7, 0.5]),
        [0.42, 0.42, 0.42, 0.13, 0.02],
        paint,
        0.4,
        6,
      );
    block(s, [-30, -40.9, 0.45], [6, 2.4, 0.9], [PAPER, 0.6], 0.3);
  });

  // A small lamp, clamped to the upper edge.
  block(s, [47, 111, -38.6], [4.4, 6, 4.4], IRON, 0.5);
  const arm = triples([
    47, 113, -38.6, 47, 120, -38.6, 44, 146, -52, 26, 156, -22,
  ]);
  s.tube(arm, 0.7, ...IRON, 8);
  for (const joint of arm.slice(1)) wheel(s, "x", joint, 1.2, 2.4, BRASS, 12);
  s.group([24, 155, -18.6], [0.5, 0.5, 0], () => {
    const shade = [
      -11, 9.4, -10.4, 9.6, -5, 7.4, -1, 3.4, 2, 2.6, 3, 1.6, 3, 0,
    ];
    turned(s, zero, shade, IRON);
    turned(s, zero, [-1.4, 3, -5, 7, -10.8, 9.2], [0xf2ead8, 0.4]);
    s.ball([0, -6.4, 0], 3, 0xffe6bd, GLOW + 0.5, 12);
  });
}

/** Four mitred bars round a picture of `w` by `h`. They are 2.4 deep. */
function frame(
  s: Sculpt,
  w: number,
  h: number,
  bar: number,
  [paint, finish]: Stuff,
) {
  // How far out from the picture, and how far from the wall.
  const profile = pairs([0, 1, 0, 2, 0.3, 2.4, bar - 0.4, 2.4, bar, 2, bar, 0]);
  for (let side = 0; side < 4; side++)
    s.group(zero, [0, 0, (side * TAU) / 4], () => {
      const [half, high] = side % 2 ? [h / 2, w / 2] : [w / 2, h / 2];
      const face = (u: number, v: number): Point => {
        const [out, z] = along(profile, v);
        return [(1 - u * 2) * (half + out), high + out, z];
      };
      sheet(s, 1, profile.length - 1, face, paint, finish);
    });
}

/** A square of coloured paper that sticks along its top. */
function note(s: Sculpt, at: Point, turn: number, paint: Paint) {
  s.group(at, [-0.1, 0, turn], () => {
    cutout(s, patch(0, -3.8, 7.6, 7.6), 0.05, paint);
    for (let i = 0; i < 3; i++)
      scribble(s, [2.8, -1.8 - i * 1.9, 0.12], i > 1 ? 3 : 5.4, 0.8);
  });
}

/** Black, blue, red and green. */
const PENS = [0x2b2d31, 0x2c5fa8, 0xc2392f, 0x3a8552] as const;

/** A plan that isn't finished, on 146 by 96 of a whiteboard at Z 1. */
function sketches(s: Sculpt) {
  const [w, h, Z] = [146, 96, 1.1];
  const [black, blue, red, green] = PENS;
  const marker = (points: Spot[], paint: Paint, wide = 0.6, over = 0) =>
    pen(s, points, Z + over, paint, wide, 0.4);
  const arrow = (from: Spot, to: Spot, paint: Paint) => {
    marker([from, to], paint, 0.6, 0.07);
    const turn = Math.atan2(from[1] - to[1], from[0] - to[0]) / TAU;
    const [a, b] = arc(...to, 3.4, turn - 0.08, turn + 0.08, 1);
    marker([a!, to, b!], paint, 0.6, 0.07);
  };

  // On the left a house with a wing, in the light of the sun.
  s.group([w * 0.29, h * 0.17, 0], zero, () => {
    for (const n of [
      [25, -13, 24, 8, 8, 8.4, 8.4, -13.4, -26, -13],
      [26.4, 7, 16, 18.4, 6, 7.4],
      [16.4, 18, -4, 17, -8, 3.4],
      [8.4, 3.6, -22, 3, -21.6, -13],
      [20, -13, 20, -4, 15, -4, 15, -13],
    ])
      marker(pairs(n), black, 0.7);
    for (const x of [2.4, -5.6, -13.6])
      marker(closed(patch(x, -4.6, 5.6, 7)), blue);
    marker(closed(patch(16.4, 3, 5, 4)), blue);
    marker(arc(-18, 15, 3.6, 0, 1.04, 16), red);
    for (let i = 0; i < 3; i++)
      arrow([-15.6 - i * 2.4, 10], [-12 - i * 3.4, 4.2], red);
    const grass = Array.from({ length: 24 }, (_, i): Spot => [
      25 - i * 2.2,
      i % 2 ? -14.4 : -16.2,
    ]);
    marker(grass, green);
  });
  scribble(s, [w * 0.44, h * 0.43, Z], w * 0.2, 3, black);

  // On the right rooms as bubbles, and what is next to what.
  for (const [x, y, a, b, paint] of [
    [-0.12, 0.28, 13, 8, blue],
    [-0.31, 0.32, 11, 7, green],
    [-0.22, 0.02, 15, 9, red],
    [-0.41, 0.08, 8, 6, blue],
  ] as const) {
    const bubble = arc(0, 0, 1, 0, 1.06, 26).map(([c, d], i): Spot => [
      w * x + c * a * (1 + i * 0.003),
      h * y + d * b,
    ]);
    marker(bubble, paint, 0.7);
    scribble(s, [w * x + a * 0.55, h * y, Z], a * 1.1, 1.8, black);
  }
  for (const [a, b, c, d] of [
    [-0.215, 0.29, -0.225, 0.3],
    [-0.13, 0.18, -0.18, 0.13],
    [-0.31, 0.235, -0.26, 0.13],
    [-0.335, 0.03, -0.352, 0.05],
  ] as const)
    arrow([w * a, h * b], [w * c, h * d], black);

  // Below, who does what until when.
  const from = w * 0.44,
    day = w * 0.055;
  for (let i = 0; i < 10; i++) {
    const x = from - i * day;
    marker(pairs([x, -h * 0.13, x, -h * 0.4]), 0x9aa0a6, 0.4);
  }
  for (const [i, [start, days, paint]] of (
    [
      [0, 3, blue],
      [2, 3, green],
      [4, 4, red],
      [7, 2, blue],
    ] as const
  ).entries()) {
    const at = [
      from - (start + days / 2) * day,
      -h * (0.17 + i * 0.065),
    ] as const;
    cutout(s, patch(...at, days * day - 1, h * 0.035), Z + 0.1, paint, 0.4);
  }
  for (const [i, paint] of [
    0xf2d95c, 0xef9f8f, 0x9fcf9a, 0xf2d95c, 0x9cc7e0, 0xf2d95c,
  ].entries()) {
    const y = -h * (0.12 + Math.floor(i / 3) * 0.13) + (i % 2);
    const at: Point = [-w * 0.16 - (i % 3) * 9.4, y, Z];
    note(s, at, 0.07 * Math.sin(i * 3 + 1), paint);
  }
  for (const [i, paint] of [red, blue, black].entries()) {
    const at: Point = [-w * 0.47, -h * (0.14 + i * 0.05), Z + 0.4];
    wheel(s, "z", at, 1.5, 0.8, [paint, 0.3]);
  }
}

/** A whiteboard of 150 by 100, drawn round its middle. */
export function whiteboard(s: Sculpt) {
  const [w, h] = [146, 96];
  cutout(s, patch(0, 0, w, h), 1, 0xf8f9f8, 0.12);
  frame(s, w, h, 2, STEEL);
  sketches(s);

  // The tray, with pens and a sponge.
  const y = -50.2,
    long = 87.6;
  block(s, [0, y, 4], [long, 0.8, 8], STEEL, 0.2);
  block(s, [0, y + 0.9, 7.7], [long, 1.8, 0.6], STEEL, 0.2);
  for (const [i, paint] of PENS.entries())
    s.group([19 - i * 14.5, y + 1.3, 4], [0, 0.07 * Math.sin(i * 5), 0], () => {
      wheel(s, "x", zero, 0.9, 9, [0xf4f4f2, 0.35], 12);
      wheel(s, "x", [-6, 0, 0], 0.95, 4, [paint, 0.35], 12);
      wheel(s, "x", [4.7, 0, 0], 0.7, 1, [paint, 0.35], 12);
    });
  s.group([long / 2 - 8, y + 0.4, 4], [0, 0.12, 0], () => {
    block(s, [0, 1.2, 0], [11, 2.2, 5], cloth(0x5f6a70), 0.2);
    block(s, [0, 3, 0], [11, 1.6, 5], [0xe6b93c, 0.5], 0.5);
  });
}

/** What someone took a picture of, 12 by 9: a tower, a hill with a house, or
 * steps up to a door. */
function photo(s: Sculpt, kind: number) {
  const shape = (n: number[], layer: number, paint: Paint) =>
    cutout(s, pairs(n), 0.08 + layer * 0.06, paint, 0.35);
  const sky = [0xa9c8dc, 0xe3d6bd, 0xd8c5a4][kind % 3]!;
  cutout(s, patch(0, 0, 12, 9), 0.08, sky, 0.35);
  if (kind % 3 === 0) {
    shape([-6, -4.5, 6, -4.5, 6, -1.4, 2, -0.6, -6, -1.8], 1, 0x6d7d5c);
    shape([-1.6, -3, 1.8, -3, 1.6, 2, -1.4, 2], 2, 0xc7a37c);
    shape([-1.4, 2, 1.6, 2, 0.1, 4], 2, 0x8c4a37);
    shape([-0.3, -1.9, 0.5, -1.9, 0.5, -0.6, -0.3, -0.6], 3, 0x4a3a30);
  } else if (kind % 3 === 1) {
    shape([-6, -4.5, 6, -4.5, 6, 0.6, 1, -0.6, -6, 1.8], 1, 0x8f9a63);
    shape([-6, -4.5, 6, -4.5, 6, -2.4, -6, -1.4], 2, 0x5f7a4a);
    shape([0, -2, 3.4, -2, 3.4, 0.4, 0, 0.4], 3, 0xf1ece0);
    shape([-0.4, 0.4, 3.8, 0.4, 1.7, 2.2], 3, RUST);
  } else {
    cutout(
      s,
      [...arc(0, 2.6, 1.5, 0, 0.5, 8), [-1.5, -2], [1.5, -2]],
      0.14,
      PETROL,
    );
    for (let i = 0; i < 4; i++) {
      const step = patch(0, -2.2 - i * 0.7, 4 + i * 1.6, 0.7);
      cutout(s, step, 0.2, tint(0xb9b2a6, 1 - i * 0.12));
    }
  }
}

/** An old town between its walls, with a river through it, printed on a sheet
 * of `w` by `h`. Drawn round its middle. */
function cityMap(s: Sculpt, w: number, h: number, step: number, seed: number) {
  const rand = seedRandom(seed);
  const layer = (n: number) => 0.1 + n * 0.06;
  const [cx, cy] = [w * 0.06, -h * 0.04];
  const ink = 0x5a4632,
    blank = 0xefe3c6;
  const [left, top] = [w / 2 - step * 0.5, h / 2 - step * 0.5];
  const river = (x: number) => h * (0.13 * Math.sin((x / w) * 5.2 + 0.6) - 0.1);
  const inside = ([x, y]: Spot): Spot => [
    Math.max(-left, Math.min(left, x)),
    Math.max(-top, Math.min(top, y)),
  ];
  // Blocks of houses in rings round the market, with streets between them.
  // Those lean a little, or it would look like a web.
  const spot = (r: number, a: number): Spot => {
    const bent = r * (1 + 0.06 * Math.sin(a * 3 + 1));
    return [cx + Math.cos(a) * bent, cy + Math.sin(a) * bent * 0.88];
  };
  for (let ring = 1; ring * step < w * 0.62; ring++) {
    const count = ring < 3 ? 8 : ring < 6 ? 16 : 32;
    const [r0, r1] = [ring * step, (ring + 0.86) * step];
    for (let i = 0; i < count; i++) {
      const gap = 0.13 / ring;
      const [a0, a1] = [(i / count) * TAU + gap, ((i + 1) / count) * TAU - gap];
      const middle = spot((r0 + r1) / 2, (a0 + a1) / 2);
      const [x, y] = inside(middle);
      if (x !== middle[0] || y !== middle[1]) continue;
      if (Math.abs(y - river(x)) < step * 0.95) continue;
      // Beyond the walls there are more gardens than houses.
      const garden = rand() < (ring > 6 ? 0.55 : 0.12);
      cutout(
        s,
        [spot(r0, a0), spot(r1, a0), spot(r1, a1), spot(r0, a1)].map(inside),
        layer(0),
        tint(garden ? 0xa8b182 : 0xd2a583, 0.88 + rand() * 0.2),
      );
    }
  }
  const bank = (by: number) =>
    steps(24, (t): Spot => {
      const x = left * (1 - t * 2);
      return [x, river(x) + by * step];
    });
  pen(s, bank(0), layer(1), 0x9db8bb, step * 1.1);
  for (const by of [-0.55, 0.55]) pen(s, bank(by), layer(2), ink, step * 0.05);
  for (const k of [-2.6, 0.2, 3.4]) {
    const x = cx + step * k;
    cutout(s, patch(x, river(x), step * 0.3, step * 1.4), layer(3), blank);
  }
  // The walls, with a bastion at every corner, and the edge of the print.
  const walls = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * TAU,
      r = step * (i % 4 === 1 || i % 4 === 2 ? 7.05 : 6.5);
    return inside([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92]);
  });
  pen(s, walls, layer(4), ink, step * 0.14);
  for (const [k, wide] of [
    [0.2, 0.12],
    [0.6, 0.05],
  ] as const) {
    const edge = closed(patch(0, 0, w - step * k, h - step * k));
    pen(s, edge, layer(4), ink, step * wide);
  }
  // A cartouche, and a rose that shows where north is.
  const [x, y] = [left - step * 2.6, top - step * 1.5];
  const title = patch(x, y, step * 4.6, step * 2.2);
  cutout(s, title, layer(5), blank);
  pen(s, closed(title), layer(6), ink, step * 0.08);
  for (const [out, up, long, size] of [
    [1.7, 0.4, 3.4, 0.7],
    [1.2, -0.5, 2.4, 0.4],
  ] as const) {
    const from: Point = [x + step * out, y + step * up, layer(6)];
    scribble(s, from, step * long, step * size, ink);
  }
  const rose: Spot = [step * 1.6 - left, step * 1.7 - top];
  cutout(s, arc(...rose, step * 1.3), layer(5), blank);
  pen(s, arc(...rose, step), layer(6), ink, step * 0.05);
  for (let i = 0; i < 8; i++) {
    const turn = i / 8,
      r = step * (i % 2 ? 0.7 : 1.25);
    const tip = arc(...rose, r, turn, turn, 1)[0]!;
    const [a, b] = arc(...rose, r * 0.24, turn - 0.06, turn + 0.06, 1);
    cutout(s, [rose, a!, tip], layer(7), ink);
    cutout(s, [rose, tip, b!], layer(7), RUST);
  }
}

/** One of the seven kinds of things that hang on a corkboard, about 24 wide and
 * 17 high round 0, 0. `i` makes two of a kind different. It says how high its
 * pin goes, if it has one. */
function clue(s: Sculpt, kind: number, i: number) {
  const cloths = [PETROL, MUSTARD, SAGE, RUST, LINEN];
  const notes = [0xf2d95c, 0xef9f8f, 0x9cc7e0];
  if (kind === 0 || kind === 3) {
    const [under, ink] = kind ? [BLUEPRINT, CHALK] : [PAPER, INK];
    const draw = () => drawing(s, kind ? 2 : i % 2, ink);
    paper(s, [0, 8, 0], [24, 17], under, draw, 0.55);
    return 7.2;
  }
  if (kind === 1) {
    for (const side of [-1, 1])
      s.group(
        [side * 4.6, 7 + side, side * 0.2 + 0.2],
        [0, 0, side * 0.08],
        () =>
          paper(s, zero, [14, 11.4], 0xfdfcf8, () => photo(s, i + side + 1)),
      );
    return 5.4;
  }
  if (kind === 2) {
    for (let k = 0; k < 3; k++)
      s.group(
        [5 - k * 5, 1 - k * 0.6, 0.2 + k * 0.25],
        [0, 0, 0.06 - k * 0.07],
        () => block(s, zero, [7, 10, 0.24], cloth(cloths[(i + k) % 5]!)),
      );
    return 5;
  }
  if (kind === 4) {
    // Bits of wood, which are glued on.
    for (const [k, paint] of [OAK, WALNUT, 0xdcc096, 0x3d2a1e].entries())
      block(
        s,
        [6.6 - k * 4.4, 1 - (k % 2), 0.4],
        [3.8, 11, 0.7],
        wood(paint, 2),
        0.1,
      );
    return;
  }
  if (kind === 5) {
    const draw = () => cityMap(s, 21, 15.4, 1.5, i);
    paper(s, [0, 8, 0], [22, 16.4], 0xe8dcbf, draw);
    return 7.2;
  }
  note(s, [3.4, 5, 0], 0.05, notes[i % 3]!);
  note(s, [-3.4, 4.2, 0.2], -0.09, notes[(i + 1) % 3]!);
  return 3.4;
}

/** A board of cork with everything that a project needs, drawn round its
 * middle. It is at least 60 by 45. */
export function corkboard(
  s: Sculpt,
  width: number,
  height: number,
  seed: number,
) {
  const [w, h] = [width - 4, height - 4];
  const rand = seedRandom(seed);
  const Z = 1.1;
  cutout(s, patch(0, 0, w, h), 1, 0xba8b5b, 0.9);
  frame(s, w, h, 2, wood(OAK, 1));
  for (let i = 0; i < (w * h) / 28; i++) {
    const [x, y] = [(rand() - 0.5) * (w - 2), (rand() - 0.5) * (h - 2)];
    const crumb = arc(x, y, 0.16 + rand() * 0.24, rand(), 1.75, 3);
    cutout(s, crumb, 1.05, rand() > 0.35 ? 0x9a6f45 : 0xcfa673, 0.9);
  }
  const [columns, rows] = [
    Math.max(2, Math.round(w / 35)),
    Math.max(2, Math.round(h / 25)),
  ];
  const [wide, high] = [w / columns, h / rows];
  const size = Math.min(1.3, wide / 26, high / 19);
  const pins: Point[] = [];
  for (let i = 0; i < columns * rows; i++) {
    const row = Math.floor(i / columns);
    const at: Point = [
      ((columns - 1) / 2 - (i % columns)) * wide +
        (rand() - 0.5) * (wide - 25 * size),
      ((rows - 1) / 2 - row) * high + (rand() - 0.5) * (high - 18 * size),
      Z,
    ];
    const turn = (rand() - 0.5) * 0.12;
    s.group(
      at,
      [0, 0, turn],
      () => {
        const top = clue(s, (i * 3 + seed) % 7, i);
        if (!top) return;
        const head = [RUST, MUSTARD, PETROL, LINEN][i % 4]!;
        rod(s, [0, top, 0], [0, top, 1.2], 0.16, [head, 0.3], 5);
        s.ball([0, top, 1.2], 0.46, head, 0.25, 8);
        const up = top * size;
        pins.push([at[0] - turn * up, at[1] + up, Z + 0.75 * size]);
      },
      size,
    );
  }
  // A thread from one to another, which hangs through a little.
  const ends = [pins[0]!, pins.at(-2)!];
  const thread = steps(8, (t): Point => {
    const [x, y, z] = along(ends, t);
    return [x, y - 1.4 * Math.sin(t * Math.PI), z];
  });
  s.tube(thread, 0.12, 0xb8342b, 0.8, 5);
}

/** Architects' drawings in a row, 57 from one to the next, drawn round Y 0. */
export function framedPlans(s: Sculpt, count: number, seed: number) {
  for (let i = 0; i < count; i++)
    s.group([((count - 1) / 2 - i) * 57, 0, 0], zero, () => {
      const [under, ink] =
        (i + seed) % 3 === 2 ? [BLUEPRINT, CHALK] : [0xe9dfc8, INK];
      frame(s, 48, 38, 1.8, BLACK);
      cutout(s, patch(0, 0, 48.6, 38.6), 1.1, 0xf4f0e6, 0.7);
      cutout(s, patch(0, 0.6, 39, 28.4), 1.2, under, 0.7);
      s.group([0, 0.4, 1.2], zero, () => drawing(s, i + seed, ink), 0.94);
    });
}

/** An old map of a city, 114 by 84 with its frame. */
export function mapPoster(s: Sculpt) {
  frame(s, 107, 77, 3.4, wood(WALNUT, 1));
  cutout(s, patch(0, 0, 108, 78), 1.1, 0xe2d3b0, 0.7);
  s.group([0, 0, 1.1], zero, () => cityMap(s, 102, 72, 5, 4));
}

/** The kitchen's plain clock, of another size. */
function clockOf({ s, glass }: Hands, at: Point, across: number) {
  const draw = () => clock({ s, glass });
  s.group(
    at,
    zero,
    () => glass.group(at, zero, draw, across / 32),
    across / 32,
  );
}
/** A plain round clock, 34 across. */
export function wallClock(hands: Hands) {
  clockOf(hands, zero, 34);
}

/** A shelf 28 deep and at least 80 wide. The bottom of its board is at 0, and
 * its brackets are lower. */
export function wallShelf(hands: Hands, width: number, seed: number) {
  const { s } = hands;
  const TOP = 3.2;
  block(s, [0, TOP / 2, 14], [width, TOP, 28], wood(OAK, 1), 0.4);
  for (const x of [14 - width / 2, width / 2 - 14]) {
    block(s, [x, -9, 0.6], [3, 18, 1.2], IRON, 0.2);
    block(s, [x, -0.6, 12], [3, 1.2, 24], IRON, 0.2);
    hose(s, [x, -16, 1, x, -10, 8, x, -1, 20], 0.7, IRON, 7);
  }
  const count = Math.floor(width / 34),
    long = width / 4;
  let x = width / 2 - 3 - count * 3.95;
  s.group([x, TOP, 0], zero, () => boxFiles(s, count));
  x -= count * 3.95 + long / 2;
  s.group([x, TOP, 0], zero, () => books(s, long, seed));
  x -= long / 2;
  block(s, [x - 10, TOP + 0.8, 15], [9, 1.6, 6], wood(WALNUT, 1), 0.3);
  clockOf(hands, [x - 10, TOP + 7.6, 14], 13.4);
  s.group([12 - width / 2, TOP, 15], zero, () =>
    trailing(s, 6.4, 10, 0xb9755a),
  );
}

/** A wooden blind that hangs from 0. */
export function blind(s: Sculpt, width: number, high: number) {
  const Z = 4.2,
    // How far its slats are tilted.
    open = 0.35;
  const lime = 0xc79c69;
  block(s, [0, -2.2, Z - 0.4], [width, 4.4, 5], wood(tint(lime, 0.9), 1), 0.3);
  block(s, [0, -3, Z + 2.8], [width + 1.4, 6, 1], wood(lime, 1), 0.35);
  block(s, [0, 1.1 - high, Z], [width, 2.2, 5], wood(lime, 1), 0.4);
  const rand = seedRandom(9);
  // The lowest one stays clear of the rail below it.
  const [first, last] = [-7.4, 2.6 + 2.5 * Math.sin(open) - high];
  const slats = Math.round((first - last) / 4.3);
  for (let i = 0; i <= slats; i++) {
    const at: Point = [0, first + ((last - first) * i) / slats, Z];
    const paint = tint(lime, 0.93 + rand() * 0.12);
    s.group(at, [open + (rand() - 0.5) * 0.03, 0, 0], () =>
      block(s, zero, [width, 0.3, 5], wood(paint, 1)),
    );
  }
  // Tapes in front and behind carry the slats.
  const tapes = Math.max(2, Math.round(width / 55));
  const reach = 2.5 * Math.cos(open) + 0.2;
  for (let i = 0; i < tapes; i++)
    for (const side of [-1, 1]) {
      const x = (i / (tapes - 1) - 0.5) * (width - 32);
      s.group([x, 0, Z], [0, side < 0 ? TAU / 2 : 0, 0], () =>
        cutout(s, patch(0, -high / 2 - 1, 3, high - 6), reach, LINEN, CLOTH),
      );
    }
  // Cords come out behind the board, to pull it up with and to tilt it.
  for (const [x, long] of [
    [width / 2 - 5, 0.62],
    [width / 2 - 7, 0.6],
    [6 - width / 2, 0.42],
    [8 - width / 2, 0.45],
  ] as const) {
    const [y, z] = [-high * long, Z + 4];
    rod(s, [x, -5.8, Z + 2.8], [x, y, z], 0.16, [LINEN, 0.8], 5);
    const bell = [0, 0, 0, 0.9, 1.6, 1.1, 4, 0.4, 4.2, 0];
    turned(s, [x, y - 4, z], bell, wood(lime, 2), 10);
  }
}

/** An old oriental rug, with fringes at both ends. */
export function rug(s: Sculpt, width: number, length: number) {
  const [red, navy, cream, ochre] = [0x8e4238, 0x35455a, 0xd3c4a2, 0xb08a4c];
  const paints = [cream, ochre, SAGE, red];
  const rand = seedRandom(31);
  const worn = (paint: Paint) => tint(paint, 0.86 + rand() * 0.24);
  const [w, h] = [width / 2, length / 2];
  // Patterns lie side by side, or well above each other. Any closer, and they
  // would flicker.
  const [GROUND, UPON] = [0.8, 0.9];
  const flat = (corners: Spot[], z: number, paint: Paint) =>
    cutout(s, corners, z, paint, CLOTH);
  /** What lies between two outlines, whose corners go together. */
  const between = (a: Spot[], b: Spot[], z: number, paint: Paint) => {
    for (let i = 1; i < a.length; i++)
      flat([a[i - 1]!, a[i]!, b[i]!, b[i - 1]!], z, paint);
  };
  /** Eight petals round a heart. */
  const flower = (x: number, y: number, r: number, i: number, z = UPON) => {
    const petals = worn(paints[i % 4]!);
    for (const turn of [0, 0.125])
      flat(arc(x, y, r, turn, turn + 0.75, 3), z, petals);
    const heart = arc(x, y, r * 0.42, 0, 0.875, 7);
    flat(heart, z + 0.1, worn(paints[(i + 3) % 4]!));
  };

  // From here on X and Y lie on the floor, and Z is up.
  s.group(zero, [-TAU / 4, 0, 0], () => {
    block(s, [0, 0, 0.36], [width, length, 0.7], cloth(navy), 0.3);
    // Bands all round, by how far from the edge they begin and end.
    for (const [from, to, paint] of [
      [1.4, 3, ochre],
      [3, 7, red],
      [7, 8.6, cream],
      [8.6, 21, navy],
      [21, 22.6, cream],
      [22.6, 25.6, ochre],
    ] as const) {
      const edge = (k: number) => closed(patch(0, 0, (w - k) * 2, (h - k) * 2));
      between(edge(from), edge(to), GROUND, paint);
    }
    // The wool of the field was dyed in many lots, which shows as stripes.
    const [x0, y0] = [w - 25.6, h - 25.6];
    const rows = Math.round(y0 / 3.5),
      high = (y0 * 2) / rows;
    for (let i = 0; i < rows; i++)
      flat(patch(0, (i + 0.5) * high - y0, x0 * 2, high), GROUND, worn(red));

    // A border of flowers, with a leaf between two of them.
    for (const [half, across, upright] of [
      [h - 14.8, w - 14.8, true],
      [w - 14.8, h - 14.8, false],
    ] as const) {
      const count = Math.round((half * 2) / 13);
      for (let i = 0; i < count * 2; i++) {
        const side = i < count ? -1 : 1;
        const spot = (a: number, b: number): Spot =>
          upright ? [side * b, side * a] : [-side * a, side * b];
        const at = (((i % count) * 2) / count - 1) * half;
        flower(...spot(at, across), 4.2, i);
        const leaf = pairs([-3, -2.4, -0.8, 1, 3, 2.4, 0.8, -1]).map(([a, b]) =>
          spot(at + half / count + a, across + (i % 2 ? b : -b)),
        );
        flat(leaf, UPON, worn(i % 2 ? SAGE : ochre));
      }
    }

    // Corners and a medallion, in steps.
    const STEPS = pairs([1, 0.18, 0.72, 0.5, 0.42, 0.8, 0, 1]);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const outline = (k: number) =>
          STEPS.map(([p, q]): Spot => [
            a * x0 * (1 - p * k),
            b * (y0 - q * k * x0 * 0.9),
          ]);
        flat([[a * x0, b * y0], ...outline(0.48)], UPON, navy);
        between(outline(0.48), outline(0.54), UPON, cream);
        between(outline(0.54), outline(0.62), UPON, SAGE);
      }
    const size = Math.min(x0 * 0.72, y0 * 0.5);
    const right = [
      ...[...STEPS].reverse(),
      ...STEPS.map(([p, q]): Spot => [p, -q]),
    ];
    const medallion = (k: number) =>
      closed([...right, ...right.map(([p, q]): Spot => [-p, q]).reverse()]).map(
        ([p, q]): Spot => [p * k * size, q * k * size * 1.3],
      );
    for (const [from, to, paint] of [
      [1.06, 1, cream],
      [1, 0.76, navy],
      [0.76, 0.7, ochre],
      [0.7, 0.42, tint(red, 0.86)],
      [0.42, 0.36, cream],
      [0.36, 0, navy],
    ] as const)
      between(medallion(from), medallion(to), UPON, paint);
    flower(0, 0, size * 0.27, 1, UPON + 0.1);
    arc(0, 0, size, 0, 11 / 12, 11).forEach(([x, y], i) =>
      flower(x * 0.54, y * 0.7, 3.2, i % 2, UPON + 0.1),
    );
    // Small flowers over the rest of the field.
    const [columns, lines] = [Math.round(x0 / 7.5), Math.round(y0 / 7.5)];
    for (let i = 0; i < columns * lines; i++) {
      const line = Math.floor(i / columns);
      const x =
          ((((i % columns) + 0.25 + (line % 2) / 2) / columns) * 2 - 1) * x0,
        y = (((line + 0.5) / lines) * 2 - 1) * y0;
      const middle = Math.hypot(x, y / 1.3) < size * 1.12,
        corner = 1 - Math.abs(x) / x0 + (y0 - Math.abs(y)) / (x0 * 0.9) < 0.86;
      if (!middle && !corner) flower(x, y, 2.6, i + line);
    }
    // Fringes, a little tangled.
    const knots = Math.round(width / 1.9);
    for (let i = 0; i < knots * 2; i++) {
      const x = (((i % knots) + 0.5) / knots - 0.5) * (width - 1),
        sway = rand() - 0.5;
      const long = [h - 0.2, h + 2.4, h + 5 + rand()];
      const thread = long.map((y, k): Spot => [
        x + sway * 0.6 * k * k * 0.8,
        i < knots ? y : -y,
      ]);
      pen(s, thread, 0.3 + (i % 2) * 0.1, worn(cream), 1, CLOTH);
    }
  });
}

/** A sheet of paper, crushed into a ball. */
function crumpled(s: Sculpt, [x, y, z]: Point, r: number, seed: number) {
  const rand = seedRandom(seed);
  const [AROUND, UP] = [8, 6];
  const spots = Array.from({ length: (UP + 1) * AROUND }, (_, i): Point => {
    const row = Math.floor(i / AROUND),
      up = (row / UP - 0.5) * Math.PI + (rand() - 0.5) * 0.3;
    // Creases go in and out by turns.
    const a = (((i % AROUND) + rand() * 0.7) / AROUND) * TAU,
      far = r * ((i + row) % 2 ? 0.7 + rand() * 0.2 : 0.88 + rand() * 0.16);
    return [
      x + Math.cos(a) * Math.cos(up) * far,
      y + Math.sin(up) * far,
      z + Math.sin(a) * Math.cos(up) * far,
    ];
  });
  const paint = tint(PAPER, 0.9 + rand() * 0.1);
  for (let i = 0; i < UP * AROUND; i++) {
    const next = i % AROUND === AROUND - 1 ? i + 1 - AROUND : i + 1;
    const [a, b, c, d] = [i, i + AROUND, next + AROUND, next].map(
      (k) => spots[k]!,
    ) as [Point, Point, Point, Point];
    // Every crease shows, because each part has one direction.
    for (const [p, q] of [
      [b, c],
      [c, d],
    ] as const) {
      const first = s.size,
        n = cross(minus(p, a), minus(q, a));
      for (const spot of [a, p, q]) s.vertex(spot, n, paint, 0.85);
      s.join(first, first + 1, first + 2, first + 2);
    }
  }
}

/** A bin of wire, full of paper. Two balls missed it. */
export function paperBin(s: Sculpt) {
  const HIGH = 32;
  const radius = (y: number) => 11.6 + (y / HIGH) * 3.2;
  turned(s, zero, [0.1, 0, 0.1, 11.6, 1, 11.7, 1, 0], BLACK, 28);
  for (const y of [5.4, 10.8, 16.2, 21.6, 27, HIGH - 0.5]) {
    const hoop = arc(0, 0, radius(y), 0, 1, 24);
    const path = hoop.map(([x, z]): Point => [x, y, z]);
    s.tube(path, y > 30 ? 0.55 : 0.2, ...BLACK, 5);
  }
  for (const [c, d] of arc(0, 0, 1, 0, 31 / 32, 31)) {
    const at = (y: number): Point => [c * radius(y), y, d * radius(y)];
    rod(s, at(0.5), at(HIGH - 0.5), 0.2, BLACK, 5);
  }
  // In layers: how many, how far out and how high.
  let seed = 1;
  for (const [count, out, y] of [
    [4, 6.2, 6.4],
    [4, 6.8, 15],
    [4, 7.4, 23.6],
    [3, 6.4, 31.4],
  ] as const)
    for (const [x, z] of arc(0, 0, out, y * 0.31, y * 0.31 + 1, count).slice(1))
      crumpled(s, [x, y, z], 5.4, seed++);
  crumpled(s, [-21, 4.1, 8], 4.2, 40);
  crumpled(s, [-9, 3.9, 20], 3.9, 41);
}

/** A rolled drawing that stands at 0, 0, 0, with an elastic band. */
function roll(s: Sculpt, r: number, long: number, paint: Paint) {
  const [thin, deep] = [r * 0.86, long - 6];
  const side = [0, r, long, r, long, r, long, thin, long, thin, deep, r * 0.8];
  turned(s, zero, side, [paint, 0.8], 14);
  turned(s, zero, [deep, r * 0.82, deep, 0], [tint(paint, 0.3), 0.9], 14);
  s.ring([0, long * 0.72, 0], r, 0.16, RUST, 0.6, 12);
}

/** Two boxes from the move, one on the other. The upper one is still full. */
export function boxes(s: Sculpt, seed: number) {
  const card = (light = 1): Stuff => [tint(0xb98f62, light), 0.85];
  const [W, H, D] = [50, 34, 36];
  const rand = seedRandom(seed);
  /** This way up, a glass that breaks, a list, and holes to carry it by. */
  const print = () => {
    s.group([0, 0, D / 2 + 0.06], zero, () => {
      const ink = 0x4a3626;
      for (const shape of [
        patch(-14, 9, 1.4, 5),
        patch(-9, 9, 1.4, 5),
        pairs([-16, 11.4, -12, 11.4, -14, 14.6]),
        pairs([-11, 11.4, -7, 11.4, -9, 14.6]),
        patch(-11.5, 5.4, 9, 0.8),
        pairs([-20, 14.4, -20.5, 10, -22, 8.6, -23.5, 10, -24, 14.4]),
        patch(-22, 7.4, 0.6, 3),
        patch(-22, 5.7, 3, 0.6),
      ])
        cutout(s, shape, 0, ink);
      cutout(s, patch(0, H - 3.6, 5, 7), 0, 0xa9743f, 0.3);
      cutout(s, patch(14, 11, 15, 10), 0, PAPER);
      cutout(s, patch(14, 14.9, 15, 2.2), 0.06, PETROL);
      for (let i = 0; i < 3; i++)
        scribble(s, [20, 12 - i * 2.4, 0.06], 11 - i * 2, 1.4);
    });
    for (const side of [-1, 1])
      s.group(
        [side * (W / 2 + 0.06), H - 9, 0],
        [0, (side * TAU) / 4, 0],
        () => {
          const hole = arc(0, 0, 1.6, 0, 0.95, 19);
          const long = hole.map(([x, y]): Spot => [x + Math.sign(x) * 3, y]);
          cutout(s, long, 0, 0x2a1d12);
        },
      );
  };
  s.group(zero, [0, (rand() - 0.5) * 0.1, 0], () => {
    block(s, [0, H / 2, 0], [W, H, D], card(), 0.3);
    print();
  });
  s.group([rand() - 0.5, H, 0], [0, 0.16 + rand() * 0.12, 0], () => {
    for (const side of [-1, 1]) {
      block(s, [0, H / 2, side * (D / 2 - 0.3)], [W, H, 0.6], card());
      block(s, [side * (W / 2 - 0.3), H / 2, 0], [0.6, H, D - 1.2], card());
      // Its flaps hang open.
      s.group([0, H, (side * D) / 2], [side * (2 + rand() * 0.4), 0, 0], () =>
        block(s, [0, 8.6, 0], [W - 0.6, 17.4, 0.5], card(1.06)),
      );
      s.group([(side * W) / 2, H, 0], [0, 0, -side * (1.9 + rand() / 2)], () =>
        block(s, [0, 8.6, 0], [0.5, 17.4, D - 0.6], card(1.06)),
      );
    }
    block(s, [0, H - 12, 0], [W - 1.2, 0.5, D - 1.2], card(0.8));
    print();
    // Folders at one end, and rolls at the other.
    for (let i = 0; i < 9; i++) {
      const folder: Stuff = [
        [0xd9bd84, SAGE, 0xd9bd84, RUST, 0xe7dcc0][i % 5]!,
        0.8,
      ];
      const high = H + 1 + rand() * 4;
      s.group([22.2 - i * 2.2, 8, 0], [0, 0, 0.012 * i], () => {
        block(s, [0, high / 2, 0], [1.7, high, 30], folder);
        block(s, [0.4, high + 0.8, 9 - (i % 4) * 6], [0.3, 1.8, 6], folder);
        block(s, [-0.2, high + 0.2, 0], [0.9, 0.8, 28.4], [PAPER, 0.9]);
      });
    }
    for (const [x, z, r, long, paint] of [
      [-9, -9, 3.4, 43, PAPER],
      [-17, -10, 2.8, 53, BLUEPRINT],
      [-8, 0, 2.6, 49, 0xe9dfc8],
      [-16, 1, 3.8, 40, PAPER],
      [-20, 11, 2.4, 46, LINEN],
      [-9, 10, 3.2, 52, PAPER],
    ] as const) {
      const lean: Point = [(rand() - 0.5) * 0.16, 0, 0.06 + rand() * 0.12];
      s.group([x, H - 21, z], lean, () => roll(s, r, long, paint));
    }
  });
}

/** A strap of leather that follows `path`. */
function strap(s: Sculpt, path: number[], across: Point, stuff: Stuff) {
  const { skin, spans } = band(path, across, 0.4);
  sheet(s, 6, spans, skin, ...stuff);
}

/** A leather bag that leans on the wall. */
export function satchel(s: Sculpt) {
  const hide: Stuff = [0x7a4a2b, 0.45],
    dark: Stuff = [tint(0x7a4a2b, 0.72), 0.45];
  const [W, H, D] = [38, 28, 10];
  s.group([0, 1, 10.8], [-0.2, 0, 0], () => {
    const front = D / 2;
    block(s, [0, H / 2, 0], [W, H, D], hide, 2.4);
    for (const z of [0.8 - front, front - 0.8]) {
      const seam = arc(0, 0, 1, 0, 1, 36).map(([x, y]): Point => [
        (W / 2 - 0.2) * squared(x, 9),
        H / 2 + (H / 2 - 0.2) * squared(y, 9),
        z,
      ]);
      s.tube(seam, 0.45, ...dark, 5);
    }
    // The flap comes over the top and hangs in front, with round corners. This
    // is where it goes, as height and depth.
    const drop = [
      21, -5.4, 27, -5.3, 28.7, -3, 28.8, 3, 26.6, 5.6, 18, 5.9, 9, 5.7,
    ];
    const over = bend(
      pairs(drop).map(([y, z]): Point => [0, y, z]),
      4,
    );
    const flap = (u: number, v: number, lift = 0, inset = 0): Point => {
      const [, y, z] = along(over, v);
      const round = Math.max(0, v * 6 - 5);
      const half =
        W / 2 + 0.3 - inset - 5 * (1 - Math.sqrt(1 - 0.98 * round ** 2));
      return [(1 - u * 2) * half, y, z + lift];
    };
    sheet(s, 6, 24, (u, v) => flap(u, 1 - v), ...hide);
    const thread = [0, 1].flatMap((side) =>
      steps(12, (t) => flap(side, 0.5 + 0.48 * Math.abs(side - t), 0.12, 0.9)),
    );
    s.tube(thread, 0.12, 0xd0b184, 0.8, 5);
    for (const x of [-10, 10]) {
      // Straps with buckles, sewn on the flap and pushed through a loop below.
      const z = front + 1.1;
      const path = [x, 24, z + 0.2, x, 12, z + 0.4, x, 6, z, x, 4, z - 0.2];
      strap(s, path, [3, 0, 0], dark);
      block(s, [x, 7.4, z], [4.4, 1.2, 1.2], dark, 0.3);
      block(s, [x, 13.4, z + 0.6], [4.6, 0.5, 0.5], BRASS);
      block(s, [x, 10.2, z + 0.6], [4.6, 0.5, 0.5], BRASS);
      for (const side of [-2.2, 0, 2.2])
        block(s, [x + side, 11.8, z + 0.6], [0.5, 3.6, 0.5], BRASS);
    }
    // A handle on top.
    const grip = [
      -7, 28.6, 0, -6.4, 31.6, 0, 0, 33, 0, 6.4, 31.6, 0, 7, 28.6, 0,
    ];
    hose(s, grip, 0.9, dark);
    for (const x of [-7, 7])
      block(s, [x, H + 1.1, 0], [2.4, 0.8, 3], BRASS, 0.2);
    for (const x of [-W / 2 - 0.4, W / 2 + 0.4])
      block(s, [x, H - 5, 0], [0.8, 5, 2.6], BRASS, 0.2);
  });
  // The long strap lies on the floor in front of it.
  strap(
    s,
    [
      19.9, 23.6, 6.2, 22, 12, 10, 23.4, 3, 14, 21, 0.3, 20, 10, 0.3, 25, -6,
      0.3, 23, -19, 0.3, 26, -25, 0.6, 20, -23.6, 9, 12, -19.9, 23.6, 6.2,
    ],
    [0, 0, 3],
    dark,
  );
}

/** One leaf of a monstera, with slits between its ribs. It starts at 0, 0, 0,
 * hangs towards +Z and faces up. */
function monstera(s: Sculpt, long: number, paint: Paint) {
  const RIBS = 6;
  /** `t` along its middle, and `k` out to one side, from 0 to 1. */
  const at = (t: number, k: number, side: number): Point => {
    const wide = long * 0.5 * Math.sin(Math.PI * (0.2 + 0.78 * t)) ** 0.75;
    // Ribs lead forwards, except next to the stalk.
    const on = t + k * (0.26 * t - 0.17 * (1 - t) ** 2);
    const up = 0.1 * k - 0.16 * k * k - 0.42 * on * on;
    return [side * wide * k, long * up, long * on];
  };
  // How far out, and how much narrower on both edges.
  const rows = pairs([0, 0, 0.32, 0, 0.66, 0.8, 0.94, 1.15, 1.02, 1.5]);
  for (const side of [-1, 1])
    for (let i = 0; i < RIBS; i++) {
      const gap = 0.055 * Math.min(1, (RIBS - i) / 3),
        first = s.size;
      rows.forEach(([k, narrow], j) => {
        for (const t of [
          i / RIBS + gap * narrow,
          (i + 1) / RIBS - gap * narrow,
        ])
          s.vertex(
            at(t, k, side),
            [side * (0.5 * k - 0.15), 1, 0.7 * t],
            paint,
            LEAF,
            0.5 + (side * k) / 2,
            t,
          );
        const n = first + j * 2;
        if (j) s.join(n - 2, n - 1, n + 1, n);
      });
    }
}

/** A monstera that climbs up a post, in a basket. 170 high. */
export function bigPlant(s: Sculpt) {
  basket(s, 19, 30, 0xb58a56);
  turned(s, zero, [26, 18, 26.6, 10, 27, 0], [0x33261c, 0.95], 28);
  const post = [26, 2.6, 128, 2.4, 129.4, 1.6, 129.6, 0];
  turned(s, zero, post, [0x6a4c33, 0.95], 12);
  const rand = seedRandom(12);
  const LEAVES = 22;
  for (let i = 0; i < LEAVES; i++) {
    const up = i / (LEAVES - 1),
      a = i * 2.4 + rand() * 0.5;
    const from = 34 + up * 92,
      out = (21 - up * 9) * (0.85 + rand() * 0.3),
      rise = 18 + up * 22 + rand() * 8;
    const stalk = (r: number, y: number): Point => [
      Math.cos(a) * r,
      from + y,
      Math.sin(a) * r,
    ];
    const path = [
      stalk(2, 0),
      stalk(out * 0.45, rise * 0.62),
      stalk(out * 0.88, rise * 0.96),
      stalk(out, rise),
    ];
    hose(s, path.flat(), 0.62, [0x5d8443, 0.5], 6);
    const hangs = 0.12 + rand() * 0.35 - up * 0.35;
    s.group(path[3]!, [hangs, TAU / 4 - a, (rand() - 0.5) * 0.4], () =>
      monstera(
        s,
        24 + (1 - up) * 6 + rand() * 4,
        [0x3c6a34, 0x477a3a, 0x2f5a2e][i % 3]!,
      ),
    );
  }
}

/** A library's ladder, 200 high, that leans on the wall. */
export function stepladder(s: Sculpt) {
  const [HALF, LONG, LEAN] = [20, 204, 0.2];
  s.group([0, 0.8, LONG * Math.sin(LEAN) + 3.6], [-LEAN, 0, 0], () => {
    for (const x of [-HALF, HALF]) {
      block(s, [x, LONG / 2, 0], [2.6, LONG - 2, 7], wood(OAK, 2), 0.6);
      block(s, [x, 1.2, 0], [3.2, 2.4, 7.8], BLACK, 0.5);
      block(s, [x, LONG - 4, 0], [3.2, 5, 7.6], BRASS, 0.5);
    }
    for (let i = 0; i < 7; i++) {
      const y = 26 + i * 25.4;
      // Steps are level though the ladder leans.
      s.group([0, y, 0], [LEAN, 0, 0], () => {
        const step = [HALF * 2 - 2.4, 2.2, 10.4] as Point;
        block(s, [0, 0, 0.6], step, wood(tint(OAK, 1.08), 1), 0.4);
        for (const z of [2.4, 4])
          block(s, [0, 1.12, z], [HALF * 2 - 6, 0.14, 0.7], [0x5e4830, 0.8]);
      });
      // Every other one has a rod below it, which holds the sides together.
      if (i % 2) continue;
      const end = HALF + 1.6;
      rod(s, [-end, y - 3, 0], [end, y - 3, 0], 0.4, BRASS, 7);
      for (const x of [-end, end]) s.ball([x, y - 3, 0], 0.9, ...BRASS, 8);
    }
  });
}

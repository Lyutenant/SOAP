import {
  rgb,
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import {
  bend,
  box,
  cast,
  fours,
  pairs,
  sheet,
  smooth,
  triples,
  zero,
  type Ring,
} from "../kit/shapes";
import { METAL, WOOD } from "../kit/surface";

// The small things on the desks of two architects, in centimetres. Each lies or
// stands on the desk at 0, 0. For someone who looks at it from +Z, +X is on the
// left. Drawings lie in X and Z, with their top towards -Z.

const STEEL = 0xc6c9ca;
const CHROME = 0xcfd2d4;
const BRASS = 0xb8925a;
const POLISHED = METAL + 0.12;
const BRUSHED = METAL + 0.3;
const BLACK = 0x1f1f21;
const WALNUT = 0x7d5637;
const BALSA = 0xe2c896;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const WHITE = 0xfbfaf6;
const PAPER = 0xf6f2e8;
const CREAM = 0xefe6d2;
const CARDBOARD = 0xb48a5c;
const INK = 0x2c2f36;
const GRAPHITE = 0x55575c;
const PETROL = 0x2d5563;
const CLAY = 0xb9694a;
const SAGE = 0x8d9c84;
const MUSTARD = 0xd0a03a;
const RED = 0xa8382c;
const NAVY = 0x33445f;
const CLEAR = 0xf2f6f5;
/** Glazed china, and paper. */
const GLAZE = 0.12;
const MATT = 0.85;
/** How far ink is above its paper, so that the two don't flicker. */
const LIFT = 0.05;
const UP: Point = [0, 1, 0];
/** For what is drawn standing on Y and lies along X. Its Z is then its height. */
const LAID: Point = [-Math.PI / 2, -Math.PI / 2, 0];

const COLORS = [CLAY, PETROL, MUSTARD, SAGE, RED, NAVY, 0xe8e4da];
const pick = <T>(from: readonly T[], i: number) => from[i % from.length]!;

/** The same places somewhere else, and mirrored if `side` is -1. */
const moved = (list: number[], x: number, z: number, side = 1) =>
  list.map((v, i) => (i % 2 ? v + z : v * side + x));

// The tools of `Sculpt` and `shapes`, with what is long at the end.

/** A lathe's work round Y, from heights and radii. */
const turned = (
  s: Sculpt,
  paint: Paint,
  finish: number,
  sides: number,
  rows: number[],
) => s.lathe(zero, pairs(rows), paint, finish, sides);
const pipe = (
  s: Sculpt,
  r: number | number[],
  paint: Paint,
  finish: number,
  sides: number,
  path: Point[],
) => s.tube(path, r, paint, finish, sides);
const surface = (
  s: Sculpt,
  across: number,
  along: number,
  paint: Paint,
  finish: number,
  f: (u: number, v: number) => Point,
) => sheet(s, across, along, f, paint, finish);

/** A flat shape without dents, from its corners. */
function facet(
  s: Sculpt,
  way: Point,
  paint: Paint | ((corner: Point) => Paint),
  finish: number,
  corners: Point[],
) {
  const first = s.size,
    last = corners.length - 1;
  for (const corner of corners)
    s.vertex(
      corner,
      way,
      typeof paint === "function" ? paint(corner) : paint,
      finish,
    );
  for (let i = 1; i < last; i += 2)
    s.join(first, first + i, first + i + 1, first + Math.min(i + 2, last));
}

/** A shape on paper, from its corners in X and Z. As the light in a photo does,
 * its paint can change to another one from its top to its bottom. */
function area(
  s: Sculpt,
  at: number[],
  paint: Paint,
  finish = MATT,
  low = paint,
) {
  const spots = pairs(at),
    depths = spots.map(([, z]) => z);
  const [top, bottom] = [Math.min(...depths), Math.max(...depths)];
  const [a, b] = [rgb(paint), rgb(low)];
  facet(
    s,
    UP,
    ([, , z]) =>
      a.map((v, k) => v + ((b[k]! - v) * (z - top)) / (bottom - top)) as Point,
    finish,
    spots.map(([x, z]): Point => [x, 0, z]),
  );
}

/** Ink on paper, along places in X and Z. */
function line(s: Sculpt, at: number[], wide: number, paint: Paint) {
  for (let i = 0; i < at.length - 2; i += 2) {
    const [a, b, c, d] = at.slice(i, i + 4) as [number, number, number, number];
    const k = wide / 2 / (Math.hypot(c - a, d - b) || 1);
    const [x, z] = [(c - a) * k, (d - b) * k];
    const corners: Point[] = [
      [a - x - z, 0, b - z + x],
      [c + x - z, 0, d + z + x],
      [c + x + z, 0, d + z - x],
      [a - x + z, 0, b - z - x],
    ];
    facet(s, UP, paint, MATT, corners);
  }
}

/** Around a rectangle, and back to where it began. */
const frame = (x: number, z: number, w: number, d: number) => {
  const [a, b] = [w / 2, d / 2];
  return [x - a, z - b, x + a, z - b, x + a, z + b, x - a, z + b, x - a, z - b];
};
/** Around a circle, or along a part of it. */
const arc = (x: number, z: number, r: number, sides = 16, from = 0, to = TAU) =>
  Array.from({ length: sides + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / sides;
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  }).flat();

/** Lines of writing, too small to read: words of all lengths. They start on the
 * left, at `x`. */
function writing(
  s: Sculpt,
  x: number,
  z: number,
  wide: number,
  rows: number,
  gap: number,
  paint: Paint = GRAPHITE,
) {
  for (let i = 0; i < rows; i++) {
    const end = wide * (0.8 + 0.2 * Math.sin(i * 2.7 + x + z));
    for (let at = 0, k = i * 5; at < end; k++) {
      const word = gap * (1.5 + Math.sin(k * 2.1 + x));
      const y = z + i * gap;
      line(s, [x - at, y, x - Math.min(end, at + word), y], gap * 0.2, paint);
      at += word + gap * 0.5;
    }
  }
}

const shifted = (s: Sculpt, at: Point, draw: () => void) =>
  s.group(at, zero, draw);
const above = (s: Sculpt, y: number, draw: () => void) =>
  shifted(s, [0, y, 0], draw);
const scaled = (s: Sculpt, at: Point, scale: number, draw: () => void) =>
  s.group(at, zero, draw, scale);

/** A picture made of shapes. Each lies on the ones before it. */
type Part = [at: number[], paint: Paint, low?: Paint];
const collage = (s: Sculpt, finish: number, parts: Part[]) =>
  parts.forEach(([at, paint, low], i) =>
    above(s, i * LIFT, () => area(s, at, paint, finish, low)),
  );

/** A sheet, a card or a pile of paper, with something drawn on it. */
function leaves(
  s: Sculpt,
  at: Point,
  turn: number,
  [w, h, d]: Point,
  paint: Paint,
  draw?: () => void,
  finish = MATT,
) {
  s.group(at, [0, turn, 0], () => {
    box(s, [0, h / 2, 0], [w, h, d], paint, 0, finish);
    if (draw) shifted(s, [0, h + LIFT, 0], draw);
  });
}

/** A flat piece `high` thick, cut along corners in X and Z. */
function plate(
  s: Sculpt,
  high: number,
  paint: Paint,
  finish: number,
  at: number[],
) {
  const spots = pairs(at),
    next = (i: number) => spots[(i + 1) % spots.length]!;
  const round = Math.sign(
    spots.reduce((sum, [x, z], i) => sum + x * next(i)[1] - z * next(i)[0], 0),
  );
  for (const y of [0, high])
    facet(
      s,
      [0, y ? 1 : -1, 0],
      paint,
      finish,
      spots.map(([x, z]): Point => [x, y, z]),
    );
  spots.forEach(([x, z], i) => {
    const [a, b] = next(i);
    s.quad(
      [x, 0, z],
      [a, 0, b],
      [a, high, b],
      [x, high, z],
      [round * (b - z), 0, round * (x - a)],
      paint,
      finish,
    );
  });
}

/** A square rod from one place to another. */
function stick(
  s: Sculpt,
  a: Point,
  b: Point,
  [high, wide]: [number, number],
  paint: Paint,
  finish = MATT,
) {
  const [x, y, z] = b.map((v, k) => v - a[k]!) as Point,
    long = Math.hypot(x, y, z);
  s.group(
    a.map((v, k) => (v + b[k]!) / 2) as Point,
    [0, Math.atan2(-z, x), Math.asin(y / long)],
    () => box(s, zero, [long, high, wide], paint, 0, finish),
  );
}

/** Wire bent to a spiral, round pages whose edge runs along Z. */
function spiral(s: Sculpt, at: Point, long: number, r: number, paint: Paint) {
  const count = Math.round(long / 0.95);
  for (let i = 0; i < count; i++) {
    const z = at[2] + ((i + 0.5) / count - 0.5) * long;
    pipe(
      s,
      0.06,
      paint,
      BRUSHED,
      5,
      Array.from({ length: 8 }, (_, k): Point => {
        const a = (k / 7) * TAU;
        return [
          at[0] + Math.cos(a) * r,
          at[1] + Math.sin(a) * r,
          z + (k / 7 - 0.5) * 0.3,
        ];
      }),
    );
  }
}

// To drink

/** Stoneware with its handle towards +X, 9.5 high. */
export function mug(s: Sculpt, paint: Paint) {
  // The foot has no glaze, or it would stick to the kiln.
  turned(s, 0xb79a78, 0.8, 36, [0, 0, 0, 3, 0.25, 3.4, 1.3, 3.76, 1.5, 3.8]);
  const body = [
    1.3, 3.8, 2.2, 4.04, 5, 4.2, 9, 4.25, 9.38, 4.2, 9.5, 4.03, 9.36, 3.86, 8.6,
    3.82, 1.9, 3.6, 1.1, 2.8, 1, 0,
  ];
  turned(s, paint, GLAZE, 36, body);
  const [y, r] = [8.2, 3.85];
  turned(s, 0x40230f, 0.06, 32, [y, r, y, 0]);
  turned(s, 0x9a6a3c, 0.2, 32, [y + LIFT, r, y + LIFT, r - 0.22]);
  const handle = bend(
    triples([
      4.05, 8, 0, 5.7, 8.2, 0, 7.3, 6.6, 0, 6.8, 4, 0, 5.2, 2.6, 0, 3.8, 2.6, 0,
    ]),
    4,
  );
  // It's thicker where it grows out of the body.
  const thick = handle.map((_, i) => 0.54 + 0.21 * Math.abs(i / 10 - 1) ** 5);
  pipe(s, thick, paint, GLAZE, 10, handle);
}

/** A small spoon on its back, along Z. */
function teaspoon(s: Sculpt) {
  // How far along, half how wide, and how deep.
  const rows: Ring[] = triples([
    -5.6, 0.03, 0, -5.4, 0.5, 0.15, -4.9, 0.86, 0.34, -4.2, 0.95, 0.42, -3.4,
    0.8, 0.34, -2.7, 0.4, 0.1, -2.2, 0.2, -0.04, 0, 0.17, -0.04, 3, 0.3, -0.05,
    4.5, 0.42, -0.05, 4.95, 0.34, -0.04, 5.1, 0.03, 0,
  ]);
  surface(s, 8, 22, CHROME, POLISHED, (u, v) => {
    const x = u * 2 - 1;
    return [
      x * smooth(rows, v, 1),
      0.5 - smooth(rows, v, 2) * (1 - x * x),
      smooth(rows, v, 0),
    ];
  });
}

export function espresso(s: Sculpt) {
  const china = 0xf3efe6;
  const saucer = [
    0, 0, 0, 3.4, 0.4, 3.7, 0.9, 5, 1.5, 6, 1.66, 6.02, 1.6, 5.8, 1, 4.6, 0.7,
    3.4, 0.6, 2.6, 0.6, 0,
  ];
  const cup = [
    0.6, 1.7, 0.9, 1.8, 1.2, 2.1, 2.4, 2.8, 4, 3.1, 5.9, 3.2, 6.05, 3.08, 5.9,
    2.96, 4.8, 2.9,
  ];
  turned(s, china, GLAZE, 36, saucer);
  turned(s, china, GLAZE, 32, cup);
  // Its foam is darker along the edge.
  turned(s, 0x84502a, 0.25, 28, [4.92, 2.95, 4.9, 2.5]);
  turned(s, 0xa9713a, 0.3, 28, [4.9, 2.5, 4.9, 0]);
  const handle = triples([
    3, 5.2, 0, 4.5, 5.2, 0, 4.9, 3.9, 0, 4.1, 2.9, 0, 2.7, 2.7, 0,
  ]);
  pipe(s, 0.3, china, GLAZE, 8, bend(handle, 4));
  s.group([-3.9, 1.1, 1.6], [-0.045, -0.12, 0], () => teaspoon(s));
}

export function waterGlass({ s, glass }: Hands) {
  const walls = [
    0.06, 0, 0.06, 2.9, 0.4, 3.05, 6, 3.4, 11.9, 3.7, 12, 3.6, 11.9, 3.5, 6,
    3.2, 1.3, 2.85, 1.1, 0,
  ];
  // The water has a surface of its own, which rises at its edge.
  const water = [1.3, 0, 1.3, 2.75, 7.9, 3.24, 7.8, 3.05, 7.78, 0];
  turned(glass, CLEAR, 0.05, 32, walls);
  turned(glass, 0xdcebec, 0.09, 32, water);
  // What it leaves on the desk.
  above(s, LIFT, () => line(s, arc(0, 0, 3.1, 28), 0.12, 0x9b8a74));
}

// To write and cut with

/** Lies along X, with its point towards +X. */
export function pencil(s: Sculpt, paint: Paint, long = 18) {
  const FLAT = 0.346,
    WOODEN = 0xdfb98a;
  for (let i = 0; i < 6; i++) {
    /** On one of its six sides, by how far it is from the point, how far from the
     * middle, and which way between the edges of that side. */
    const side = (
      slope: number,
      color: Paint,
      finish: number,
      spots: Point[],
    ) => {
      const turn = (part: number) => ((i + 0.5 + part) / 6) * TAU;
      facet(
        s,
        [slope, Math.cos(turn(0.5)), Math.sin(turn(0.5))],
        color,
        finish,
        spots.map(([x, r, part]): Point => [
          long / 2 + x,
          FLAT + Math.cos(turn(part)) * r,
          Math.sin(turn(part)) * r,
        ]),
      );
    };
    const [end, dip] = [-long, 0.9 - long];
    side(0, tint(paint, 0.45), 0.25, [
      [end, 0.4, 0],
      [end, 0.4, 1],
      [dip, 0.4, 1],
      [dip, 0.4, 0],
    ]);
    // A sharpener cuts further back along the edges than between them.
    const cut = triples([-2.08, 0.4, 1, -1.8, FLAT, 0.5, -2.08, 0.4, 0]);
    side(0, paint, 0.25, [[dip, 0.4, 0], [dip, 0.4, 1], ...cut]);
    side(
      0.2,
      WOODEN,
      0.7,
      triples([
        -1.8, 0.346, 0.5, -2.08, 0.4, 1, -0.62, 0.12, 1, -0.62, 0.12, 0, -2.08,
        0.4, 0,
      ]),
    );
    side(
      0.2,
      GRAPHITE,
      0.4,
      triples([-0.62, 0.12, 0, -0.62, 0.12, 1, -0.05, 0.01, 0.5]),
    );
    side(-9, WOODEN, 0.7, [
      [end, 0.4, 0],
      [end, 0.4, 1],
      [end, 0, 0],
    ]);
    side(-9, GRAPHITE, 0.4, [
      [end - 0.02, 0.12, 0],
      [end - 0.02, 0.12, 1],
      [end - 0.02, 0, 0],
    ]);
  }
}

/** Pencils that rolled apart, and one that lies on the others. */
export function pencils(s: Sculpt, count: number, seed: number) {
  const rand = seedRandom(seed * 31 + 7);
  const across = count > 3 ? count - 1 : count;
  let z = -across * 0.9,
    turn = (rand() - 0.5) * 0.3;
  for (let i = 0; i < across; i++) {
    const long = 11 + rand() * 7;
    s.group(
      [(rand() - 0.5) * 5, 0, z],
      [0, turn + (rand() > 0.75 ? Math.PI : 0), 0],
      () => pencil(s, pick(COLORS, i + seed), long),
    );
    const further = (rand() - 0.5) * 0.24;
    turn += further;
    z += 1.1 + rand() * 0.7 + Math.abs(further) * 12;
  }
  if (across < count)
    s.group([1, 0.7, 0], [0, 1.1 + rand() * 0.3, 0], () =>
      pencil(s, pick(COLORS, across + seed), 17),
    );
}

/** A pen with its cap on, 14 long, along X. */
function pen(s: Sculpt, body: Paint, cap: Paint, r = 0.45) {
  s.group([0, r, 0], [0, 0, -Math.PI / 2], () => {
    const thin = r * 0.86;
    turned(s, body, 0.3, 12, [-7, 0, -7, r * 0.7, -6.8, thin, 1.4, thin]);
    turned(s, cap, 0.3, 12, [1.2, thin, 1.2, r, 6.6, r, 7, r * 0.8, 7, 0]);
    box(s, [-r - 0.12, 4.4, 0], [0.12, 4.4, 0.36], cap, 0, 0.3);
    box(s, [-r - 0.03, 6.4, 0], [0.3, 0.4, 0.36], cap, 0, 0.3);
  });
}

/** Scissors in X and Z, with their blades towards +X. */
function shears(s: Sculpt, open: number, paint: Paint) {
  for (const side of [1, -1]) {
    s.group([0, 0, 0], [0, (side * open) / 2, 0], () => {
      above(s, side > 0 ? 0.26 : 0.42, () =>
        plate(
          s,
          0.16,
          STEEL,
          METAL + 0.2,
          pairs([
            9.8, 0.12, 6, -0.5, 1, -0.85, -1.4, -0.7, -2.6, 0.2, -2, 0.7, 0,
            0.5, 1.4, 0.16,
          ]).flatMap(([x, z]) => [x, z * side]),
        ),
      );
      const loop = side > 0 ? 2.9 : 2.3;
      pipe(
        s,
        [0.3, 0.42, 0.42],
        paint,
        0.4,
        8,
        triples([-1.4, 0.42, 0.1, -2.8, 0.42, 0.55, -4.4, 0.42, 1.5]).map(
          ([x, y, z]): Point => [x, y, z * side],
        ),
      );
      pipe(
        s,
        0.42,
        paint,
        0.4,
        8,
        Array.from({ length: 21 }, (_, i): Point => {
          const a = (i / 20) * TAU;
          return [
            -4 - loop + Math.cos(a) * loop,
            0.42,
            side * (1.95 + Math.sin(a) * 1.45 - Math.cos(a) * 0.3),
          ];
        }),
      );
    });
  }
  s.cylinder([0, 0.62, 0], 0.42, 0.22, CHROME, 0.08, POLISHED, 14);
}

/** What an architect keeps in a pot. */
export function pens(s: Sculpt, seed: number) {
  turned(
    s,
    0xe6dfd0,
    0.45,
    36,
    [
      0, 0, 0, 3.8, 0.2, 4, 9.9, 4.1, 10.2, 4, 10.2, 3.75, 9.9, 3.65, 1, 3.6, 1,
      0,
    ],
  );
  turned(s, CLAY, 0.45, 36, [0, 3.81, 0.2, 4.03, 3.2, 4.07]);
  const rand = seedRandom(seed * 17 + 3);
  /** Leans on the rim, with the end that is towards +X up. */
  const put = (i: number, half: number, draw: () => void) => {
    const lean = 0.13 + rand() * 0.16,
      out = 3.2 - 9 * Math.tan(lean);
    s.group(zero, [0, (i / 11 + rand() * 0.03) * TAU, 0], () =>
      s.group([out, 1.1, 0], [0, 0, Math.PI / 2 - lean], () =>
        s.group([half, -0.4, 0], [(rand() - 0.5) * 0.5, 0, 0], draw),
      ),
    );
  };
  for (let i = 0; i < 5; i++) {
    const half = 6.8 + rand() * 2.2;
    put(i * 2, half, () => pencil(s, pick(COLORS, i + seed), half * 2));
  }
  put(1, 7, () => pen(s, 0xe9e6de, BLACK));
  put(7, 7, () => pen(s, NAVY, NAVY));
  put(5, 7, () => pen(s, 0xe9e6de, RED, 0.6));
  put(3, 15.5, () => {
    // A wooden ruler at the back, with a line for each centimetre.
    box(s, [0, 0.4, 0], [30.6, 0.3, 2.6], 0xd8b478, 0, GRAIN_X);
    above(s, 0.56, () => {
      for (let k = -6; k <= 14; k++)
        line(s, [k, 1.3, k, k % 5 ? 0.8 : 0.4], 0.05, INK);
    });
  });
  put(9, 9.8, () =>
    s.group(zero, [0, Math.PI, 0], () => shears(s, 0.08, 0x2a2c30)),
  );
}

// To hold paper together

/** Seen from its side, with its mouth towards +X, and a row of staples. */
export function stapler(s: Sculpt) {
  box(s, [0, 0.4, 0], [15.4, 0.8, 3.8], BLACK, 0.35, 0.6);
  box(s, [6.1, 0.86, 0], [1.8, 0.14, 1.9], CHROME, 0, BRUSHED);
  for (const z of [-0.4, 0.4])
    box(s, [6.1, 0.95, z], [0.9, 0.08, 0.16], GRAPHITE, 0, BRUSHED);
  box(s, [-5.4, 1.8, 0], [3, 2.6, 2.5], BLACK, 0.3, 0.45);
  s.group([-5.4, 2.7, 0], [0, 0, 0.055], () => {
    box(s, [6.2, 0, 0], [13.6, 1, 1.5], CHROME, 0.1, BRUSHED);
    box(s, [13.05, -0.1, 0], [0.2, 1.3, 1.7], CHROME, 0, POLISHED);
    // Its arm, thicker towards the hinge.
    s.group(zero, LAID, () =>
      cast(
        s,
        [
          [-2.35, 0.01, 0.01, 1],
          [-2.3, 1.1, 1.1, 1],
          [-1.4, 1.5, 1.6, 1.3],
          [3, 1.5, 1.25, 1.5],
          [9, 1.45, 0.95, 1.45],
          [12.4, 1.4, 0.85, 1.3],
          [13.2, 1, 0.55, 1.2],
          [13.25, 0.01, 0.01, 1.2],
        ],
        RED,
        0.2,
        3.6,
        28,
      ),
    );
    // A soft pad for one's thumb, which lies in the arm's slope.
    s.group([10.1, 2.27, 0], [0, 0, -0.075], () =>
      box(s, zero, [3.6, 0.3, 1.5], BLACK, 0.12, 0.8),
    );
    s.group([0.1, 0.9, 0], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 0.4, 3.3, CHROME, 0.1, POLISHED, 14),
    );
  });
  s.group([4, 0, 4.6], [0, 0.4, 0], () => {
    box(s, [0, 0.35, 0], [3.6, 0.7, 1.3], CHROME, 0, BRUSHED);
    above(s, 0.7 + LIFT, () => {
      for (let i = -8; i <= 8; i++)
        line(s, [i * 0.2, -0.65, i * 0.2, 0.65], 0.04, GRAPHITE);
    });
  });
}

/** Clear tape on a heavy foot, with its teeth towards +X. */
export function tapeDispenser({ s, glass }: Hands) {
  const [x, y, r] = [-1.8, 4, 3.1];
  box(s, [0, 1, 0], [15, 2, 5.4], BLACK, 0.5, 0.5);
  // Every other corner can be seen from its first one.
  const cheek = pairs([
    3, 1.5, 7.2, 1.5, 7.4, 3.2, 6.6, 3.6, 5.4, 3.1, 4, 2.95, 2.6, 3.2, 1.3, 4,
    0.2, 4.85, -0.8, 5.3, -1.8, 5.45, -2.8, 5.35, -3.9, 5, -5.2, 4.2, -6.4, 3.2,
    -7.1, 2.2, -7.2, 1.5,
  ]);
  for (const side of [-1, 1])
    s.group([0, 0, side * 2.6], [(side * Math.PI) / 2, 0, 0], () =>
      above(s, -0.9, () =>
        plate(
          s,
          0.9,
          BLACK,
          0.5,
          cheek.flatMap(([a, b]) => [a, -side * b]),
        ),
      ),
    );
  s.group([x, y, 0], [Math.PI / 2, 0, 0], () => {
    turned(s, 0xddd0a4, 0.25, 36, [-1, 1.2, -1, r, -1, r, 1, r, 1, r, 1, 1.2]);
    turned(
      s,
      0xf4f1e8,
      0.7,
      24,
      [1.06, 1.55, 1.06, 1.15, -1.06, 1.15, -1.06, 1.55],
    );
    s.cylinder(zero, 1.15, 3.6, 0x3a3c40, 0, 0.5, 20);
    glass.group([x, y, 0], [Math.PI / 2, 0, 0], () =>
      turned(glass, 0xf0e2b4, 0.12, 36, [-1, r + LIFT, 1, r + LIFT]),
    );
  });
  // The end of the tape sticks to the bar behind the teeth.
  glass.quad(
    [x + 0.9, y + r - 0.08, -0.95],
    [6.9, 3.95, -0.95],
    [6.9, 3.95, 0.95],
    [x + 0.9, y + r - 0.08, 0.95],
    [0.4, 1, 0],
    0xf6eccb,
    0.2,
  );
  box(s, [6.6, 3.3, 0], [1.4, 1.1, 3.6], BLACK, 0.15, 0.5);
  shifted(s, [7.35, 3.95, 0], () => {
    box(s, [-0.3, -0.12, 0], [0.7, 0.14, 2.3], CHROME, 0, BRUSHED);
    for (let i = 0; i < 9; i++) {
      const z = (i - 4) * 0.25;
      facet(s, [0.3, 1, 0], CHROME, BRUSHED, [
        [0, -0.05, z - 0.125],
        [0.05, -0.05, z + 0.125],
        [0.25, 0.05, z],
      ]);
    }
  });
}

/** A brass sharpener and what it cut off. */
export function sharpener(s: Sculpt) {
  s.group(zero, [0, 0.5, 0], () => {
    // Its sides are hollow, for one's fingers.
    plate(
      s,
      1.1,
      BRASS,
      BRUSHED,
      [
        -1.3, -0.8, -0.5, -0.62, 0.5, -0.56, 1.3, -0.65, 1.3, 0.65, 0.5, 0.56,
        -0.5, 0.62, -1.3, 0.8,
      ],
    );
    s.group([1.3 + LIFT, 0.55, 0], [0, 0, -Math.PI / 2], () =>
      area(s, arc(0, 0, 0.42), BLACK),
    );
    s.group([0, 1.1, -0.12], [0.12, 0.09, 0], () => {
      box(s, [0, 0.06, 0], [2.5, 0.07, 0.95], STEEL, 0, POLISHED);
      s.cylinder([-0.1, 0.16, 0], 0.27, 0.16, BRASS, 0.06, BRUSHED, 12);
      box(s, [-0.1, 0.25, 0], [0.44, 0.02, 0.07], BLACK, 0, 0.6);
    });
  });
  const rand = seedRandom(4);
  for (let i = 0; i < 8; i++) {
    const a = rand() * TAU,
      out = 2.6 + rand() * 2.6,
      wide = 3.4 + rand() * 2.6,
      size = 0.75 + rand() * 0.4,
      tilt = 0.1 + rand() * 0.45;
    s.group(
      [Math.cos(a) * out, size * Math.sin(tilt), Math.sin(a) * out],
      [tilt, rand() * TAU, 0],
      () => {
        // A curl of wood, with the paint of the pencil along its edge.
        const curl = (from: number, to: number, paint: Paint) =>
          surface(s, 13, 1, paint, MATT, (u, v) => {
            const r = from + (to - from) * v;
            const b = (1 - u) * wide,
              edge = r * (1 + (v ? 0.07 : 0) * Math.sin(u * 40));
            return [
              Math.cos(b) * edge,
              0.55 - 0.5 * r + b * 0.05,
              Math.sin(b) * edge,
            ];
          });
        scaled(s, zero, size, () => {
          curl(0.2, 0.9, 0xe3c294);
          curl(0.9, 1, pick(COLORS, i));
        });
      },
    );
  }
  shifted(s, [0.6, LIFT, 1.8], () => {
    for (let i = 0; i < 26; i++) {
      const [x, z] = [(rand() - 0.5) * 5 * rand(), (rand() - 0.5) * 4 * rand()];
      area(s, arc(x, z, 0.04 + rand() * 0.07, 4, rand() * 3, 9), GRAPHITE);
    }
  });
}

/** Rubbed round at one corner. */
export function eraser(s: Sculpt) {
  s.group(zero, LAID, () =>
    cast(
      s,
      [
        [-2.9, 0.01, 0.01, 0.5],
        [-2.86, 1, 0.45, 0.55],
        [-2.3, 1.08, 0.6, 0.62],
        // Without these two, the curve would bulge out round both ends.
        [-1.2, 1.08, 0.6, 0.62],
        [1.4, 1.08, 0.6, 0.62],
        [2.5, 1.08, 0.6, 0.62],
        [2.9, 1, 0.52, 0.6],
        [2.94, 0.01, 0.01, 0.6],
      ],
      0xf4f3ee,
      0.6,
      6,
      24,
    ),
  );
  // Its sleeve of card.
  for (const [x, w, paint] of [
    [1.3, 2.9, PETROL],
    [-0.4, 0.5, WHITE],
    [-0.9, 0.5, MUSTARD],
  ] as const)
    box(s, [x, 0.625, 0], [w, 1.25, 2.3], paint, 0, 0.5);
  const rand = seedRandom(12);
  for (let i = 0; i < 12; i++) {
    // Rubbed to thin rolls between the eraser and the paper.
    const [x, z, a] = [-3.6 - rand() * 2.6, (rand() - 0.5) * 4, rand() * 3];
    const long = 0.12 + rand() * 0.16;
    const crumb = [-1, 0, 1].map((k): Point => [
      x + Math.cos(a) * k * long,
      0.05,
      z + Math.sin(a + k * 0.4) * k * long,
    ]);
    pipe(s, [0.01, 0.05, 0.01], 0x8d8c8c, MATT, 5, crumb);
  }
}

/** A clip, flat, 3 long. */
const CLIP = [
  [-0.7, 0.42],
  ...pairs(arc(1.05, 0, 0.42, 3, Math.PI / 2, -Math.PI / 2)),
  ...pairs(arc(-1.2, -0.06, 0.36, 3, (3 * Math.PI) / 2, Math.PI / 2)),
  ...pairs(arc(0.75, 0.02, 0.28, 3, Math.PI / 2, -Math.PI / 2)),
  [-0.8, -0.26],
].map(([x, z]): Point => [x!, 0, z!]);
const CLIPS = [CHROME, 0x3f74a5, CHROME, RED, 0x4f8a5a, MUSTARD, 0xe9e7e0];
const clip = (s: Sculpt, i: number) =>
  pipe(
    s,
    0.055,
    pick(CLIPS, i),
    i % 7 && i % 7 !== 2 ? 0.3 : POLISHED,
    5,
    CLIP,
  );

export function paperClips(s: Sculpt, seed: number) {
  const rand = seedRandom(seed * 13 + 1);
  for (let i = 0; i < 20; i++) {
    const a = rand() * TAU,
      out = 5.4 * Math.sqrt(rand());
    s.group(
      [
        1.5 + Math.cos(a) * out,
        0.06 + (i % 4) * 0.06,
        3 + Math.sin(a) * out * 0.6,
      ],
      [0, rand() * TAU, 0],
      () => clip(s, i),
      1.15,
    );
  }
  // Those that the magnet in the pot's rim holds by one end.
  shifted(s, [-3.4, 0, -4], () => {
    turned(
      s,
      BLACK,
      0.35,
      28,
      [
        0, 0, 0, 2.7, 0.3, 3, 4.6, 3, 5, 2.8, 5.2, 2.4, 5, 1.9, 4.2, 1.7, 1,
        1.6, 1, 0,
      ],
    );
    s.lathe(
      [0, LIFT, 0],
      pairs([5.08, 2.7, 5.24, 2.4, 5.08, 2]),
      GRAPHITE,
      BRUSHED,
      28,
    );
    for (let i = 0; i < 7; i++)
      s.group(zero, [0, (i / 7) * TAU + rand() * 0.5, 0], () =>
        s.group([2.4, 5.28, 0], [0, 0, 0.4 + rand()], () =>
          s.group([1.53, 0, 0], [rand() - 0.5, 0, 0], () => clip(s, i + 3)),
        ),
      );
  });
}

export function rubberBandBall(s: Sculpt) {
  const rand = seedRandom(6);
  const TAN = 0xc9a26a;
  const paints = [TAN, RED, 0x5d8a62, 0xb98d56, 0x4f7fa8, MUSTARD, TAN];
  const middle: Point = [0, 2.95, 0];
  s.ball(middle, 2.6, 0xa57f4c, 0.7, 16);
  // Each band goes round all those before it.
  for (let i = 0; i < 24; i++) {
    const half = 0.17 + rand() * 0.1,
      off = (rand() - 0.5) * 0.9,
      out = Math.sqrt((2.55 + i * 0.018) ** 2 - off * off);
    s.group(middle, [rand() * TAU, rand() * TAU, 0], () =>
      s.lathe(
        [0, off, 0],
        pairs([-half, out - 0.32, 0, out, half, out - 0.32]),
        pick(paints, i),
        0.65,
        28,
      ),
    );
  }
  for (const [x, z, r, paint] of [
    [5.4, 1.4, 1.7, TAN],
    [4.8, 2.6, 1.3, RED],
  ] as const) {
    const band = Array.from({ length: 21 }, (_, i): Point => {
      const a = (i / 20) * TAU,
        k = r * (1 + 0.25 * Math.sin(a * 2 + x) + 0.1 * Math.sin(a * 3));
      const y = 0.1 + (r < 1.5 ? 0.16 : 0);
      return [x + Math.cos(a) * k, y, z + Math.sin(a) * k];
    });
    pipe(s, 0.1, paint, 0.65, 5, band);
  }
}

// What architects draw. Both are in metres round 0, 0, at `scale` cm to the metre.

/** The front of a town house, which stands on Z 0. By hand, each line is drawn
 * twice, not quite in the same place. */
function houseFront(s: Sculpt, at: Point, scale: number, paint: Paint) {
  const rand = seedRandom(23);
  const pale = tint(paint, 1.9),
    wide = 0.05,
    loose = 0.1;
  /** Above its windows, so that the two don't flicker. */
  const ink = (up: number, places: number[], thin: number, color: Paint) =>
    above(s, (up * LIFT) / scale, () =>
      line(s, places, (wide / scale) * thin, color),
    );
  const draw = (places: number[], thin = 1) => {
    const again = places.map((v) => v + (rand() - 0.5) * loose);
    ink(1, again, 0.6, pale);
    ink(2, places, thin, paint);
  };
  scaled(s, at, scale, () => {
    draw([-9, 0, 8, 0], 1.6);
    draw([-4.5, 0, -4.5, -6.3, 4.5, -6.3, 4.5, 0], 1.4);
    for (const y of [-6.3, -6.7]) draw([-4.9, y, 4.9, y]);
    draw([-4.9, -6.7, -3.4, -9.4, 3.4, -9.4, 4.9, -6.7], 1.4);
    draw([2, -9.4, 2, -10.7, 2.9, -10.7, 2.9, -9.4]);
    draw([-4.5, -3.3, 4.5, -3.3]);
    // Its windows, dark behind their bars.
    for (const [x, y] of pairs([
      -3, -4.8, 0, -4.8, 3, -4.8, -3, -1.8, 3, -1.8,
    ])) {
      area(s, frame(x, y, 1.3, 2), 0xb9b5aa);
      draw(frame(x, y, 1.3, 2));
      draw([x, y - 1, x, y + 1], 0.8);
      draw([x - 0.65, y - 0.3, x + 0.65, y - 0.3], 0.8);
      draw([x - 0.9, y + 1.15, x + 0.9, y + 1.15], 1.4);
    }
    // The door under an arch, a window in the roof and the tiles.
    draw([-0.8, 0, -0.8, -2, ...arc(0, -2, 0.8, 8, Math.PI, TAU), 0.8, 0]);
    draw(frame(0, -0.95, 1.1, 1.9));
    draw([0, 0, 0, -1.9], 0.8);
    draw([-1.2, 0, -1.2, -0.2, 1.2, -0.2, 1.2, 0]);
    draw([-0.8, -6.7, -0.8, -8.2, 0, -8.9, 0.8, -8.2, 0.8, -6.7], 1.2);
    draw(frame(0, -7.5, 0.9, 1.1), 0.8);
    for (let y = -7.2; y > -9.2; y -= 0.45)
      for (const side of [-1, 1])
        draw([side * (4.5 + (y + 7) * 0.55), y, side * 1.1, y], 0.5);
    // A tree beside it, and the shade under the eaves.
    draw([-7, 0, -7.1, -2.6, -6.6, -4], 1.6);
    draw([-7.1, -2.4, -7.7, -3.6]);
    for (const [x, y, r] of triples([
      -7.1, -4.6, 1.5, -7.9, -3.9, 0.9, -6.3, -5.4, 1,
    ]))
      draw(arc(x, y, r, 9, x, x + 5.4), 0.8);
    for (let x = -4.3; x < 4.4; x += 0.45) draw([x, -6.2, x + 0.3, -5.95], 0.5);
  });
}

/** The ground floor of a house, 12 by 8 metres, with its furniture and sizes. */
function floorPlan(s: Sculpt, at: Point, scale: number, paint: Paint) {
  const draw = (places: number[], thin = 1) =>
    line(s, places, (0.06 / scale) * thin, paint);
  s.group(
    at,
    zero,
    () => {
      // Walls, from one end to the other. The first ones are outside.
      const walls = [
        -6, -4, -4.6, -4, -3, -4, -0.8, -4, 0.8, -4, 2.6, -4, 4.6, -4, 6, -4,
        -6, 4, -4.8, 4, -2, 4, -0.5, 4, 0.7, 4, 2, 4, 5, 4, 6, 4, -6, -4, -6,
        -2.6, -6, -1, -6, 1, -6, 3, -6, 4, 6, -4, 6, -2.8, 6, -1.4, 6, 4, -1.1,
        -4, -1.1, -0.7, -1.1, 0.3, -1.1, 4, 1.3, 4, 1.3, 1.8, 1.3, 0.8, 1.3, -4,
        1.3, -0.4, 3, -0.4, 4, -0.4, 6, -0.4, -6, -1, -3.6, -1, -2.6, -1, -1.1,
        -1,
      ];
      for (const [i, wall] of fours(walls).entries())
        line(s, wall, i < 13 ? 0.3 : 0.14, paint);
      // Windows are gaps with thin lines across.
      for (const [x, z, w, d] of fours([
        -3.8, -4, 1.6, 0.3, 0, -4, 1.6, 0.3, 3.6, -4, 2, 0.3, -3.4, 4, 2.8, 0.3,
        3.5, 4, 3, 0.3, -6, -1.8, 0.3, 1.6, -6, 2, 0.3, 2, 6, -2.1, 0.3, 1.4,
      ])) {
        draw(frame(x, z, w, d), 0.7);
        draw(
          w > d ? [x - w / 2, z, x + w / 2, z] : [x, z - d / 2, x, z + d / 2],
          0.7,
        );
      }
      // Doors, and the way that they swing.
      for (const [x, z, r, from] of fours([
        -0.5, 4, 1.2, 3, -1.1, -0.7, 1, 1, 1.3, 1.8, 1, 3, 3, -0.4, 1, 3, -3.6,
        -1, 1, 3,
      ])) {
        const a = (from * Math.PI) / 2;
        draw([x, z, ...arc(x, z, r, 6, a, a + Math.PI / 2)], 0.7);
      }
      for (let z = -3.7; z < -1.2; z += 0.27) draw([-0.9, z, 1.1, z], 0.7);
      draw([0.1, -1.1, 0.1, -3.5, -0.15, -3.1], 0.7);
      // A table with chairs, a sofa, a rug, the kitchen, a bed and a bath.
      draw(arc(3.6, 1.4, 0.75), 0.8);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        draw(
          arc(3.6 + Math.cos(a) * 1.15, 1.4 + Math.sin(a) * 1.15, 0.27, 7),
          0.7,
        );
      }
      for (const [x, z, w, d] of fours([
        -5.2, 1.6, 0.9, 2.4, -5.45, 1.6, 0.35, 2.4, -3.4, 1.6, 2, 2.8, -3.2,
        1.6, 0.7, 1.3, 2.3, -3.5, 1.7, 0.65, 1.75, -2.6, 0.6, 2.4, 5.3, -3.5, 1,
        0.65, -4.9, -2.9, 1.6, 1.8, -5.3, -3.5, 0.6, 0.4, -4.5, -3.5, 0.6, 0.4,
        -2, -3.5, 1.4, 0.6,
      ]))
        draw(frame(x, z, w, d), 0.7);
      // Sizes along two sides.
      for (const [off, stops] of [
        [-4.9, [-6, -4.6, -3, -0.8, 0.8, 2.6, 4.6, 6]],
        [-5.5, [-6, -1.1, 1.3, 6]],
      ] as const) {
        draw([-6.2, off, 6.2, off], 0.7);
        for (const x of stops)
          draw([x - 0.14, off + 0.14, x + 0.14, off - 0.14]);
      }
      draw([6.9, -4.2, 6.9, 4.2], 0.7);
      for (const z of [-4, -2.8, -1.4, -0.4, 4])
        draw([6.76, z + 0.14, 7.04, z - 0.14]);
    },
    scale,
  );
}

/** A chair as one sketches it, about 6 by 8. */
function chairSketch(s: Sculpt, at: Point, scale: number, paint: Paint) {
  scaled(s, at, scale, () => {
    for (const places of [
      [-2, 0, 1.2, 0.5, 2.4, -0.6, -0.6, -1, -2, 0, -2.2, 3.1],
      [-2, 0.3, 1.2, 0.8, 2.4, -0.3],
      [1.2, 0.5, 1.3, 3.7],
      [2.4, -0.6, 2.9, 2.5],
      [-0.6, -0.8, -0.5, 1.9],
      [-0.6, -1, -0.9, -4.1, 2.2, -3.8, 2.4, -0.6],
      [-0.8, -3.2, 2.25, -2.9],
      [-0.7, -2.6, 2.3, -2.3],
      [-3.4, 3.4, 4, 4],
      [-1.6, 3.6, 2.2, 3.9],
    ])
      line(s, places, 0.09 / scale, paint);
  });
}

/** With its wire on the left. Open, it shows two pages of sketches. */
export function notebook(s: Sculpt, paint: Paint, open = false) {
  const [w, d] = [14.8, 21];
  const holes = (x: number, y: number) => {
    const count = Math.round((d - 1) / 0.95);
    shifted(s, [x, y + LIFT, 0], () => {
      for (let i = 0; i < count; i++)
        area(s, frame(0, ((i + 0.5) / count - 0.5) * (d - 1), 0.34, 0.34), INK);
    });
  };
  if (!open) {
    box(s, [0, 0.1, 0], [w, 0.2, d], paint, 0.08, 0.6);
    for (let i = 0; i < 3; i++)
      box(
        s,
        [0.1 + i * 0.05, 0.4 + i * 0.35, 0],
        [w - 0.5, 0.35, d - 0.4 - i * 0.1],
        tint(PAPER, 1 - i * 0.03),
        0,
        MATT,
      );
    box(s, [0, 1.37, 0], [w, 0.2, d], paint, 0.08, 0.6);
    above(s, 1.47 + LIFT, () => {
      area(s, frame(-1, -4.6, 8, 5), CREAM);
      above(s, LIFT, () => writing(s, 2, -5, 6, 2, 1.1, INK));
    });
    holes(w / 2 - 0.55, 1.47);
    spiral(s, [w / 2, 0.86, 0], d - 1, 0.82, GRAPHITE);
    // The elastic band round it.
    box(s, [-w / 2 + 1.4, 0.77, 0], [0.6, 1.54, d + 0.12], BLACK, 0, 0.7);
    return;
  }
  for (const [side, high] of [
    [1, 0.9],
    [-1, 0.5],
  ] as const) {
    const x = side * (w / 2 + 0.35);
    box(s, [x, 0.1, 0], [w, 0.2, d], paint, 0.08, 0.6);
    leaves(s, [x, 0.2, 0], 0, [w - 0.4, high, d - 0.4], PAPER);
    holes(side * 0.9, high + 0.2);
    shifted(s, [x, 0.2 + high + LIFT, 0], () => {
      if (side > 0) {
        chairSketch(s, [2, 0, -4.6], 0.85, GRAPHITE);
        chairSketch(s, [-3, 0, 4.6], 0.6, CLAY);
        writing(s, 5.6, 3, 6, 5, 1, NAVY);
      } else {
        floorPlan(s, [-0.3, 0, -4], 0.86, INK);
        houseFront(s, [0.6, 0, 8.6], 0.58, GRAPHITE);
      }
    });
  }
  spiral(s, [0, 0.94, 0], d - 1, 0.86, GRAPHITE);
}

/** Six magazines on architecture and gardens, fanned out. */
export function magazines(s: Sculpt, seed: number) {
  const rand = seedRandom(seed * 3 + 8);
  /** A title in bars, over a photo of a house. It reaches the edges on every
   * other one. */
  const cover = (i: number) => {
    const letters = pairs([
      8, 1.7, 6, 1.6, 4.5, 0.7, 3, 1.5, 0.9, 1.9, -1.1, 1.4, -3, 1.7,
    ]);
    for (const [x, w] of letters)
      area(s, frame(x, -11.8, w, 2), i % 2 ? WHITE : INK, 0.3);
    writing(s, -5.5, -12.4, 3.4, 3, 0.6, i % 2 ? WHITE : INK);
    const garden = pick([0x8c9a62, 0x6f8f94, 0xb0a384], i);
    scaled(s, [0, 0, i % 2 ? 2.3 : 1.6], i % 2 ? 1.177 : 1, () =>
      collage(s, 0.25, [
        [frame(0, -3, 18, 14), 0x7fa9c6, 0xf3e9d8],
        [arc(-6, -0.6, 3, 9), 0x6d8560, 0x3d5340],
        [[9, 3.4, -9, 2.4, -9, 10, 9, 10], garden, tint(garden, 0.6)],
        [[6, 4.4, 6, -3.2, -3, -4.2, -3, 4.4], WHITE, 0xd9d3c6],
        [[-3, -4.2, -3, 4.4, -7.4, 3.8, -7.4, -2.6], 0xa3a19b, 0x7a7874],
        [[5, -0.2, 5, 3.4, 0.6, 3.6, 0.6, -0.4], 0x7892a0, 0x2b353c],
        [[-0.2, -0.6, -0.2, 3.8, -2.2, 3.8, -2.2, -0.7], 0xc9914f, 0x8a5c30],
        [[7, -3, -8.4, -4.8, -8.4, -4.2, 7, -2.5], 0x4a4742],
      ]),
    );
  };
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const high = 0.56 + rand() * 0.2,
      paint = pick(COLORS, i * 2 + seed);
    // They turn round their lower right corner.
    s.group([-7, y, 10], [0, 0.62 - i * 0.2 + rand() * 0.06, 0], () => {
      const at: Point = [8, 0, -11.5];
      leaves(s, at, 0, [21, high - LIFT, 28], WHITE);
      above(s, high - LIFT, () =>
        leaves(s, at, 0, [21.2, LIFT, 28.2], paint, () => cover(i), 0.25),
      );
      box(s, [-2.6, high / 2, -11.5], [0.12, high, 28.2], paint, 0, 0.25);
    });
    y += high;
  }
}

/** A sheet rolled up, standing on Y 0, with a rubber band round it. */
function roll(s: Sculpt, r: number, long: number, paint: Paint, band: Paint) {
  // A little over two turns, with 18 corners in each.
  surface(s, 38, 1, paint, MATT, (u, v) => {
    const a = (u * 38 * TAU) / 18,
      k = r * (0.78 + 0.22 * u);
    return [Math.cos(a) * k, v * long, Math.sin(a) * k];
  });
  const height = long * 0.7;
  turned(s, band, 0.6, 18, [height - 0.25, r + LIFT, height + 0.25, r + LIFT]);
}

/** A dozen rolled drawings in a stand of black wire, for the floor. */
export function rolls(s: Sculpt, seed: number) {
  const [R, HIGH] = [14, 46];
  turned(s, BLACK, 0.5, 36, [0, 0, 0, R, 0.5, R + 0.3, 1.2, R, 1.2, 0]);
  for (const [y, thick] of pairs([9, 0.2, 20, 0.2, 32, 0.2, HIGH, 0.42]))
    s.ring([0, y, 0], R + (y / HIGH) * 1.2, thick, BLACK, 0.45, 24);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const [x, z] = [Math.cos(a), Math.sin(a)];
    pipe(s, 0.2, BLACK, 0.45, 5, [
      [x * R, 0.8, z * R],
      [x * (R + 1.2), HIGH, z * (R + 1.2)],
    ]);
  }
  const rand = seedRandom(seed * 19 + 6);
  const papers = [PAPER, WHITE, 0x7f9dc2, PAPER, 0xe4ded0, CREAM, 0xdfe6e6];
  for (let i = 0; i < 12; i++) {
    const inner = i < 3,
      a = inner ? (i / 3) * TAU : ((i - 3) / 9) * TAU + 0.2,
      r = inner ? 2.5 : 1.9 + rand() * 0.9;
    // Those outside lean on the upper ring.
    const [out, lean] = inner ? [3.4, 0.02] : [9.6, (5 - r) / HIGH];
    // The longest reaches 80.
    const long = i === 1 ? 78.4 : 56 + rand() * 20;
    s.group([0, 1.2, 0], [0, a, 0], () =>
      s.group([out, 0, 0], [0, 0, -lean], () =>
        roll(
          s,
          r,
          long,
          pick(papers, i + seed),
          pick([RED, 0xc9a26a, 0x4f8a5a], i),
        ),
      ),
    );
  }
}

/** A dried twig that stands for a tree, from a place towards another. */
function twig(
  s: Sculpt,
  from: Point,
  way: Point,
  r: number,
  rand: () => number,
  forks = 3,
) {
  const to = from.map((v, k) => v + way[k]!) as Point;
  pipe(s, [r, r * 0.65], 0x9a7d58, MATT, 5, [from, to]);
  if (!forks) return;
  const long = Math.hypot(...way);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + rand() * 2,
      out = long * (0.36 + rand() * 0.2);
    twig(
      s,
      to,
      [
        way[0] * 0.4 + Math.cos(a) * out,
        long * (0.45 + rand() * 0.2),
        way[2] * 0.4 + Math.sin(a) * out,
      ],
      r * 0.62,
      rand,
      forks - 1,
    );
  }
}

/** A model of white card and balsa, on a board of 45 by 35. */
export function houseModel(s: Sculpt, seed: number) {
  const CARD = 0xf3f0e8;
  const block = (at: Point, size: Point, paint: Paint = CARD) =>
    box(s, at, size, paint, 0, MATT);
  const thin = (a: Point, b: Point, wide = 0.13) =>
    stick(s, a, b, [wide, wide], BALSA);
  box(s, [0, 0.6, 0], [45, 1.2, 35], 0xd3b483, 0.1, GRAIN_X);
  // The ground rises in steps of card.
  above(s, 1.2, () => {
    plate(
      s,
      0.35,
      CARD,
      MATT,
      [-22, -17, 22, -17, 22, 6, 17, 9, 6, 9.4, -3, 13, -12, 12, -22, 15],
    );
    above(s, 0.35, () =>
      plate(
        s,
        0.35,
        CARD,
        MATT,
        [
          22, -17, 22, -9, 14, -9.4, 2, -11.6, -8, -11, -16, -13, -22, -12.4,
          -22, -17,
        ],
      ),
    );
    // A pool, and slabs that lead to the door.
    block([13, 0.42, 2.4], [8.6, 0.16, 5], BALSA);
    shifted(s, [13, 0.5 + LIFT, 2.4], () =>
      area(s, frame(0, 0, 7.4, 3.8), 0x9cc3cf, 0.06),
    );
    for (let i = 0; i < 5; i++)
      block([i * 0.3 - 5.6, 0.42, 5.7 + i * 1.6], [2.6, 0.16, 1.2], 0xe0ddd4);
  });
  const FLOOR = 5.6,
    LOW = 1.55,
    HIGH = LOW + FLOOR + 0.4,
    ROOF = HIGH + FLOOR + 0.4;
  /** A wall along X from 0. Each opening is from, to, sill and head. */
  const wall = (at: Point, turn: number, long: number, openings: number[]) =>
    s.group(at, [0, turn, 0], () => {
      const part = (a: number, b: number, low: number, high: number) =>
        block([(a + b) / 2, (low + high) / 2, 0], [b - a, high - low, 0.35]);
      let done = 0;
      for (const [a, b, sill, head] of fours(openings)) {
        part(done, a, 0, FLOOR);
        if (sill) part(a, b, 0, sill);
        part(a, b, head, FLOOR);
        const mid = (a + b) / 2;
        if (b - a > 3) thin([mid, sill, 0], [mid, head, 0], 0.18);
        done = b;
      }
      part(done, long, 0, FLOOR);
    });
  // Below there are glass doors to the front, and the entrance.
  wall(
    [-11, LOW, 4],
    0,
    19,
    [1.4, 4, 0.2, 4.6, 5, 7, 0, 4.4, 8.6, 17.6, 0.2, 4.8],
  );
  wall([8, LOW, 4], Math.PI / 2, 11, [1.4, 6.6, 0.2, 4.8, 8, 9.6, 2.6, 4.6]);
  wall([-11, LOW, -7], 0, 19, [2, 6, 2.2, 4.4, 9, 12, 2.2, 4.4]);
  wall([-11, LOW, 4], Math.PI / 2, 11, [2, 5, 1.4, 4.4]);
  block([-1.5, HIGH - 0.2, -1.5], [20, 0.4, 12]);
  // The upper floor juts out over the door, on two thin posts.
  block([-6, HIGH + 0.2, 0], [14, 0.4, 13]);
  for (const x of [-12.2, -0.2]) thin([x, LOW, 5.8], [x, HIGH, 5.8], 0.3);
  wall([-12.6, HIGH + 0.4, 6], 0, 13, [1, 6.4, 0.3, 4.6, 7.6, 12, 1.6, 4.6]);
  wall(
    [0.4, HIGH + 0.4, 6],
    Math.PI / 2,
    12,
    [1, 5, 0.2, 4.6, 7, 10.6, 1.8, 4.4],
  );
  wall([-12.6, HIGH + 0.4, -6], 0, 13, [2, 4, 2, 4.4, 8, 11, 2, 4.4]);
  wall([-12.6, HIGH + 0.4, 6], Math.PI / 2, 12, [1.4, 7.4, 1.2, 4.4]);
  // A flat roof with a rim, a chimney and a skylight.
  block([-6, ROOF + 0.2, 0], [15, 0.4, 14]);
  for (const z of [-6.9, 6.9]) block([-6, ROOF + 0.6, z], [15, 0.5, 0.2]);
  for (const x of [-13.4, 1.4]) block([x, ROOF + 0.6, 0], [0.2, 0.5, 13.6]);
  block([-9, ROOF + 1.1, -3], [2, 1.6, 2]);
  block([-3.4, ROOF + 0.65, 1.6], [3.6, 0.5, 2.6]);
  shifted(s, [-3.4, ROOF + 0.9 + LIFT, 1.6], () =>
    area(s, frame(0, 0, 3, 2), 0x8fa9b2, 0.1),
  );
  // Stairs up to the terrace, and its railing.
  for (let i = 1; i <= 10; i++)
    block([16.78 - i * 0.78, LOW + i * 0.3, -5], [0.8, i * 0.6, 2.8]);
  for (const [a, b] of [
    [
      [8.2, HIGH, -3.4],
      [8.2, HIGH, 4.2],
    ],
    [
      [8.2, HIGH, 4.2],
      [1.4, HIGH, 4.2],
    ],
    [
      [16.2, LOW + 0.5, -3.72],
      [8.8, HIGH, -3.72],
    ],
  ] as [Point, Point][]) {
    const post = (t: number, up: number) =>
      a.map((v, k) => v + (b[k]! - v) * t + (k === 1 ? up : 0)) as Point;
    for (let i = 0; i <= 6; i++) thin(post(i / 6, 0), post(i / 6, 1.7));
    for (const up of [0.9, 1.7]) thin(post(0, up), post(1, up));
  }
  // Two people on the terrace and one by the pool.
  for (const [x, y, z] of triples([5, HIGH, 1.6, 4, HIGH, 1, 8.4, LOW, 7])) {
    s.cylinder([x, y + 0.9, z], 0.28, 1.8, CARD, 0.12, MATT, 8);
    s.ball([x, y + 2.1, z], 0.25, CARD, MATT, 8);
  }
  const rand = seedRandom(seed * 23 + 9);
  for (const [x, z, long] of triples([
    -18, 6, 2.4, -17.6, -9.4, 3, 18.6, -12, 2.7, 3, 13, 2,
  ]))
    twig(s, [x, 1.2, z], [0, long, 0], 0.22, rand);
}

/** A tower that turns as it rises, on a board of 50 by 50. It's 45 high. */
export function towerModel(s: Sculpt) {
  const card = 0xf3f0e8,
    floors = 15,
    rise = 2.8,
    low = 2.4;
  box(s, [0, 0.9, 0], [50, 1.8, 50], WALNUT, 0.3, GRAIN_X);
  box(s, [0, 2.1, 0], [44, 0.6, 44], card, 0.05, MATT);
  s.cylinder(
    [0, low + (floors * rise) / 2, 0],
    3.6,
    floors * rise,
    BALSA,
    0.05,
  );
  for (let i = 0; i <= floors; i++) {
    const wide = 17 - i * 0.42,
      y = low + i * rise;
    s.group([0, y, 0], [0, i * 0.11, 0], () => {
      box(s, [0, 0.2, 0], [wide, 0.4, wide], card, 0.1, MATT);
      if (i === floors) return;
      for (const x of [-1, 0, 1])
        for (const z of [-1, 0, 1]) {
          if (!x && !z) continue;
          const at: Point = [
            (x * wide) / 2.3,
            rise / 2 + 0.2,
            (z * wide) / 2.3,
          ];
          box(s, at, [0.4, rise - 0.4, 0.4], BALSA, 0, GRAIN_Y);
        }
    });
  }
  // The streets round it, and trees that are balls on pins.
  const rand = seedRandom(5);
  for (const [x, z, w, d, high] of [
    [-16, -15, 9, 11, 8],
    [-17, 14, 8, 12, 5],
    [16, -16, 10, 8, 11],
    [17, 15, 9, 10, 6],
    [0, -18, 9, 6, 4],
  ] as const)
    box(s, [x, 2.4 + high / 2, z], [w, high, d], BALSA, 0.1, GRAIN_Y);
  for (let i = 0; i < 9; i++) {
    const at: Point = [-11 + i * 2.8, 2.4, 19.6 - (i % 2) * 1.6];
    const r = 0.8 + rand() * 0.5;
    s.cylinder([at[0], 3.2, at[2]], 0.1, 1.6, BALSA, 0, MATT, 6);
    s.ball([at[0], 4 + r * 0.8, at[2]], r, SAGE, MATT, 10);
  }
}

// What makes a desk one's own

/** A thick leaf from 0, 0, 0 towards +X, which curls up by `rise`. */
function fleshy(
  s: Sculpt,
  long: number,
  wide: number,
  thick: number,
  rise: number,
  paint: Paint,
  steps = 5,
) {
  surface(s, 6, steps, paint, 0.5, (u, v) => {
    const w = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * v ** 1.3)) ** 0.7;
    return [
      long * v,
      rise * v * v * long + Math.sin(u * TAU) * thick * w,
      Math.cos(u * TAU) * wide * w,
    ];
  });
}

/** A round cactus, an echeveria and an aloe, each in its own pot. */
export function cactus(s: Sculpt) {
  const profile = pairs([
    0, 0, 0, 0.7, 0.03, 0.74, 0.68, 0.92, 0.68, 0.92, 0.7, 1.02, 1, 1.04, 1,
    0.92, 0.86, 0.88,
  ]);
  const pot = (
    at: Point,
    r: number,
    h: number,
    paint: Paint,
    finish: number,
    draw: () => void,
  ) =>
    shifted(s, at, () => {
      turned(
        s,
        paint,
        finish,
        26,
        profile.flatMap(([y, k]) => [y * h, k * r]),
      );
      s.cylinder([0, h * 0.84, 0], r * 0.88, 0.2, 0x4a3a2c, 0, 0.95, 20);
      above(s, h * 0.86, draw);
    });
  const rand = seedRandom(31);
  pot([-7.4, 0, 1], 3.6, 6.2, CLAY, 0.8, () => {
    const RIBS = 11;
    /** Along a rib, and in the furrows between them. */
    const skin = (turn: number, v: number): Point => {
      const a = v * 2.75 + 0.35,
        rib = Math.abs(Math.cos(turn * RIBS * Math.PI)),
        r = Math.sin(a) * (2.46 + 0.54 * rib);
      return [
        Math.cos(turn * TAU) * r,
        2.7 - Math.cos(a) * 3.1,
        Math.sin(turn * TAU) * r,
      ];
    };
    surface(s, RIBS * 4, 10, 0x5b8052, 0.6, skin);
    // Its thorns, in threes.
    for (let i = 0; i < RIBS * 18; i++) {
      const at = skin(
        (i % RIBS) / RIBS,
        0.33 + (Math.floor(i / RIBS) % 6) * 0.105,
      );
      const way = at.map(
        (v, k) => (k === 1 ? v - 2.7 : v) / 3 + (rand() - 0.5) * 1.1,
      ) as Point;
      const tip = at.map((v, k) => v + way[k]! * 0.55) as Point;
      facet(s, way, 0xeadfbf, 0.6, [
        [at[0], at[1] - 0.04, at[2]],
        [at[0], at[1] + 0.04, at[2]],
        tip,
      ]);
    }
    // It's in flower.
    shifted(s, [0.3, 5.6, 0.2], () => {
      for (let i = 0; i < 9; i++)
        s.group(zero, [0, (i / 9) * TAU, 0.75], () =>
          fleshy(s, 1.3, 0.3, 0.05, 0.1, 0xd9728a, 3),
        );
      s.ball([0, 0.35, 0], 0.32, 0xeac45a, 0.8, 7);
    });
  });
  // Leaves turn by the same angle each time, and lie flatter further out.
  pot([0.6, 0, -2], 4, 5, 0xe9e5db, 0.3, () => {
    s.cylinder([0, 0.2, 0], 0.4, 1, 0x6f8468, 0, 0.7, 8);
    for (let i = 0; i < 26; i++) {
      const t = i / 25,
        paint = tint(t > 0.4 ? 0x86a99a : 0x9dbda6, 0.92 + (i % 3) * 0.06);
      s.group([0, 1.1 - t * 0.8, 0], [0, i * 2.4, 1.25 - t * 1.05], () =>
        fleshy(s, 1.3 + t * 3.5, 0.5 + t * 0.65, 0.16 + t * 0.08, 0.16, paint),
      );
    }
  });
  pot([7.8, 0, 1.4], 3.3, 5.4, 0x5e6a70, 0.75, () => {
    for (let i = 0; i < 15; i++)
      s.group(zero, [0, i * 2.4, 1.45 - i * 0.053], () =>
        fleshy(
          s,
          7.4 - i * 0.17 + rand(),
          0.52,
          0.2,
          rand() * 0.12 - 0.1,
          i % 2 ? 0x557c4c : 0x6a9058,
        ),
      );
  });
}

/** Land by its latitude, and how far it reaches to the west and the east there.
 * A row is joined to the one before it, unless that one is further south. */
const LAND: [Paint, number[]][] = [
  // Europe and Asia.
  [
    0xc9b583,
    [
      75, 95, 112, 72, 70, 142, 69, 40, 178, 66, 14, 188, 62, 6, 178, 59, 6,
      163, 55, 8, 137, 50, -1, 140, 47, -2, 137, 45, 0, 134, 45, 30, 134, 41,
      27, 129, 37, 27, 122, 36, 36, 120, 33, 35, 121, 30, 48, 122, 26, 57, 119,
      25, 62, 118, 22, 69, 114, 22, 69, 91, 18, 73, 84, 13, 74.5, 80, 8, 77, 78,
      22, 91, 108, 19, 94, 106, 16, 95, 108, 13, 98, 109, 9, 98.5, 105, 5,
      100.5, 103.4, 1.5, 103.3, 104.2, 33, 35, 48, 30, 35, 48, 26, 37, 50, 22,
      39, 59, 17, 43, 55, 13, 44, 47, 45, -1, 3, 43.5, -9, 3, 40, -9, 0.5, 37,
      -8.5, -1, 36, -6, -5, 45, 8, 13, 42, 11, 15, 38, 15.6, 16.6, 45, 14, 30,
      41, 19.5, 28, 38, 21.5, 24, 36.5, 22, 23, 45, 141.5, 142.5, 43, 140.5,
      145, 41, 140, 141.5, 37, 137, 141, 35, 132.5, 140, 31.3, 130, 132, 58.5,
      -6, -3, 55, -5.5, -1.5, 53, -4.5, 0.3, 51, -5, 1.4, 55, -8, -6, 52, -10,
      -6.5, 71, 23, 29, 68, 14, 33, 64, 10, 30, 62, 6, 30,
    ],
  ],
  // Africa and Madagascar.
  [
    0xc08a5c,
    [
      37, -2, 10, 34, -8, 11, 31, -10, 33, 25, -15, 35, 20, -17, 37, 15, -17,
      40, 11, -16, 51, 5, -8, 48, 5, 9, 48, 0, 9, 43, -5, 12, 39, -10, 13.5, 40,
      -15, 12, 40.5, -20, 13.5, 35, -26, 15, 33, -30, 17, 31, -34.5, 18.5, 24,
      -12, 49, 49.6, -16, 44.5, 50.3, -22, 43.5, 48, -25.5, 45, 47,
    ],
  ],
  // North America.
  [
    0x94a583,
    [
      71, -158, -154, 69.5, -163, -115, 66, -167, -88, 62, -165, -93, 59.5,
      -140, -94, 57, -134, -92, 55, -131, -82, 52, -128, -56, 49, -125, -65, 45,
      -124, -66, 42, -124.3, -70.5, 38, -123, -76, 35, -121, -76, 32, -117,
      -80.5, 30, -115.5, -81.5, 30, -84, -81.3, 25.3, -81, -80.3, 30, -115, -90,
      28, -112, -97, 25, -109, -97.3, 22, -105.5, -97.8, 19, -104.5, -95, 16,
      -96, -88.5, 14, -91, -83.3, 11, -86, -83.6, 8, -82, -77.5, 21.3, -90, -87,
      18, -93, -88, 32, -117, -115, 28, -114.5, -112, 23, -110, -109.5, 23, -83,
      -80, 20, -77.5, -74.3, 60, -165, -150, 58, -158, -153.5, 55.5, -163, -159,
      62, -78, -72, 59, -78, -64, 55, -79.5, -60, 52, -79, -55.7, 73, -88, -76,
      70, -82, -68, 66, -73, -62, 63, -70, -65, 73, -120, -100, 69.5, -115,
      -100, 82, -88, -64, 77, -90, -76,
    ],
  ],
  // South America.
  [
    0xb9705a,
    [
      12, -72.5, -71, 10, -75.5, -62, 5, -77.3, -52.5, 1, -79, -50, -2, -80.8,
      -44, -5, -81.2, -35.3, -8, -79.3, -34.8, -13, -76.5, -38.6, -18, -71,
      -39.3, -23, -70.4, -42, -28, -71, -48.6, -34, -72, -53.5, -38, -73.5,
      -57.6, -42, -73.8, -64, -47, -75.3, -66, -52, -74.5, -69, -55, -70, -65.5,
    ],
  ],
  // Australia and the islands round it.
  [
    0xd0a24e,
    [
      -40.8, 144.7, 148.3, -43.5, 146, 147.5, -34.5, 172.7, 173.2, -38, 174.7,
      178, -41.5, 172, 175.2, -46.5, 167.5, 170, -32, 115.7, 130, -35, 116.5,
      119, -32, 134, 152.5, -35, 136, 150.7, -38, 140.5, 150, -12, 131, 137,
      -15, 125, 145, -18, 122, 146.2, -22, 113.8, 150, -26, 113.5, 153.2, -32,
      115.7, 152.5, -11, 142, 143, -15, 141, 145, -6, 105.5, 108, -7.5, 106.5,
      113, -8.5, 111, 115, -1, 131, 135, -4, 135, 145, -7, 139, 147.5, -10,
      147.5, 150.5, 5.5, 95.3, 97, 0, 99.5, 103.5, -5.8, 104.5, 106, 7, 116.5,
      117, 4, 113, 118, 1, 109, 118, -4, 114.5, 116, 18.5, 120.7, 122, 14,
      120.5, 123, 8, 122.5, 126,
    ],
  ],
  // The ice round the South Pole, Greenland and Iceland.
  [
    0xebe6da,
    [
      -71, -180, 180, -80, -180, 180, -89.5, -180, 180, 83, -45, -28, 78, -70,
      -19, 74, -56, -20, 70, -54, -23, 66, -53, -36, 60, -45, -43, 66, -23, -15,
      63.5, -21, -17,
    ],
  ],
];

/** 30 high, with a brass meridian on a walnut foot. */
export function globe(s: Sculpt) {
  const [R, MIDDLE] = [10, 19];
  /** Seen from outside, east is to the right. */
  const at = (lat: number, lon: number, r: number): Point => {
    const [a, b] = [(lat / 180) * Math.PI, (lon / 180) * Math.PI];
    return [
      -Math.sin(b) * Math.cos(a) * r,
      Math.sin(a) * r,
      Math.cos(b) * Math.cos(a) * r,
    ];
  };
  turned(
    s,
    WALNUT,
    GRAIN_X,
    36,
    [
      0, 0, 0, 7.4, 0.5, 7.6, 1.2, 7.4, 1.6, 6.6, 2, 6.2, 2.4, 4.2, 3.2, 2.2,
      4.6, 1.4, 5.8, 1.9, 6.6, 1.9, 7.1, 1.1, 7.3, 0,
    ],
  );
  s.cylinder([0, 7.6, 0], 0.5, 1.2, BRASS, 0.05, BRUSHED, 12);
  // Its axis leans as the earth's does. Africa is in front.
  s.group([0, MIDDLE, 0], [0, 0, -0.41], () => {
    pipe(
      s,
      0.32,
      BRASS,
      BRUSHED,
      8,
      Array.from({ length: 29 }, (_, i): Point => {
        const a = (i / 28 - 0.5) * Math.PI;
        return [Math.cos(a) * (R + 1), Math.sin(a) * (R + 1), 0];
      }),
    );
    for (const side of [-1, 1]) {
      s.cylinder([0, side * (R + 0.7), 0], 0.28, 1.6, BRASS, 0.05, BRUSHED, 10);
      s.ball([0, side * (R + 1.4), 0], 0.5, BRASS, METAL + 0.2, 10);
    }
    s.group(zero, [0, 0.45, 0], () => {
      s.ball(zero, R, 0x7d9da3, 0.35, 36);
      for (const [paint, rows] of LAND)
        triples(rows).forEach((low, i, list) => {
          const top = list[i - 1];
          if (!top || top[0] <= low[0]) return;
          const wide = Math.max(top[2] - top[1], low[2] - low[1]);
          // Where two parts of a coast overlap, one is a little higher.
          const r = R + 0.07 + (i % 3) * 0.004;
          surface(
            s,
            Math.ceil(wide / 9),
            Math.ceil((top[0] - low[0]) / 7),
            paint,
            0.45,
            (u, v) => {
              const [lat, west, east] = low.map(
                (k, n) => k + (top[n]! - k) * v,
              ) as Point;
              return at(lat, west + (east - west) * u, r);
            },
          );
        });
      // The equator and the tropics.
      for (const lat of [0, 23.4, -23.4]) {
        const [, y, r] = at(lat, 0, R + 0.14);
        s.lathe([0, y, 0], pairs([-0.03, r, 0.03, r]), 0x5f7a80, 0.5, 48);
      }
    });
  });
}

/** A framed photo, 19 by 14, that leans back on its strut. */
export function photoFrame(s: Sculpt) {
  const LEAN = 0.24;
  /** Someone who looks at the sea, with short or long hair. */
  const person = (
    x: number,
    z: number,
    shirt: Paint,
    hair: Paint,
    down: number,
  ): Part[] => {
    const hem = 4.8 - z,
      back = [1.9, hem, 1.75, 2.4, 0.8, 1.5, -0.8, 1.5, -1.75, 2.4, -1.9, hem];
    const locks = [
      0.93,
      0,
      -0.93,
      0,
      -1 - down / 12,
      down,
      1 + down / 12,
      down,
    ];
    return [
      [moved(back, x, z), shirt, tint(shirt, 0.65)],
      [moved([0.4, 0.5, -0.4, 0.5, -0.5, 1.7, 0.5, 1.7], x, z), 0xc99a7c],
      [arc(x, z, 0.95, 14), hair],
      [moved(locks, x, z), hair, tint(hair, 0.8)],
    ];
  };
  const sea: Part[] = [
    [frame(0, -2.6, 14.4, 4.4), 0x86aecb, 0xf0e2cd],
    [frame(0, 0.6, 14.4, 2.4), 0x4f8296, 0x93b8b4],
    [[7.2, 1.3, -7.2, 1.7, -7.2, 4.8, 7.2, 4.8], 0xe9e4d4, 0xc7b083],
    ...person(1.7, -2.3, 0xb5563f, 0x4a3020, 0.7),
    ...person(-1.6, -1.6, 0xe6dfcd, 0xa67b45, 2.7),
  ];
  s.group([0, 0.1, 2], [Math.PI / 2 - LEAN, 0, 0], () =>
    shifted(s, [0, 0, -7], () => {
      for (const side of [-1, 1]) {
        box(s, [0, 0, side * 6.4], [19, 1.4, 1.2], WALNUT, 0.2, GRAIN_X);
        box(s, [side * 8.9, 0, 0], [1.2, 1.4, 11.8], WALNUT, 0.2, GRAIN_Y);
      }
      box(s, [0, -0.3, 0], [18, 0.5, 13], 0x8a6f50, 0, MATT);
      collage(s, 0.12, [[frame(0, 0, 16.8, 11.8), WHITE], ...sea]);
    }),
  );
  // The strut, from the middle of its back down to the desk.
  stick(s, [0, 8.6, -0.7], [0, 0.1, -5.6], [0.3, 4], 0x8a6f50);
}

/** A month in days, under a photo, on a card folded like a tent. */
export function deskCalendar(s: Sculpt) {
  const [w, h, LEAN] = [22, 16, 0.28];
  const deep = Math.sin(LEAN) * h;
  for (const side of [-1, 1])
    s.group([0, 0, side * deep], [side * (Math.PI / 2 - LEAN), 0, 0], () =>
      box(
        s,
        [0, -0.08, (-side * h) / 2],
        [side > 0 ? w : w - 0.2, 0.16, h],
        side > 0 ? WHITE : CARDBOARD,
        0,
        MATT,
      ),
    );
  /** A ridge from left to right, which is paler down in the mist. */
  const ridge = (tops: number[], paint: Paint, mist: Paint): Part => [
    [10.1, 7.1, ...tops, 1.1, 7.1],
    paint,
    mist,
  ];
  s.group([0, 0, deep], [Math.PI / 2 - LEAN, 0, 0], () =>
    shifted(s, [0, LIFT, -h / 2], () => {
      collage(s, 0.4, [
        [frame(5.6, 0.4, 9, 13.4), 0x9dbccc, 0xf6d9b4],
        ridge(
          [10.1, -1.6, 8, -2.8, 6.6, -1.8, 4.2, -3.4, 2.4, -2.2, 1.1, -2.6],
          0xa9b9c2,
          0xf2ddc4,
        ),
        ridge(
          [10.1, 0.4, 8.6, 0.8, 6, -0.6, 4, 0.6, 1.1, -0.9],
          0x7d959c,
          0xd8d3c0,
        ),
        ridge(
          [10.1, 1.6, 8, 1.4, 5.4, 2.8, 3, 1.9, 1.1, 2.3],
          0x53736f,
          0xa3b09a,
        ),
        ridge([10.1, 4.6, 6.8, 3.6, 3.6, 4.6, 1.1, 5], 0x35513f, 0x6f8156),
      ]);
      area(s, frame(-4.9, -5.2, 5, 1.2), CLAY);
      const day = (i: number, week: number): [number, number] => [
        -0.6 - i * 1.55,
        -1.5 + week * 1.75,
      ];
      for (let i = 0; i < 7; i++)
        area(s, frame(day(i, 0)[0], -3.2, 0.8, 0.3), i > 4 ? RED : GRAPHITE);
      for (let i = 2; i < 33; i++) {
        const [x, z] = day(i % 7, Math.floor(i / 7));
        // From the tenth on, a number is wider.
        const wide = i < 11 ? 0.2 : 0.46;
        collage(s, MATT, [
          [frame(x, z, 1.4, 1.6), i % 7 > 4 ? 0xeed3c6 : 0xe6e7e2],
          [frame(x + 0.52 - wide / 2, z - 0.45, wide, 0.36), GRAPHITE],
        ]);
      }
      above(s, 2 * LIFT, () =>
        line(s, arc(-5.25, 2, 0.95, 16, 0.2, 6.8), 0.13, RED),
      );
    }),
  );
  s.group([0, Math.cos(LEAN) * h, 0], [0, Math.PI / 2, 0], () =>
    spiral(s, zero, w - 1.5, 0.55, GRAPHITE),
  );
}

/** For reading, folded, with the lenses up. */
export function glasses({ s, glass }: Hands) {
  const SHELL = 0x5b3a22;
  /** A bent rod on either side of the nose. */
  const bar = (
    side: number,
    r: number | number[],
    points: number[],
    paint: Paint = SHELL,
  ) =>
    pipe(
      s,
      r,
      paint,
      0.12,
      8,
      triples(points).map(([x, y, z]) => [x * side, y, z]),
    );
  const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.78;
  const rim = pairs(arc(0, 0, 1, 28)).flatMap(([x, z]) => [
    3.3 + soft(x) * 2.5,
    0,
    soft(z) * 2,
  ]);
  for (const hand of [s, glass])
    hand.group([0, 1.42, 0], [0.42, 0, 0], () => {
      for (const side of [-1, 1]) {
        if (hand === glass) {
          const lens = triples(rim).map(([x, , z]): Point => [x * side, 0, z]);
          facet(glass, UP, CLEAR, 0.04, lens);
          continue;
        }
        bar(side, 0.26, rim);
        bar(side, [0.3, 0.32, 0.28], [5.7, 0, -0.9, 6.3, 0, -1, 6.5, -0.3, -1]);
        // Half the bridge, and what rests on a nose.
        bar(side, 0.26, [1.1, 0, -0.5, 0.5, 0.1, -0.9, -0.05, 0.12, -1]);
        bar(side, [0.2, 0.26], [1, 0, 0.4, 1.1, -0.5, 0.9], CREAM);
      }
    });
  // The arms cross under the frame, and their ends bend down behind an ear.
  bar(
    1,
    0.24,
    [
      6.5, 1.5, -1, 6.1, 1.05, -1.2, 0, 0.95, -1.3, -4.6, 0.9, -1, -6.3, 0.6,
      -0.2, -7.4, 0.24, 0.9,
    ],
  );
  bar(
    -1,
    0.24,
    [
      6.5, 1.5, -1, 6.1, 0.52, -1.7, 0, 0.42, -1.8, -4.6, 0.37, -1.5, -6.3, 0.3,
      -0.7, -7.4, 0.24, 0.4,
    ],
  );
  s.ball([-7.4, 0.24, 0.9], 0.24, SHELL, 0.12, 8);
  s.ball([7.4, 0.24, 0.4], 0.24, SHELL, 0.12, 8);
}

/** Chocolate chip cookies and shortbread on a plate, with some crumbs. */
export function biscuits(s: Sculpt) {
  turned(
    s,
    0xe9e4d8,
    GLAZE,
    40,
    [
      0, 0, 0, 5.4, 0.4, 5.7, 1.3, 9, 1.8, 10, 1.95, 10, 1.9, 9.7, 1, 6.6, 0.75,
      5.4, 0.7, 0,
    ],
  );
  turned(s, PETROL, GLAZE, 40, [1.75, 10.02, 1.98, 10.03, 1.95, 9.66]);
  const rand = seedRandom(19);
  const cookie = (at: Point, tilt: Point) =>
    s.group(at, tilt, () => {
      const a = rand() * 6;
      /** From its lower edge over its top, and never quite round. */
      const dough = (turn: number, v: number): Point => {
        const b = v * 2.0707 - 0.5,
          wobble =
            1 + 0.04 * Math.sin(turn * 3 + a) + 0.025 * Math.sin(turn * 7 + a),
          r = 3.3 * Math.cos(b) ** 0.6 * wobble;
        return [
          Math.cos(turn) * r,
          0.45 + (b < 0 ? 0.9 : 0.5) * Math.sin(b),
          Math.sin(turn) * r,
        ];
      };
      surface(s, 22, 7, 0xb5793f, MATT, (u, v) => dough(u * TAU, v));
      for (let i = 0; i < 9; i++)
        s.egg(
          dough(i * 2.4 + rand(), 0.94 - Math.sqrt(i / 9) * 0.4),
          [0.4 + rand() * 0.12, 0.24, 0.34],
          0x3a2114,
          0.35,
          7,
        );
    });
  cookie([3, 0.75, 2.6], zero);
  cookie([-3.6, 0.75, 2.2], [0, 1, 0]);
  cookie([-0.6, 1.62, 0.2], [-0.16, 2, 0.04]);
  for (const [x, y, z, turn] of fours([
    3.4, 0.72, -3.4, 0.2, -3, 0.72, -4, -0.3, 0.4, 1.94, -4.6, 0.35,
  ]))
    s.group([x, y, z], [0, turn, 0], () => {
      box(s, [0, 0.6, 0], [6.4, 1.2, 2.1], 0xe6c78e, 0.25, 0.9);
      above(s, 1.2 + LIFT, () => {
        for (const x of [-2.2, -1.1, 0, 1.1, 2.2])
          for (const z of [-0.4, 0.4]) area(s, arc(x, z, 0.11, 6), 0x9a7443);
      });
    });
  // The crumbs lie in front, where the plate is bare.
  for (let i = 0; i < 8; i++)
    s.ball(
      [rand() * 1.3 - 0.9, 0.78, 4.1 + rand() * 1.2],
      0.07 + rand() * 0.09,
      0xb5793f,
      0.9,
      6,
    );
}

/** Its next tissue is ready. */
export function tissueBox(s: Sculpt) {
  const [w, h, d] = [23, 8.4, 12];
  box(s, [0, h / 2, 0], [w, h, d], PETROL, 0.12, 0.6);
  // Leaves in rows on its sides, and on its top round the slot.
  const pattern = (wide: number, high: number, slot = 0) => {
    const [cols, rows] = [Math.floor(wide / 2.45), Math.floor(high / 2.3)];
    for (let i = 0; i < cols * rows; i++) {
      const x = ((i % cols) - (cols - 1) / 2) * 2.4,
        z = (Math.floor(i / cols) - (rows - 1) / 2) * 2.2;
      if (Math.hypot(x / 8, z / 3.4) < slot) continue;
      const leaf = [0, 0.68, 0.5, 0.03, 0.62, -0.67, 0.12, -0.17];
      for (const side of [-1, 1])
        area(s, moved(leaf, x, z, side), side > 0 ? 0x9db7a6 : 0xd8c9a0, 0.6);
    }
  };
  above(s, h + LIFT, () => {
    pattern(w, d, 1);
    const oval = pairs(arc(0, 0, 1, 24)).flatMap(([x, z]) => [x * 7, z * 2.4]);
    area(s, oval, 0x1c2f36);
  });
  for (let i = 0; i < 4; i++) {
    const out = (i % 2 ? w : d) / 2;
    s.group([0, h / 2, 0], [0, (i / 4) * TAU, 0], () =>
      s.group([0, 0, out + LIFT], [Math.PI / 2, 0, 0], () =>
        pattern(i % 2 ? d : w, h),
      ),
    );
  }
  // It fans out of the slot in folds, and its top edge falls over.
  surface(s, 44, 9, 0xfbfbf9, 0.9, (u, v) => {
    const a = u * TAU,
      fold = Math.sin(a * 5 + 0.7) * 0.6 + Math.sin(a * 3) * 0.7,
      high = 7 * v * (1 + 0.24 * Math.sin(a * 2 + 0.5) + 0.1 * Math.sin(a * 5)),
      wide = 1 - 0.5 * Math.sin(v * Math.PI * 0.75);
    return [
      Math.cos(a) * (4.4 * wide + fold * v * 1.2) + v * v * 0.8,
      h + 0.06 + high - 1.6 * v ** 4,
      Math.sin(a) * (1.1 + v * 1.3 + fold * v * 0.9) + v * v * 1.1,
    ];
  });
}

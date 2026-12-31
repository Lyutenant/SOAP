import {
  rgb,
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import { CLOTH, WOOD } from "../kit/surface";

// Things that stand on the road, in centimetres. Each stands on 0 and is about
// 7 wide, as wide as what a bar can hit. Players come from -Z.

/** The road lights a whole thing evenly, so its paint holds the shading: darker
 * and warmer where it faces down and close to the road. */
function shaded(paint: Paint, up: number, height: number): Point {
  const light = (0.8 + 0.2 * up) * (1 - 0.3 * Math.exp(-height / 0.7));
  const [r, g, b] = rgb(paint);
  return [r * light ** 0.85, g * light, b * light ** 1.1];
}

/** A curved surface through `f`, where both numbers run from 0 to 1. Going up
 * with `v`, it faces out if `u` turns from X to Z. */
function skin(
  s: Sculpt,
  nu: number,
  nv: number,
  f: (u: number, v: number) => Point,
  paint: (at: Point, u: number, v: number) => Paint,
  finish: number,
) {
  const first = s.size;
  const e = 1e-3;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv;
      // Where a surface closes to a point, look just beside it.
      const t = Math.min(1 - 2 * e, Math.max(2 * e, v));
      const a = f(u - e, t),
        b = f(u + e, t),
        c = f(u, t - e),
        d = f(u, t + e);
      const x = b.map((k, n) => k - a[n]!) as Point,
        y = d.map((k, n) => k - c[n]!) as Point;
      const out: Point = [
        y[1] * x[2] - y[2] * x[1],
        y[2] * x[0] - y[0] * x[2],
        y[0] * x[1] - y[1] * x[0],
      ];
      const at = f(u, v);
      const up = out[1] / (Math.hypot(...out) || 1);
      s.vertex(at, out, shaded(paint(at, u, v), up, at[1]), finish);
      const k = first + j * (nu + 1) + i;
      if (i && j) s.join(k - nu - 2, k - nu - 1, k, k - 1);
    }
}

/** A smooth way through the rows of a table, from its first at 0 to its last
 * at 1. */
function along<T extends number[]>(rows: T[], t: number) {
  const last = rows.length - 1;
  const at = Math.min(1, Math.max(0, t)) * last;
  const i = Math.min(last - 1, Math.floor(at)),
    k = at - i;
  const row = (n: number) => rows[Math.min(last, Math.max(0, n))]!;
  return row(i).map((b, n) => {
    const a = row(i - 1)[n]!,
      c = row(i + 1)[n]!,
      d = row(i + 2)[n]!;
    const bend = 2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a);
    return b + 0.5 * k * (c - a + k * bend);
  }) as T;
}

const YELLOW = 0xf7b918;
const BILL = 0xe0681a;
/** Soft plastic with a slight gloss. */
const VINYL = 0.32;
/** From the tail to the breast: X, bottom, top and half the width. */
const BODY: [number, number, number, number][] = [
  [-4.15, 4.75, 4.75, 0],
  [-4.05, 4.2, 4.95, 0.45],
  [-3.6, 2.9, 4.75, 1.05],
  [-2.9, 1.5, 4.25, 1.8],
  [-1.9, 0.35, 3.95, 2.45],
  [-0.7, -0.15, 3.95, 2.85],
  [0.6, -0.15, 4.05, 2.9],
  [1.7, 0, 4, 2.65],
  [2.6, 0.5, 3.65, 2.05],
  [3.15, 1.25, 3.05, 1.15],
  [3.32, 2.15, 2.15, 0],
];
/** Up the neck and over the head: Y, half the length, half the width, X. The
 * neck widens until it lies on the body, so no seam shows. */
const HEAD: [number, number, number, number][] = [
  [2.7, 2.62, 2.75, 0.6],
  [3.3, 2.3, 2.32, 0.78],
  [3.9, 1.93, 1.94, 1],
  [4.5, 1.76, 1.74, 1.18],
  [5.1, 1.93, 1.94, 1.35],
  [5.8, 2.16, 2.14, 1.45],
  [6.6, 2.12, 2.06, 1.45],
  [7.3, 1.72, 1.68, 1.4],
  [7.8, 1.05, 1.02, 1.35],
  [7.98, 0, 0, 1.3],
];

/** A bath duck of moulded vinyl, looking past the player's left. */
export function rubberDuck(s: Sculpt) {
  const body = (u: number, v: number): Point => {
    const [x, low, top, wide] = along(BODY, v);
    const middle = low + (top - low) * 0.45,
      up = Math.cos(u * TAU);
    return [
      x,
      Math.max(0, middle + up * (up > 0 ? top - middle : middle - low)),
      -wide * Math.sin(u * TAU),
    ];
  };
  /** The neck and head, or a little outside them for what is painted on. */
  const head = (u: number, v: number, out = 0): Point => {
    const [y, long, wide, x] = along(HEAD, v);
    return [
      x + (long + out) * Math.cos(u * TAU),
      y,
      (wide + out) * Math.sin(u * TAU),
    ];
  };
  s.group(
    [0.19, 0, 0.06],
    [0, Math.PI - 0.72, 0],
    () => {
      skin(s, 28, 18, body, () => YELLOW, VINYL);
      skin(
        s,
        26,
        16,
        head,
        ([, y]) => tint(YELLOW, 1 - 0.1 * Math.exp(-(((y - 4.4) / 0.6) ** 2))),
        VINYL,
      );
      for (const side of [-1, 1]) {
        // A wing lies on the body and lifts off towards its tip. Its edge is
        // soft, with painted shade: a sharp one glitters from far away.
        skin(
          s,
          12,
          12,
          (a, p) => {
            const q = (a * 2 - 1) * side,
              wide = 0.085 * Math.sin(Math.PI * p ** 0.62) ** 0.6 + 0.004;
            const [x, y, z] = body(
              -side * (0.215 - 0.05 * (1 - p) ** 1.5 + q * wide),
              0.72 - 0.46 * p,
            );
            const thick = (1 - q ** 4) * (0.22 + 0.25 * p);
            return [x, y, z + side * thick];
          },
          (_, a) => tint(YELLOW, 1 - 0.25 * (a * 2 - 1) ** 8),
          VINYL,
        );
        // Eyes are flat paint: a black spot on a white one.
        for (const [size, out, paint] of [
          [1, 0.03, 0xf4f1ea],
          [0.78, 0.06, 0x14110f],
        ] as const)
          skin(
            s,
            16,
            1,
            (u, v) =>
              head(
                side * (0.15 - 0.021 * size * v * Math.cos(u * TAU)),
                0.645 + 0.05 * size * v * Math.sin(u * TAU),
                out,
              ),
            () => paint,
            0.15,
          );
      }
      // Two halves of a bill, the upper one longer and turned up at the end.
      for (const [low, long, wide, thick] of [
        [5.62, 1.8, 1.2, 0.74],
        [5.57, 1.5, 1.04, -0.55],
      ] as const)
        skin(
          s,
          14,
          8,
          (u, v) => {
            const x = long * Math.sin((v * Math.PI) / 2),
              end = Math.cos((v * Math.PI) / 2) ** 0.6;
            const y = Math.max(0, Math.sin(u * TAU) * Math.sign(thick));
            return [
              3.15 + x,
              low + y * thick * end + 0.12 * x * x,
              wide * end * (0.85 + 0.25 * v) * Math.cos(u * TAU),
            ];
          },
          () => BILL,
          VINYL,
        );
    },
    0.915,
  );
}

const BEECH = 0xbf9973;
const BRISTLE = 0xf0e4c6;
/** The same hairs at their roots, in the shade of the others. */
const DEEP = 0xab8552;

/** A wooden nail brush on its back. */
export function nailBrush(s: Sculpt) {
  const rand = seedRandom(11);
  const top = 2.1;
  /** Up the side of the block, with a groove for the fingers: height and how
   * much narrower it is than its outline. */
  const edge: [number, number][] = [
    [0, 0.25],
    [0.03, 0.1],
    [0.15, 0],
    [0.6, 0],
    [0.82, 0.15],
    [1.05, 0.21],
    [1.28, 0.15],
    [1.5, 0],
    [1.95, 0],
    [2.07, 0.1],
    [top, 0.25],
    [top, 2],
  ];
  skin(
    s,
    36,
    11,
    (u, v) => {
      const round = (x: number) => Math.sign(x) * Math.abs(x) ** 0.5;
      const x = round(Math.cos(u * TAU)),
        [y, inset] = along(edge, v);
      const waist = 0.3 * Math.exp(-((x * 2) ** 2));
      return [
        x * (3.5 - inset),
        y,
        round(Math.sin(u * TAU)) * (2.15 - waist - inset),
      ];
    },
    // Dark between the tufts.
    (_, u, v) => tint(BEECH, v > 0.95 ? 0.4 : 1),
    WOOD + 0.1,
  );
  // Rows of tufts, each a core of packed hairs with loose ones round it.
  for (let row = -2; row <= 2; row++)
    for (let i = -5.5 + (row & 1) / 2; i <= 5.5; i++) {
      const [x, z] = [i * 0.53, row * 0.66];
      if ((x / 3.2) ** 4 + (z / 1.7) ** 4 > 1.05) continue;
      const lean = [x * 0.04 + (rand() - 0.5) * 0.08, z * 0.08] as const;
      const high = 2.15 + (rand() - 0.5) * 0.15;
      const point = (a: number, r: number, h: number): Point => [
        x + lean[0] * h + Math.cos(a) * r,
        top + h,
        z + lean[1] * h + Math.sin(a) * r,
      ];
      skin(
        s,
        8,
        1,
        (u, v) => point(u * TAU, 0.18 + 0.07 * v, v * high * 0.88),
        (_, u, v) =>
          tint(v ? BRISTLE : DEEP, Math.round(u * 8) % 2 ? 0.8 : 1.02),
        0.8,
      );
      // Hairs in pairs, which share their root and split at the tip.
      for (let k = 0; k < 12; k++) {
        const a = rand() * TAU,
          r = 0.32 * Math.sqrt(rand()),
          turn = rand() * TAU,
          light = 0.84 + rand() * 0.2;
        const first = s.size;
        for (const [out, h, aside, paint] of [
          [0.7, 0, 0, DEEP],
          [1, high + rand() * 0.18, -0.07, BRISTLE],
          [1, high * 0.86, 0, BRISTLE],
          [1, high + rand() * 0.18, 0.07, BRISTLE],
        ] as const) {
          const p = point(a, r * out, h);
          s.vertex(
            [
              p[0] + Math.cos(turn) * aside,
              p[1],
              p[2] + Math.sin(turn) * aside,
            ],
            [Math.cos(a), 0.7, Math.sin(a)],
            tint(paint, light),
            0.8,
          );
        }
        s.join(first, first + 1, first + 2, first + 3);
      }
    }
}

const CORK = 0xc29d71;

/** The turned cork stopper of a jar of bath salts. */
export function stopper(s: Sculpt) {
  const rand = seedRandom(5);
  /** Up the side and over the top: height, radius and rows to the next. */
  const profile = [
    [0, 2.75, 1],
    [0.3, 3.05, 6],
    [4.4, 3.5, 1],
    [4.75, 3.15, 5],
    [4.75, 0, 0],
  ] as const;
  const mottled = ([x, y, z]: Point) =>
    tint(
      CORK,
      0.96 +
        0.045 * Math.sin(x * 2.3 + Math.sin(z * 1.7 + y * 0.4) * 2) +
        0.045 * Math.sin(z * 3.7 + Math.sin(x * 2.9 - y * 0.6) * 2),
    );
  for (const [i, [low, wide, rows]] of profile.slice(0, -1).entries()) {
    const [high, narrow] = profile[i + 1]!;
    skin(
      s,
      44,
      rows,
      (u, v) => {
        const r = wide + (narrow - wide) * v;
        return [
          Math.cos(u * TAU) * r,
          low + (high - low) * v,
          Math.sin(u * TAU) * r,
        ];
      },
      mottled,
      CLOTH,
    );
  }
  // Pores in the bark. They run from top to bottom, so they are long on the
  // side and round on the top.
  for (let k = 0; k < 280; k++) {
    const onTop = k % 5 < 2;
    const size = 0.03 + 0.09 * rand() ** 4,
      long = onTop ? 1 + rand() * 0.5 : 1.6 + rand() * 3;
    const a = rand() * TAU,
      r = 3 * Math.sqrt(rand()),
      h = 0.6 + rand() * 3.5,
      lean = (rand() - 0.5) * 0.5;
    const dark = tint(0x5c4430, 0.65 + rand() * 0.75);
    // Each a little higher than the last, so those that overlap don't flicker.
    const lift = 0.02 + k * 1e-4;
    const first = s.size;
    for (let j = 0; j < 8; j++) {
      const turn = (j / 8) * TAU,
        wide = size * (0.8 + rand() * 0.4);
      const q = Math.sin(turn) * wide * long,
        p = Math.cos(turn) * wide + q * lean;
      const out = 3.05 + ((h + q - 0.3) / 4.1) * 0.45 + lift,
        b = a + p / out;
      const [at, normal]: [Point, Point] = onTop
        ? [
            [Math.cos(a) * r + p, 4.75 + lift, Math.sin(a) * r + q],
            [0, 1, 0],
          ]
        : [
            [Math.cos(b) * out, h + q, Math.sin(b) * out],
            [Math.cos(b), -0.1, Math.sin(b)],
          ];
      s.vertex(at, normal, dark, CLOTH);
    }
    for (const j of [1, 3, 5])
      s.join(first, first + j, first + j + 1, first + j + 2);
  }
}

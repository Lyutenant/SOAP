import { TAU, type Paint, type Point, type Sculpt } from "../sculpt";

// Shapes for furniture. Lengths are whatever the caller draws in.

const GLAZE = 0.1;

export const zero: Point = [0, 0, 0];

/** Cuts a long list of numbers into pieces of `size`. */
export const every =
  <T extends number[]>(size: number) =>
  (list: number[]) =>
    Array.from(
      { length: list.length / size },
      (_, i) => list.slice(i * size, i * size + size) as T,
    );
/** X and Y, for example, or a height and a radius. */
export const pairs = every<[number, number]>(2);
/** Mostly X, Y and Z. */
export const triples = every<Point>(3);
export const fours = every<[number, number, number, number]>(4);

/** A box with softened edges. */
export function box(
  s: Sculpt,
  center: Point,
  size: Point,
  paint: Paint,
  radius = 0,
  finish = 0.3,
  steps = radius > 1.2 ? 3 : 1,
) {
  s.box(center, size, paint, radius, finish, steps);
}

/** A curved surface through `f`, where both numbers run from 0 to 1. Going up
 * with `v`, it faces out if `u` turns from X to Z. */
export function sheet(
  s: Sculpt,
  nu: number,
  nv: number,
  f: (u: number, v: number) => Point,
  paint: Paint,
  finish: number,
  uv: [number, number] = [1, 1],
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
      s.vertex(
        f(u, v),
        [
          y[1] * x[2] - y[2] * x[1],
          y[2] * x[0] - y[0] * x[2],
          y[0] * x[1] - y[1] * x[0],
        ],
        paint,
        finish,
        u * uv[0],
        v * uv[1],
      );
      const k = first + j * (nu + 1) + i;
      if (i && j) s.join(k - nu - 2, k - nu - 1, k, k - 1);
    }
}

/** Height, half width, half depth and how far forward its middle is. */
export type Ring = [number, number, number, number?];

export function smooth(rings: Ring[], v: number, k: 0 | 1 | 2 | 3) {
  const at = Math.min(rings.length - 1, Math.max(0, v * (rings.length - 1)));
  const i = Math.min(rings.length - 2, Math.floor(at)),
    t = at - i;
  const get = (n: number) =>
    rings[Math.min(rings.length - 1, Math.max(0, n))]![k] ?? 0;
  const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}

/** A body with rounded sides, as cast from porcelain. Rings go up the outside,
 * over the rim and down the inside. A higher `square` has squarer corners. */
export function cast(
  s: Sculpt,
  rings: Ring[],
  paint: Paint,
  finish = GLAZE,
  square = 2,
  sides = 48,
  uv: [number, number] = [1, 1],
) {
  const power = 2 / square;
  const round = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  sheet(
    s,
    sides,
    (rings.length - 1) * 3,
    (u, v) => [
      smooth(rings, v, 1) * round(Math.cos(u * TAU)),
      smooth(rings, v, 0),
      smooth(rings, v, 3) + smooth(rings, v, 2) * round(Math.sin(u * TAU)),
    ],
    paint,
    finish,
    uv,
  );
}

/** A flat round or oval top, facing up. */
export function pool(
  s: Sculpt,
  y: number,
  a: number,
  b: number,
  square: number,
  paint: Paint,
  finish: number,
) {
  cast(
    s,
    [
      [y, a, b],
      [y, a / 2, b / 2],
      [y, 0.1, 0.1],
    ],
    paint,
    finish,
    square,
  );
}

export function bend(points: Point[], steps = 6): Point[] {
  const out: Point[] = [];
  const at = (i: number, k: number) =>
    points[Math.min(points.length - 1, Math.max(0, i))]![k]!;
  for (let i = 0; i < points.length - 1; i++)
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      out.push(
        [0, 1, 2].map((k) => {
          const [a, b, c, d] = [
            at(i - 1, k),
            at(i, k),
            at(i + 1, k),
            at(i + 2, k),
          ];
          return (
            b +
            0.5 *
              t *
              (c -
                a +
                t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
          );
        }) as Point,
      );
    }
  out.push(points.at(-1)!);
  return out;
}

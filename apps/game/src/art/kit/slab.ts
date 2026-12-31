import type { Paint, Point, Sculpt } from "../sculpt";

/** Longest side of a piece of wall or floor. Shadows are stored at corners. */
const PIECE = 3;

/** Flat wall or floor from `at`, along two sides, in small pieces. */
export function slab(
  s: Sculpt,
  at: Point,
  a: Point,
  b: Point,
  normal: Point,
  paint: Paint,
  finish: number,
  tile: [number, number],
) {
  const [long, high] = [Math.hypot(...a), Math.hypot(...b)];
  const nu = Math.ceil(long / PIECE),
    nv = Math.ceil(high / PIECE);
  const first = s.size;
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv;
      s.vertex(
        at.map((k, n) => k + a[n]! * u + b[n]! * v) as Point,
        normal,
        paint,
        finish,
        (u * long) / tile[0] + 0.001,
        (v * high) / tile[1],
      );
      const k = first + j * (nu + 1) + i;
      if (i && j) s.join(k - nu - 2, k - nu - 1, k, k - 1);
    }
}

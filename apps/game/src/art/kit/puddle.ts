import { frame, type Ride } from "@soap/physics";
import type { Point, Sculpt } from "../sculpt";

/** Something runny on the road. `t` goes from 0 to 1 down the road, and `u`
 * from -1 to 1 across it. */
interface Puddle {
  /** Where it starts and ends, from `at`. */
  from: number;
  to: number;
  /** Its middle and half its width, in units from the middle of the road. */
  middle(t: number): number;
  half(t: number): number;
  /** How thick it is between its edges, where it always ends just below the
   * road. */
  high(u: number, t: number): number;
  /** Its color where it's thin and where it's `deep`. */
  paints: readonly [Point, Point];
  deep: number;
  finish: number;
}

/** Its edges go this far below the road, so that no gap shows. */
const SUNK = 0.05;
const COLUMNS = 22;
/** Longest piece of it along the road. */
const STEP = 0.3;
const FEWEST = 10;

export function puddle(s: Sculpt, ride: Ride, at: number, p: Puddle) {
  const f = frame();
  const rows = Math.max(FEWEST, Math.ceil((p.to - p.from) / STEP));
  const heights: number[] = [];
  const points: Point[][] = [];
  for (let i = 0; i <= rows; i++) {
    // Both ends are round, so more rows go there.
    const t = (1 - Math.cos((Math.PI * i) / rows)) / 2;
    points.push(
      Array.from({ length: COLUMNS + 1 }, (_, j) => {
        const u = -Math.cos((Math.PI * j) / COLUMNS);
        const edge = Math.min(1 - Math.abs(u), 4 * t, 4 * (1 - t));
        const lip = Math.sqrt(Math.min(1, Math.max(0, edge) * 7));
        const high = p.high(u, t) * lip;
        heights.push(high);
        ride.path.sample(
          at + p.from + (p.to - p.from) * t,
          f,
          p.middle(t) + u * p.half(t),
        );
        return f.at.map((v, k) => v + f.up[k]! * (high - SUNK)) as Point;
      }),
    );
  }
  const { up } = ride.path.sample(at, f);
  const first = s.size,
    wide = COLUMNS + 1;
  points.forEach((row, i) => {
    const before = points[i - 1] ?? row,
      after = points[i + 1] ?? row;
    row.forEach((point, j) => {
      const along = after[j]!.map((v, k) => v - before[j]![k]!),
        across = (row[j + 1] ?? point).map(
          (v, k) => v - (row[j - 1] ?? point)[k]!,
        );
      const [a, b, c] = along as Point,
        [x, y, z] = across as Point;
      const normal: Point = [b * z - c * y, c * x - a * z, a * y - b * x];
      const flat = Math.hypot(...normal) < 1e-9;
      const k = Math.min(1, heights[i * wide + j]! / p.deep);
      const [thin, thick] = p.paints;
      s.vertex(
        point,
        flat ? ([...up] as Point) : normal,
        thin.map((v, n) => v + (thick[n]! - v) * k) as Point,
        p.finish,
      );
      const here = first + i * wide + j;
      if (i && j) s.join(here - wide - 1, here - wide, here, here - 1);
    });
  });
}

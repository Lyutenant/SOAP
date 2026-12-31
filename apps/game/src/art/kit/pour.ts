import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { frame, STREAM_LENGTH, type Ride } from "@soap/physics";
import type { Obstacle } from "../../arcade/race";
import { Sculpt, TAU, type Paint, type Point } from "../sculpt";
import { turned } from "./things";

// A tap that pours water on the road. The tap itself is the room's, but every
// spout ends in the same place, so that the water lands where bars ride in it.

/** Half the width of the water. */
const WET = 2.6;
/** Where its middle stands on the rail, and how high the rail is there. */
export const STAND = 11.52;
export const FOOT = 0.88;
/** How far the spout turns down the road instead of straight across it. */
export const AIM = 0.74;
const [ACROSS, AHEAD] = [Math.cos(AIM), Math.sin(AIM)];

/** The end of every spout's curve: how far out from the tap's middle, and how
 * high, in units from the road. It aims the water. */
const END = [
  [2.6, 2.95],
  [4.4, 2.08],
] as const;
type Curve = readonly (readonly [number, number])[];
/** How wide the water leaves the spout. */
const MOUTH = 0.37;
/** How far the water flies, and how much of the drop is gravity's. */
const FLIGHT = 3;
const [OUT, HIGH] = END[1];
const SLOPE = (END[0][1] - HIGH) / (OUT - END[0][0]);
const PULL = (HIGH - SLOPE * FLIGHT) / FLIGHT ** 2;

/** How far down the road from the tap its water lands. */
const LEAD = (OUT + FLIGHT) * AHEAD;
/** How far from the middle of the road that is. */
const LANDING = STAND - (OUT + FLIGHT) * ACROSS;
/** How far the water spreads back up the road from there. */
const BEHIND = 1.5;

function curve([from, bend]: Curve, t: number) {
  const k = 1 - t;
  return [0, 1].map(
    (i) =>
      k ** 3 * from![i]! +
      3 * k * k * t * bend![i]! +
      3 * k * t * t * END[0][i]! +
      t ** 3 * END[1][i]!,
  ) as [number, number];
}

/** The spout of a tap that stands on the rail to the right (1) or left (-1) of
 * the road, and the pipe that feeds it. `from` is where its curve starts, and
 * where that first bends to. */
export function spout(
  s: Sculpt,
  side: 1 | -1,
  from: Curve,
  paint: Paint,
  finish: number,
) {
  const place = (out: number, y: number): Point => [
    side * (STAND - out * ACROSS),
    y,
    out * AHEAD,
  ];
  const STEPS = 22;
  const path = Array.from({ length: STEPS + 1 }, (_, i) =>
    place(...curve(from, i / STEPS)),
  );
  const wide = path.map((_, i) => 0.6 - 0.16 * (i / STEPS));
  const [x, y, z] = path.at(-1)!;
  s.tube(path, wide, paint, finish, 20);
  // A rolled lip, and the inside of the spout.
  const last = path.at(-2)!;
  const on = (k: number): Point => [
    x + (x - last[0]) * k,
    y + (y - last[1]) * k,
    z + (z - last[2]) * k,
  ];
  s.tube(
    [on(-0.9), on(-0.8), on(-0.4), on(0), on(0.1), on(0), on(-1.5)],
    [0.44, 0.5, 0.52, 0.49, 0.43, 0.36, 0.34],
    paint,
    finish,
    20,
  );
  // It's fed by a pipe from the side of the road, and clipped to the rail.
  s.tube(
    [
      [side * 11.5, -0.45, 0],
      [side * 11.8, -0.45, 0],
      [side * 11.94, -0.4, 0],
      [side * 12, -0.26, 0],
      [side * 12, 0.9, 0],
    ],
    0.3,
    paint,
    finish,
    12,
  );
  s.group([side * 11.6, -0.45, 0], [0, 0, Math.PI / 2], () =>
    s.cylinder([0, 0, 0], 0.62, 0.14, paint, 0.06, finish, 20),
  );
  s.box([side * 11.28, 0.62, 0], [0.86, 0.56, 1.5], paint, 0.1, finish, 2);
}

/** The water of a tap whose stream runs down the road from `at`, for `length`
 * and `half` to each side of `offset`. The tap stands on that side. In the
 * paint, red is how far it falls, green how frothy it is and blue how much of
 * it there is. */
function water(
  s: Sculpt,
  ride: Ride,
  at: number,
  offset: number,
  half: number,
  length: number,
) {
  const side = Math.sign(offset);
  const start = side * LANDING;
  const f = frame(),
    stand = ride.path.sample(at - LEAD, frame());
  /** A corner `x` to the right, `y` up and `z` down the road from where the
   * water lands. The tap doesn't bend with the road, so its water starts out
   * `stiff` too. */
  const corner = (
    [x, y, z]: Point,
    [a, b, c]: Point,
    paint: Point,
    u: number,
    v: number,
    stiff = 0,
  ) => {
    ride.path.sample(at + z, f, x);
    s.vertex(
      f.at.map((k, i) => {
        const straight =
          stand.at[i]! +
          stand.right[i]! * x +
          stand.up[i]! * y +
          stand.forward[i]! * (z + LEAD);
        const bent = k + f.up[i]! * y;
        return bent + (straight - bent) * stiff;
      }) as Point,
      f.up.map((k, i) => f.right[i]! * a + k * b + f.forward[i]! * c) as Point,
      paint,
      0,
      u,
      v,
    );
  };
  const grid = (
    columns: number,
    rows: number,
    draw: (u: number, v: number) => void,
  ) => {
    const first = s.size;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        draw(i / columns, j / rows);
        const k = first + j * (columns + 1) + i;
        if (i && j) s.join(k - columns - 2, k - columns - 1, k, k - 1);
      }
  };
  // It lands near the lane's outer edge and spreads over the lane. The shader
  // cuts its edges, a little inside these.
  grid(8, 46, (u, v) => {
    const run = v ** 1.5 * (length + BEHIND);
    const t = Math.min(1, run / 7.5);
    const open = Math.sqrt(t * (2 - t)),
      over = t * t * (3 - 2 * t);
    const across = u * 2 - 1;
    corner(
      [
        start + (offset - start) * over + across * half * 1.12 * open,
        0.07,
        run - BEHIND,
      ],
      [0, 1, 0],
      [0, Math.max(0, 1 - run / 8), Math.min(1 - v ** 4, run / 1.6)],
      across,
      run - BEHIND,
    );
  });
  // It falls from inside the spout to just below the road.
  grid(16, 15, (u, v) => {
    const a = u * TAU;
    const flown = FLIGHT * (v * 1.2 - 0.08),
      gone = flown / FLIGHT;
    const steep = Math.atan(SLOPE + 2 * PULL * flown),
      out = OUT + flown;
    // It twists and swells a little, as a poured stream does.
    const wide =
      MOUTH *
      (1 +
        0.1 * gone * Math.sin(2 * a + gone * 8) +
        0.45 * Math.max(0, gone) ** 5);
    // Round the stream, in the direction it flies and up.
    const ahead = Math.sin(a) * Math.sin(steep),
      up = Math.sin(a) * Math.cos(steep),
      beside = Math.cos(a);
    const normal: Point = [
      side * (beside * AHEAD - ahead * ACROSS),
      up,
      ahead * AHEAD + beside * ACROSS,
    ];
    corner(
      [
        side * (STAND - out * ACROSS) + normal[0] * wide,
        HIGH - SLOPE * flown - PULL * flown * flown + up * wide,
        out * AHEAD - LEAD + normal[2] * wide,
      ],
      normal,
      [1, Math.min(1, Math.max(0, gone)), 1],
      u,
      flown,
      Math.max(0, 1 - gone) ** 3,
    );
  });
  // The splash.
  grid(20, 4, (u, v) => {
    const a = u * TAU,
      r = 0.3 + v * 1.9;
    const x = Math.cos(a),
      z = Math.sin(a);
    // Higher on some sides than on others, and thrown the way the jet flies.
    const high = 0.8 + 0.25 * Math.sin(3 * a + 1);
    corner(
      [
        start + x * r - side * v * 0.8,
        0.15 + Math.sin(Math.PI * v ** 0.7) * high,
        z * r + 0.2 + v * 1.2,
      ],
      [x * 0.6, 1, z * 0.6],
      [0.5, 1, 1 - v],
      u,
      v,
    );
  });
}

/** Pours water on a pad from its side of the road, and returns the water.
 * `draw` adds the tap, in the road's directions: X to the right, Y up and Z
 * down the road. */
export function pour(
  road: Sculpt,
  ride: Ride,
  { at, home }: Obstacle,
  draw: (side: 1 | -1) => void,
) {
  const here = ride.path.sample(at - LEAD, frame());
  const { x, y, z } = turned(
    new Vector3(...here.right),
    new Vector3(...here.up),
  ).toEulerAngles();
  road.group(here.at, [x, y, z], () => draw(home > 0 ? 1 : -1));
  const stream = new Sculpt();
  water(stream, ride, at, home, WET, STREAM_LENGTH);
  return stream;
}

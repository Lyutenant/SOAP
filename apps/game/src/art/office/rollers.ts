import { STREAM_LENGTH, type Ride } from "@soap/physics";
import type { Obstacle } from "../../arcade/race";
import { Lay } from "../kit/lay";
import { GLOW, METAL, SPINNING } from "../kit/surface";
import type { Paint, Point, Sculpt } from "../sculpt";

// The paper feed of a printer, let into the road. It carries a bar on for as
// long as it lies on it.

const RUBBER = 0x3c3f43,
  STEEL = 0xaeb3b6,
  CASE = 0x1d1f21,
  LAMP: Point = [0.1, 0.85, 0.3];
const HALF = 2.3;
/** A roller, its middle, and the distance to the next one. */
const RADIUS = 0.44,
  SUNK = -0.21,
  PITCH = 1.2;
/** Each has three sleeves of rubber. */
const SLEEVE = 1.22,
  GAP = 0.18;
/** Half of the part that shows. */
const OPEN = 1.08;
const ARC = 8;
/** The frame along both sides. */
const RAIL = 0.42,
  HIGH = 0.17;
/** Distance between the lamps on it. */
const LAMPS = 2.4;

export function rollers(s: Sculpt, ride: Ride, { at, home }: Obstacle) {
  const lay = new Lay(ride, at);
  const panel = (
    x: readonly [number, number],
    y: readonly [number, number],
    [from, to]: readonly [number, number],
    normal: Point,
    paint: Paint,
    finish: number,
  ) => {
    const rows = Math.ceil((to - from) / 1.2);
    for (let i = 0; i < rows; i++) {
      const [a, b] = [i, i + 1].map((k) => from + ((to - from) * k) / rows) as [
        number,
        number,
      ];
      s.quad(
        lay.at(home + x[0], y[0], a),
        lay.at(home + x[1], y[1], a),
        lay.at(home + x[1], y[1], b),
        lay.at(home + x[0], y[0], b),
        lay.way(normal, a),
        paint,
        finish,
      );
    }
  };
  const [from, to] = [-1, STREAM_LENGTH];
  panel([-HALF, HALF], [0.03, 0.03], [from, to], [0, 1, 0], CASE, 0.5);
  for (const side of [-1, 1]) {
    const inner = side * HALF,
      outer = side * (HALF + RAIL);
    panel(
      [inner, outer],
      [HIGH, HIGH],
      [from, to],
      [0, 1, 0],
      STEEL,
      METAL + 0.3,
    );
    panel([inner, inner], [0.03, HIGH], [from, to], [-side, 0, 0], CASE, 0.5);
    panel(
      [outer, outer + side * 0.16],
      [HIGH, 0],
      [from, to],
      [side * 0.7, 0.7, 0],
      STEEL,
      METAL + 0.3,
    );
    // Arrows of light point the way.
    const x = home + side * (HALF + RAIL / 2);
    for (let z = from + 0.8; z < to - 1; z += LAMPS)
      for (const ahead of [0, 0.55])
        for (const half of [-1, 1])
          s.quad(
            lay.at(x, HIGH + 0.015, z + ahead + 0.42),
            lay.at(x + half * 0.17, HIGH + 0.015, z + ahead),
            lay.at(x + half * 0.17, HIGH + 0.015, z + ahead + 0.24),
            lay.at(x, HIGH + 0.015, z + ahead + 0.66),
            lay.way([0, 1, 0], z),
            LAMP,
            GLOW + 0.2,
          );
  }
  // A plate at either end leads on and off.
  for (const [low, high] of [
    [from - 0.7, from],
    [to + 0.7, to],
  ] as const) {
    const x = HALF + RAIL;
    s.quad(
      lay.at(home - x, 0, low),
      lay.at(home + x, 0, low),
      lay.at(home + x, HIGH, high),
      lay.at(home - x, HIGH, high),
      lay.way([0, 1, 0], high),
      STEEL,
      METAL + 0.3,
    );
  }
  for (let z = from + 0.8; z < to - 0.4; z += PITCH)
    for (const sleeve of [-1, 0, 1]) {
      const x = home + sleeve * (SLEEVE + GAP);
      const first = s.size;
      for (let i = 0; i <= ARC; i++) {
        const a = OPEN * ((2 * i) / ARC - 1);
        const normal = lay.way([0, Math.cos(a), Math.sin(a)], z);
        for (const [j, side] of [-1, 1].entries())
          s.vertex(
            lay.at(
              x + (side * SLEEVE) / 2,
              SUNK + RADIUS * Math.cos(a),
              z + RADIUS * Math.sin(a),
            ),
            normal,
            RUBBER,
            SPINNING + 0.5,
            j * SLEEVE,
            a * RADIUS,
          );
        const k = first + 2 * i;
        if (i) s.join(k - 2, k - 1, k + 1, k);
      }
    }
}

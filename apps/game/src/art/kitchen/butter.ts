import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { frame, STREAM_LENGTH, type Ride } from "@soap/physics";
import type { Obstacle } from "../../arcade/race";
import { CM } from "../kit/plan";
import { METAL, SOAP } from "../kit/surface";
import { turned } from "../kit/things";
import { rgb, type Point, type Sculpt } from "../sculpt";
import { puddle } from "../kit/puddle";

const COPPER = 0xc07a52,
  TINNED = 0xc9cbca,
  BRASS = 0xb8925a;
const POLISHED = METAL + 0.14;
/** Melted butter lets light in, as soap does. */
const FINISH = SOAP + 0.1;
const THIN = rgb(0xf7d667),
  THICK = rgb(0xeeb72c);

/** The pan stands on the rail, this far from the middle of the road, and is
 * tipped towards it. Lengths are in units. */
const STAND = 12.6;
const HIGH = 2.6;
const TIPPED = 0.62;
/** Size of the pan, in centimetres. */
const RADIUS = 5.2,
  DEEP = 6;
/** How far up the road from its pad the pan is. */
const LEAD = 2.2;
/** Half the width of the butter on the road. */
const HALF = 2.35;

/** A small copper pan on the rail, tipped so that melted butter runs out of it
 * and down the lane of a pad. */
export function butter(road: Sculpt, ride: Ride, { at, home }: Obstacle) {
  const side = home > 0 ? 1 : -1;
  const here = ride.path.sample(at - LEAD, frame());
  const { x, y, z } = turned(
    new Vector3(...here.right),
    new Vector3(...here.up),
  ).toEulerAngles();
  road.group(here.at, [x, y, z], () => pan(road, side));

  // It pours out over the lip and lands between the rail and the lane.
  const f = frame();
  const lip = STAND - Math.cos(TIPPED) * RADIUS * CM - 0.75,
    lands = lip - 1.5;
  const top = HIGH + 0.55;
  const path: Point[] = [],
    wide: number[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    ride.path.sample(at - LEAD + 0.9 * t, f, side * (lip + (lands - lip) * t));
    const high = top - 0.35 * t - (top - 0.35) * t * t;
    path.push(f.at.map((v, k) => v + f.up[k]! * high) as Point);
    wide.push(0.36 - 0.08 * Math.sin(Math.PI * t) + 0.35 * t ** 6);
  }
  road.tube(path, wide, THICK, FINISH, 14);

  const wander = at * 1.7;
  const ease = (t: number) => {
    const k = Math.min(1, t * 6);
    return k * k * (3 - 2 * k);
  };
  puddle(road, ride, at, {
    from: -LEAD - 0.7,
    to: STREAM_LENGTH,
    middle: (t) =>
      side * lands +
      (home - side * lands) * ease(t) +
      0.22 * Math.sin(t * 21 + wander) * ease(t),
    half: (t) => {
      const start = Math.sqrt(Math.min(1, t * 9)),
        end = Math.sqrt(Math.min(1, (1 - t) * 9));
      const wave = 0.13 * Math.sin(t * 34 + wander) + 0.1 * Math.sin(t * 57);
      return HALF * start * end * (0.92 + wave * ease(t));
    },
    // Waves run down it, and it's thickest along its sides.
    high: (u, t) =>
      0.13 +
      0.05 * Math.abs(u) ** 3 +
      0.025 * Math.sin(t * 90 - u * u * 5) +
      0.015 * Math.sin(t * 47 + u * 4),
    paints: [THIN, THICK],
    deep: 0.2,
    finish: FINISH,
  });
}

/** The pan, in the road's directions: X to the right, Y up and Z down it. */
function pan(s: Sculpt, side: 1 | -1) {
  s.group(
    [side * STAND, HIGH, 0],
    [0, 0, side * TIPPED],
    () => {
      const wall = 0.25;
      // Copper outside, tinned inside.
      s.lathe(
        [0, -DEEP / 2, 0],
        [
          [0, 0],
          [0, RADIUS - 0.9],
          [0.25, RADIUS - 0.3],
          [0.9, RADIUS],
          [DEEP - 0.3, RADIUS],
          [DEEP, RADIUS + 0.35],
          [DEEP + 0.12, RADIUS + 0.2],
        ],
        COPPER,
        POLISHED,
        36,
      );
      s.lathe(
        [0, -DEEP / 2, 0],
        [
          [DEEP + 0.12, RADIUS + 0.2],
          [DEEP, RADIUS - wall],
          [0.5, RADIUS - wall],
          [0.4, 0],
        ],
        TINNED,
        METAL + 0.3,
        36,
      );
      // The lip that it pours from.
      s.tube(
        [
          [side * -RADIUS * 0.72, DEEP / 2 - 1.1, 0],
          [side * -RADIUS * 0.98, DEEP / 2 - 0.55, 0],
          [side * -(RADIUS + 1.5), DEEP / 2 + 0.25, 0],
        ],
        [0.7, 1, 1.05],
        COPPER,
        POLISHED,
        16,
      );
      // The butter in it, level although the pan isn't.
      s.group(
        [side * -0.6, DEEP / 2 - 2.4, 0],
        [0, 0, -side * TIPPED * 0.8],
        () =>
          s.lathe(
            [0, 0, 0],
            [
              [0, RADIUS * 1.02],
              [0.1, RADIUS * 0.9],
              [0.1, 0],
            ],
            THICK,
            FINISH,
            28,
          ),
      );
      // A long brass handle points up the road and away from it.
      s.group(
        [side * RADIUS * 0.7, DEEP / 2 - 1.2, -RADIUS * 0.7],
        [0, side * -0.78, 0],
        () => {
          for (const x of [-0.5, 0.5])
            s.ball([x, 0, -0.1], 0.32, BRASS, POLISHED, 8);
          s.tube(
            Array.from({ length: 9 }, (_, i): Point => {
              const t = i / 8;
              return [0, 0.1 + 1.5 * t - 0.4 * t * t, -0.1 - 13 * t];
            }),
            [0.72, 0.6, 0.5, 0.46, 0.46, 0.48, 0.52, 0.56, 0.4],
            BRASS,
            POLISHED,
            12,
          );
          s.group([0, 1.2, -13.6], [0, 0, 0], () =>
            s.ring([0, 0, 0], 0.7, 0.2, BRASS, POLISHED, 18),
          );
        },
      );
    },
    CM,
  );
  // A clamp holds it on the rail.
  s.box([side * 11.28, 0.62, 0], [0.86, 0.56, 1.5], 0xb8bdc1, 0.1, POLISHED, 2);
  s.tube(
    [
      [side * 11.4, 0.9, 0],
      [side * 11.9, 1.15, 0],
      [side * 12.3, 1.35, 0],
      [side * 12.5, 1.6, 0],
    ],
    0.2,
    0xb8bdc1,
    POLISHED,
    10,
  );
}

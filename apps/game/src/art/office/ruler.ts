import { RAMP_HEIGHT, type Ride } from "@soap/physics";
import { RAMP_LENGTH, RAMP_LIP, type Obstacle } from "../../arcade/race";
import { Lay } from "../kit/lay";
import { METAL, WOOD } from "../kit/surface";
import { seedRandom, type Paint, type Point, type Sculpt } from "../sculpt";

// Rulers side by side, with their far ends up on stacks of sticky notes. They're
// 30 cm long, which is just as long as a ramp.

const BEECH = [0xd2a872, WOOD + 0.3] as const,
  STEEL = [0xb4b9bc, METAL + 0.28] as const,
  BLUE = [0x2f74ad, 0.14] as const;
const RULERS = [BEECH, STEEL, BEECH, BLUE, BEECH] as const;
const INK = 0x1c1a18,
  WHITE = 0xf2f1ec;
const NOTES = [0xf3d74f, 0xf08fae, 0x7ec8e3, 0xa6d86b, 0xf6a94c];
const THICK = 0.13;
const GAP = 0.05;
const CM = RAMP_LENGTH / 30;
/** Size of a sticky note, and how far past the lip the stacks reach. */
const NOTE = 3.1,
  PAST = 0.7;
const STEPS = 14;

/** The strokes of a digit in a box of 1 by 2: a list of lines from x, y to
 * x, y. */
const STROKES = [
  [0, 0, 1, 0],
  [0, 0, 0, 1],
  [1, 0, 1, 1],
  [0, 1, 1, 1],
  [0, 1, 0, 2],
  [1, 1, 1, 2],
  [0, 2, 1, 2],
] as const;
/** Which of them each digit has. */
const DIGITS = [
  [0, 1, 2, 4, 5, 6],
  [2, 5],
  [0, 1, 3, 5, 6],
  [0, 2, 3, 5, 6],
  [2, 3, 4, 5],
  [0, 2, 3, 4, 6],
  [0, 1, 2, 3, 4, 6],
  [2, 5, 6],
  [0, 1, 2, 3, 4, 5, 6],
  [0, 2, 3, 4, 5, 6],
] as const;

export function ruler(s: Sculpt, ride: Ride, ramp: Obstacle) {
  const { at, home, halfWidth } = ramp;
  const lay = new Lay(ride, at - RAMP_LIP - RAMP_LENGTH);
  const slope = RAMP_HEIGHT / RAMP_LENGTH;
  const flat = Math.hypot(1, slope);
  const upward: Point = [0, 1 / flat, -slope / flat];
  /** A point `y` above the top of the rulers. */
  const on = (x: number, y: number, z: number) =>
    lay.at(home + x, z * slope + y, z);
  const wide = (2 * halfWidth) / RULERS.length;

  RULERS.forEach(([paint, finish], i) => {
    const left = -halfWidth + i * wide + GAP / 2,
      right = left + wide - GAP;
    const strip = (
      a: readonly [number, number],
      b: readonly [number, number],
      normal: Point,
    ) => {
      const first = s.size;
      for (let k = 0; k <= STEPS; k++) {
        const z = (k / STEPS) * RAMP_LENGTH;
        const n = lay.way(normal, z);
        s.vertex(on(...a, z), n, paint, finish);
        s.vertex(on(...b, z), n, paint, finish);
        const j = first + 2 * k;
        if (k) s.join(j - 2, j - 1, j + 1, j);
      }
    };
    strip([left, 0], [right, 0], upward);
    strip([left, -THICK], [right, -THICK], [0, -1, 0]);
    strip([left, 0], [left, -THICK], [-1, 0, 0]);
    strip([right, 0], [right, -THICK], [1, 0, 0]);
    for (const [z, ahead] of [
      [0, -1],
      [RAMP_LENGTH, 1],
    ] as const)
      s.quad(
        on(left, 0, z),
        on(right, 0, z),
        on(right, -THICK, z),
        on(left, -THICK, z),
        lay.way([0, 0, ahead], z),
        paint,
        finish,
      );
    const ink = paint === BLUE[0] ? WHITE : INK;
    const mark = (x: number, z: number, w: number, h: number) =>
      s.quad(
        on(x, 0.012, z),
        on(x + w, 0.012, z),
        on(x + w, 0.012, z + h),
        on(x, 0.012, z + h),
        lay.way(upward, z),
        ink,
        0.5,
      );
    // Half a centimetre at a time, with a number at every whole one.
    for (let half = 1; half < 60; half++) {
      const z = (half / 2) * CM;
      mark(left, z - 0.018, half % 2 ? 0.28 : 0.46, 0.036);
      if (half % 2) continue;
      [...String(half / 2)].forEach((digit, k) => {
        for (const n of DIGITS[Number(digit)]!) {
          const [x0, y0, x1, y1] = STROKES[n]!;
          mark(
            left + 0.55 + k * 0.17 + x0 * 0.1,
            z - 0.1 + y0 * 0.1,
            (x1 - x0) * 0.1 + 0.025,
            (y1 - y0) * 0.1 + 0.025,
          );
        }
      });
    }
  });
  stacks(s, lay, ramp, slope);
}

/** They hold the rulers up on their near edges. */
function stacks(
  s: Sculpt,
  lay: Lay,
  { at, home, halfWidth }: Obstacle,
  slope: number,
) {
  const rand = seedRandom(Math.round(at) + 5);
  const near = RAMP_LENGTH + PAST - NOTE;
  const high = near * slope - THICK - 0.02;
  const COUNT = 3,
    PADS = 4;
  for (let i = 0; i < COUNT; i++)
    for (let pad = 0; pad < PADS; pad++) {
      const x = home + (i - 1) * (halfWidth - NOTE / 2 + 0.25),
        z = near + NOTE / 2;
      const turn = (rand() - 0.5) * 0.07;
      const [low, top] = [pad, pad + 1].map((k) => (high * k) / PADS + 0.01);
      const paint = NOTES[(i * 2 + pad * 3) % NOTES.length]!;
      const corner = (a: number, b: number, y: number) =>
        lay.at(
          x + (a * Math.cos(turn) - b * Math.sin(turn)) * (NOTE / 2),
          y,
          z + (a * Math.sin(turn) + b * Math.cos(turn)) * (NOTE / 2),
        );
      const side = (
        a: readonly [number, number],
        b: readonly [number, number],
        normal: Point,
        shade: Paint,
      ) =>
        s.quad(
          corner(...a, low!),
          corner(...b, low!),
          corner(...b, top! - 0.03),
          corner(...a, top! - 0.03),
          lay.way(normal, z),
          shade,
          0.9,
        );
      side([-1, -1], [1, -1], [0, 0, -1], paint);
      side([1, -1], [1, 1], [1, 0, 0], paint);
      side([1, 1], [-1, 1], [0, 0, 1], paint);
      side([-1, 1], [-1, -1], [-1, 0, 0], paint);
      s.quad(
        corner(-1, -1, top! - 0.03),
        corner(1, -1, top! - 0.03),
        corner(1, 1, top! - 0.03),
        corner(-1, 1, top! - 0.03),
        lay.way([0, 1, 0], z),
        paint,
        0.9,
      );
    }
}

import { BALL } from "../../arcade/race";
import type { Row } from "../kit/plan";
import { METAL, WOOD } from "../kit/surface";
import type { Point, Sculpt } from "../sculpt";

// A Newton's cradle astride the road. The ball at one end swings out, falls back
// and sends the one at the other end away.

const CHROME = 0xd3d7d9,
  WALNUT = 0x4a2f1f,
  THREAD = 0xe8eaea;
const POLISHED = METAL + 0.06;
/** Its two rails are this high above the road, and this far before and behind
 * the balls. Its legs stand outside the rails of the road. */
const HIGH = 15,
  APART = 2.7,
  LEGS = 13;
const BEND = 2.6;
const TUBE = 0.34;
/** Nothing hangs lower than this above the road. */
const LOW = 0.12;

function frame(s: Sculpt) {
  for (const z of [-APART, APART]) {
    const path: Point[] = [[-LEGS, -1.4, z]];
    for (const side of [-1, 1])
      for (let i = 0; i <= 8; i++) {
        const a = (Math.PI / 2) * (side < 0 ? i / 8 : 1 - i / 8);
        path.push([
          side * (LEGS - BEND + BEND * Math.cos(a)),
          HIGH - BEND + BEND * Math.sin(a),
          z,
        ]);
      }
    path.push([LEGS, -1.4, z]);
    s.tube(path, TUBE, CHROME, POLISHED, 14);
  }
  for (const side of [-1, 1]) {
    // Heavy wooden feet, held on the edge of the road.
    s.box([side * LEGS, -1, 0], [2.3, 1.3, 7.6], WALNUT, 0.16, WOOD + 0.3, 2);
    s.box([side * 11.75, -0.7, 0], [1.4, 0.4, 3], CHROME, 0.08, METAL + 0.2, 1);
  }
}

function ball(s: Sculpt) {
  const middle = LOW + BALL / 2 - HIGH;
  s.ball([0, middle, 0], BALL / 2, CHROME, METAL + 0.04, 28);
  s.cylinder(
    [0, middle + BALL / 2 + 0.03, 0],
    0.13,
    0.16,
    CHROME,
    0.03,
    POLISHED,
    12,
  );
  for (const z of [-APART, APART]) {
    s.tube(
      [
        [0, middle + BALL / 2 + 0.06, 0],
        [0, -TUBE, z],
      ],
      0.045,
      THREAD,
      0.4,
      5,
    );
    // Its loop round the rail.
    s.group([0, 0, z], [0, 0, Math.PI / 2], () =>
      s.ring([0, 0, 0], TUBE + 0.03, 0.07, CHROME, POLISHED, 16),
    );
  }
}

export const cradle: Row = { frame, ball, length: HIGH - LOW };

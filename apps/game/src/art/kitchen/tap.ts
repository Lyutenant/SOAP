import { CM } from "../kit/plan";
import { AIM, FOOT, spout, STAND } from "../kit/pour";
import { METAL } from "../kit/surface";
import type { Sculpt } from "../sculpt";

const STEEL = 0xc3c6c7;
const BRUSHED = METAL + 0.2;

/** Where the spout leaves the tap. It rises high enough to fill a pan. */
const SPOUT = [
  [0, 3.1],
  [0.7, 6.6],
] as const;

/** A kitchen mixer with one lever, on the rail to the right (1) or left (-1) of
 * the road, in the road's directions: X to the right, Y up and Z down it. */
export function tap(s: Sculpt, side: 1 | -1) {
  s.group(
    [side * STAND, FOOT, 0],
    [0, side * AIM, 0],
    () => {
      s.lathe(
        [0, 0, 0],
        [
          [0, 0],
          [0, 2.9],
          [0, 2.9],
          [0.5, 2.9],
          [0.7, 2.7],
          [0.7, 2.25],
          [0.7, 2.25],
          [5.6, 2.25],
          [5.6, 2.25],
          [5.75, 2.1],
          [5.9, 2.25],
          [7, 2.2],
          [7.6, 1.7],
          [7.75, 0],
        ],
        STEEL,
        BRUSHED,
        32,
      );
      // The lever, on the side away from the road.
      s.group([side * 2.1, 4.1, 0], [0, 0, side * -1.05], () => {
        s.lathe(
          [0, 0, 0],
          [
            [-0.4, 1.35],
            [0.9, 1.35],
            [1.15, 1.15],
            [1.2, 0],
          ],
          STEEL,
          BRUSHED,
          20,
        );
        s.tube(
          [
            [0, 0.9, 0],
            [side * 0.2, 3, 0],
            [side * 0.1, 6.4, 0],
          ],
          [0.55, 0.5, 0.62],
          STEEL,
          BRUSHED,
          12,
        );
      });
    },
    CM,
  );
  spout(s, side, SPOUT, STEEL, BRUSHED);
}

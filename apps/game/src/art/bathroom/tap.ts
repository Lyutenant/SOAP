import { TAU, type Sculpt } from "../sculpt";
import { CM } from "../kit/plan";
import { AIM, FOOT, spout, STAND } from "../kit/pour";
import { METAL } from "../kit/surface";

const CHROME = 0xd6d8d9;
const POLISHED = METAL + 0.06;
const CHINA = 0xf6f4ee;
const COLD = 0x2f5f93;

/** Where the spout leaves the tap. */
const SPOUT = [
  [0, 2.75],
  [1.1, 4.45],
] as const;

/** A pillar tap on the rail to the right (1) or left (-1) of the road, in the
 * road's directions: X to the right, Y up and Z down the road. */
export function tap(s: Sculpt, side: 1 | -1) {
  s.group(
    [side * STAND, FOOT, 0],
    [0, side * AIM, 0],
    () => {
      s.lathe(
        [0, 0, 0],
        [
          [0, 0],
          [0, 2.5],
          [0, 2.5],
          [0.35, 2.55],
          [0.6, 2.35],
          [0.6, 2.35],
          [0.75, 2],
          [1.3, 1.5],
          [2.2, 1.25],
          [2.9, 1.3],
          [3.5, 1.7],
          [4.4, 1.95],
          [5.3, 1.75],
          [5.8, 1.4],
          [5.8, 1.4],
          [5.95, 1.65],
          [6.25, 1.75],
          [6.55, 1.65],
          [6.7, 1.4],
          [6.7, 1.4],
          [7.4, 1.3],
          [8, 0.95],
          [8.4, 0.7],
          [9, 0.65],
          [9, 0.65],
          [9, 1],
          [9.3, 1.15],
          [10.3, 1.15],
          [10.6, 1],
          [10.6, 1],
        ],
        CHROME,
        POLISHED,
        28,
      );
      // The china button says which water it is.
      s.lathe(
        [0, 0, 0],
        [
          [10.55, 0.98],
          [10.8, 0.92],
          [10.95, 0.72],
        ],
        COLD,
        0.12,
        24,
      );
      s.lathe(
        [0, 0, 0],
        [
          [10.94, 0.74],
          [11.08, 0.5],
          [11.12, 0],
        ],
        CHINA,
        0.12,
        24,
      );
      for (let i = 0; i < 4; i++)
        s.group([0, 9.8, 0], [0, 0.35 + (i * TAU) / 4, Math.PI / 2], () =>
          s.lathe(
            [0, 0, 0],
            [
              [-0.9, 0.62],
              [-1.5, 0.42],
              [-2.1, 0.46],
              [-2.7, 0.68],
              [-3.1, 0.72],
              [-3.45, 0.5],
              [-3.55, 0],
            ],
            CHROME,
            POLISHED,
            16,
          ),
        );
    },
    CM,
  );
  spout(s, side, SPOUT, CHROME, POLISHED);
}

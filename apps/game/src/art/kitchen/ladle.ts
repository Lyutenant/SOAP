import { METAL } from "../kit/surface";
import type { Point, Sculpt } from "../sculpt";

// The ladle that swings across the road from its hook, in units.

const STEEL = 0xb9bdbf;
const POLISHED = METAL + 0.09;
const BRUSHED = METAL + 0.24;
/** The bowl. Its handle rises from the rim furthest from the player. */
const BOWL = 1.5,
  DEEP = 1.15;
/** From the underside of its bowl to its hook, if there's room. */
const LONG = 13;
/** From the underside of the road above to the pivot. */
export const DROP = 0.75;

/** Hangs from the pivot at the origin, with its underside at `-length`. It
 * swings about Z. */
export function ladle(s: Sculpt, length: number) {
  const long = Math.min(LONG, length - 1.2),
    top = long - length;
  // A steel rod with a hook at its end holds it down here.
  s.group([0, -0.28, 0], [Math.PI / 2, 0, 0], () =>
    s.ring([0, 0, 0], 0.28, 0.08, STEEL, POLISHED, 18),
  );
  s.tube(
    [
      [0, -0.5, 0],
      [0, top + 0.62, 0],
    ],
    0.09,
    STEEL,
    POLISHED,
    8,
  );
  s.tube(
    Array.from({ length: 13 }, (_, i): Point => {
      const a = (i / 12) * Math.PI * 1.35;
      return [Math.sin(a) * 0.34, top + 0.28 + Math.cos(a) * 0.34, 0];
    }),
    0.09,
    STEEL,
    POLISHED,
    8,
  );
  s.group([0, -length, 0], [0, 0, 0], () => {
    // Outside, over the rim and inside.
    const wall = 0.07,
      steps = 12;
    const cup = (radius: number, deep: number, from: number) =>
      Array.from({ length: steps + 1 }, (_, i): [number, number] => {
        const a = (i / steps) * (Math.PI / 2);
        return [from + deep * (1 - Math.cos(a)), radius * Math.sin(a)];
      });
    s.lathe(
      [0, 0, 0],
      [...cup(BOWL, DEEP, 0), [DEEP + 0.06, BOWL + 0.03]],
      STEEL,
      POLISHED,
      32,
    );
    s.lathe(
      [0, 0, 0],
      [
        [DEEP + 0.06, BOWL + 0.03],
        ...cup(BOWL - wall, DEEP - wall, wall).reverse(),
      ],
      STEEL,
      BRUSHED,
      32,
    );
    // The handle, flat and a little curved, ends in a loop.
    const handle = [
      [DEEP * 0.45, BOWL - 0.15, 0.26],
      [DEEP, BOWL + 0.03, 0.3],
      [DEEP + 0.7, BOWL - 0.05, 0.24],
      [long * 0.4, BOWL * 0.55, 0.2],
      [long * 0.7, BOWL * 0.2, 0.22],
      [long - 1.6, 0.02, 0.3],
      [long - 0.75, 0, 0.34],
    ] as const;
    s.tube(
      handle.map(([y, z]): Point => [0, y, z]),
      handle.map(([, , wide]) => wide),
      STEEL,
      POLISHED,
      12,
    );
    s.group([0, long - 0.36, 0], [Math.PI / 2, 0, 0], () =>
      s.ring([0, 0, 0], 0.4, 0.12, STEEL, POLISHED, 20),
    );
  });
}

/** What it hangs from. The underside of the road above is at y 0. */
export function hook(s: Sculpt) {
  s.lathe(
    [0, 0, 0],
    [
      [-0.16, 0],
      [-0.16, 0.6],
      [-0.08, 0.72],
      [0.08, 0.72],
    ],
    STEEL,
    BRUSHED,
    22,
  );
  s.tube(
    Array.from({ length: 13 }, (_, i): Point => {
      const a = (i / 12) * Math.PI * 1.4 - Math.PI * 0.1;
      return [
        0,
        -0.42 - Math.sin(a) * (DROP - 0.42 - 0.08),
        Math.cos(a) * 0.28,
      ];
    }),
    0.1,
    STEEL,
    POLISHED,
    8,
  );
  s.tube(
    [
      [0, -0.1, 0.27],
      [0, -0.35, 0.27],
    ],
    0.1,
    STEEL,
    POLISHED,
    8,
  );
}

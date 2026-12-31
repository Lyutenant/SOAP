import { CM } from "./kit/plan";
import { cast } from "./kit/shapes";
import { CLOTH, METAL } from "./kit/surface";
import type { Paint, Point, Sculpt } from "./sculpt";

/** The podium: folded cloths on the washstand, with a soap dish on each pile.
 * It's in front of the bottles, between the basins. */
const [X, Y, Z]: Point = [-116.2, 31.29, 48.8];
/** How far apart the piles are, and how many cloths are in each. */
const APART = 3.75;
const CLOTHS = [4, 2, 1];
/** Height of a folded cloth, in centimeters. */
const FOLD = 1.3;
const COLORS = [0xeee8dc, 0x8d9c84, 0x3a4a63, 0xeee8dc];

/** The top of each pile. The first is in the middle, the second to its left. */
export const STEPS = CLOTHS.map((cloths, i): Point => [
  X + (i ? 0.7 : 0),
  Y + cloths * FOLD * CM,
  Z + [0, -APART, APART][i]!,
]) as [Point, Point, Point];

export function steps(s: Sculpt) {
  for (const [i, [x, , z]] of STEPS.entries())
    s.group(
      [x, Y, z],
      [0, Math.PI / 2, 0],
      () => {
        for (let j = 0; j < CLOTHS[i]!; j++) {
          const turn = 0.05 * Math.sin(j * 5 + i * 3);
          s.group([0, (j + 0.5) * FOLD, 0], [0, turn, 0], () => {
            const paint = COLORS[(j + i * 2) % COLORS.length]!;
            // Folded in half, with the fold in front.
            for (const y of [-0.25, 0.25])
              s.box(
                [0, y * FOLD, -0.2],
                [8.4, FOLD / 2, 7.2],
                paint,
                0.3,
                CLOTH,
                3,
              );
            s.box([0, 0, 3.2], [8.4, FOLD, 1], paint, 0.5, CLOTH, 4);
          });
        }
      },
      CM,
    );
}

/** Brass, steel and copper for gold, silver and bronze, and plain porcelain. */
export const METALS: [Paint, number][] = [
  [0xe0b252, METAL + 0.16],
  [0x9fa6ac, METAL + 0.12],
  [0xc27a52, METAL + 0.18],
  [0xf4f3ef, 0.1],
];

/** An oval soap dish that opens a little wider than a bar. */
export function dish(s: Sculpt, [paint, finish]: [Paint, number]) {
  s.group(
    [0, 0, 0],
    [0, Math.PI / 2, 0],
    () =>
      cast(
        s,
        [
          [0, 2.7, 2],
          [0.2, 3.1, 2.4],
          [0.9, 4, 3.1],
          [1.02, 4.02, 3.12],
          [0.98, 3.85, 2.95],
          [0.5, 3.3, 2.5],
          [0.4, 2.4, 1.8],
          [0.4, 0.1, 0.1],
        ],
        paint,
        finish,
        2.6,
        56,
      ),
    CM,
  );
}

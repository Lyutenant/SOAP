import type { Hands } from "../kit/plan";
import { BLADES, METAL } from "../kit/surface";
import { TAU, type Paint, type Point } from "../sculpt";

// A fan whose blades turn. Lengths are in centimeters.

const CHROME = 0xd0d4d6;
const WIRE = METAL + 0.16;
const COUNT = 5;

/** The head of a fan, with the middle of its blades at the origin. It blows
 * towards +Z. */
export function fan(
  { s, glass }: Hands,
  radius: number,
  paint: Paint,
  blades: Paint,
) {
  const deep = radius * 0.3;
  // The motor behind, and the cap in front.
  s.group([0, 0, 0], [Math.PI / 2, 0, 0], () => {
    s.lathe(
      [0, 0, 0],
      [
        [-deep - 13, 0],
        [-deep - 13, 4.5],
        [-deep - 11, 6.6],
        [-deep - 2, 7.2],
        [-deep, 7.2],
        [-deep, 2],
        [2, 2],
      ],
      paint,
      0.3,
      28,
    );
    s.lathe(
      [0, 0, 0],
      [
        [-1.5, 3.4],
        [1.4, 3.4],
        [2.6, 2.4],
        [3, 0],
      ],
      paint,
      0.25,
      24,
    );
    s.lathe(
      [0, 0, 0],
      [
        [deep, 4.4],
        [deep + 0.9, 4],
        [deep + 1.2, 0],
      ],
      CHROME,
      WIRE,
      28,
    );
  });
  // The cage: rings, and wires from the middle out to the rim and back.
  const bulge = (r: number) =>
    deep * Math.sqrt(Math.max(0, 1 - (r / radius) ** 4));
  for (const face of [-1, 1])
    for (let i = 1; i <= 7; i++) {
      const r = (radius * i) / 7;
      s.group([0, 0, face * bulge(r)], [Math.PI / 2, 0, 0], () =>
        s.ring([0, 0, 0], r, i === 7 ? 0.55 : 0.16, CHROME, WIRE, 44),
      );
    }
  const WIRES = 28;
  for (let i = 0; i < WIRES; i++) {
    const angle = (i / WIRES) * TAU;
    for (const face of [-1, 1])
      s.tube(
        Array.from({ length: 8 }, (_, k): Point => {
          const r = 4 + ((radius - 4) * k) / 7;
          return [
            Math.cos(angle) * r,
            Math.sin(angle) * r,
            face * (bulge(r) + 0.1),
          ];
        }),
        0.13,
        CHROME,
        WIRE,
        5,
      );
  }
  // A cone, so shallow that it looks flat, is enough for blades that blur.
  const ROUND = 40;
  const first = glass.size;
  for (let i = 0; i <= ROUND; i++) {
    const angle = (i / ROUND) * TAU;
    for (const [out, r] of [
      [0, 3.2],
      [1, radius * 0.92],
    ] as const) {
      glass.vertex(
        [Math.cos(angle) * r, Math.sin(angle) * r, 0.6 - 1.4 * out],
        [Math.cos(angle) * 0.1, Math.sin(angle) * 0.1, 1],
        blades,
        BLADES,
        (i / ROUND) * COUNT,
        out,
      );
    }
    const k = first + 2 * i;
    if (i) glass.join(k - 2, k - 1, k + 1, k);
  }
}

/** Its pole, from the motor down to a heavy round foot. The head's middle is at
 * the origin, and the ground `high` below that. */
export function pole({ s }: Hands, radius: number, high: number, paint: Paint) {
  const back = -radius * 0.3 - 7;
  s.tube(
    [
      [0, -4, back],
      [0, -10, back],
    ],
    2.6,
    paint,
    0.3,
    18,
  );
  s.tube(
    [
      [0, -9, back],
      [0, -high * 0.55, back],
    ],
    1.1,
    CHROME,
    METAL + 0.1,
    14,
  );
  s.tube(
    [
      [0, -high * 0.5, back],
      [0, -high + 2, back],
    ],
    1.6,
    paint,
    0.3,
    16,
  );
  s.lathe(
    [0, -high, back],
    [
      [0, 0],
      [0, radius * 0.8],
      [1.2, radius * 0.8],
      [2.4, radius * 0.72],
      [3.4, 5],
      [6, 2.4],
      [6, 0],
    ],
    paint,
    0.3,
    40,
  );
}

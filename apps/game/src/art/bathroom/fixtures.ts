import {
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import { bottle, towel, pile, basket, trailing } from "../kit/household";
import { zero, box, sheet, cast, pool, bend } from "../kit/shapes";
import {
  CLOTH,
  GLOW,
  METAL,
  MIRROR,
  STONE,
  TILE,
  WATER,
  WOOD,
} from "../kit/surface";

// Everything a bathroom needs, in centimetres. Each thing stands on the floor
// at 0, 0. If it belongs against a wall, the wall is at Z 0 and it faces +Z.

const PORCELAIN = 0xf3f1ec;
const GLAZE = 0.1;
const CHROME = 0xcfd2d4;
const POLISHED = METAL + 0.07;
const BRUSHED = METAL + 0.3;
const BLACK = 0x1b1b1c;
const OAK = 0xc69d6d;
const WALNUT = 0x7d5637;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const LINEN = 0xeee8dc;
const SAGE = 0x8d9c84;
const CLAY = 0xb9755a;
const NAVY = 0x3a4a63;
const MARBLE = 0xf0eeea;

/** A rolled towel lying along Z. */
export function rolled(
  s: Sculpt,
  [x, y, z]: Point,
  r: number,
  length: number,
  paint: Paint,
) {
  s.group([x, y + r, z], [Math.PI / 2, 0, 0], () => {
    const half = length / 2;
    s.lathe(
      zero,
      [
        [-half, 0],
        [-half, r * 0.93],
        [-half + 1, r],
        [half - 1, r],
        [half, r * 0.93],
        [half, 0],
      ],
      paint,
      CLOTH,
      26,
    );
    // The edge of the cloth, wound up.
    for (const h of [-half, half])
      s.tube(
        Array.from({ length: 48 }, (_, i): Point => {
          const a = i * 0.42,
            d = (r * 0.9 * i) / 47;
          return [Math.cos(a) * d, h, Math.sin(a) * d];
        }),
        0.3,
        tint(paint, 0.72),
        CLOTH,
        5,
      );
  });
}

/** A bath on its own, 170 cm along X. */
export function bath({ s }: Hands) {
  cast(
    s,
    [
      [0, 60, 23],
      [1.5, 63, 25.5],
      [14, 67.5, 28.5],
      [34, 75.5, 33],
      [50, 82.5, 37],
      [57, 85, 38.6],
      [58.6, 84.6, 38.2],
      [58.4, 82.6, 36.2],
      [54, 80, 34],
      [36, 72.5, 29.5],
      [20, 63, 23],
      [14, 50, 16],
      [12.5, 26, 8],
      [12.4, 0.2, 0.2],
    ],
    PORCELAIN,
    GLAZE,
    2.35,
    72,
  );
  pool(s, 41, 75.2, 30.9, 2.35, 0x9fc4c4, WATER);
  // A tall tap that stands on the floor.
  const x = 24,
    z = -50;
  s.cylinder([x, 0.6, z], 6, 1.2, CHROME, 0.4, POLISHED, 32);
  s.tube(
    bend(
      [
        [x, 0, z],
        [x, 50, z],
        [x, 92, z],
        [x, 104, z + 5],
        [x, 106, z + 15],
        [x, 101, z + 24],
        [x, 95, z + 26],
      ],
      8,
    ),
    1.7,
    CHROME,
    POLISHED,
    18,
  );
  s.group([x, 78, z], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, 2.7, 15, CHROME, 0.6, POLISHED, 24),
  );
  for (const side of [-1, 1])
    s.group([x + side * 10, 78, z], [0, 0, Math.PI / 2], () => {
      s.cylinder(zero, 2.2, 3.6, CHROME, 0.6, POLISHED, 24);
      s.cylinder([1.6, 0, 0], 0.45, 7, CHROME, 0.2, POLISHED, 12);
    });
  s.tube(
    bend(
      [
        [x + 8, 77, z + 3],
        [x + 10, 60, z + 7],
        [x + 12, 34, z + 6],
        [x + 9, 26, z + 4],
        [x + 5, 44, z + 6],
        [x + 3, 74, z + 5],
      ],
      10,
    ),
    0.7,
    CHROME,
    BRUSHED,
    10,
  );
  s.tube(
    [
      [x + 3, 74, z + 5],
      [x + 3, 92, z + 7],
    ],
    [1.1, 1.4],
    CHROME,
    POLISHED,
    14,
  );
  s.group([x + 3, 94, z + 8], [1.1, 0, 0], () =>
    s.cylinder(zero, 3.6, 2.4, CHROME, 0.8, POLISHED, 24),
  );
  // A tray across it, with something to read.
  box(s, [-30, 60, 0], [22, 2, 84], WALNUT, 0.5, WOOD + 0.3);
  s.group([-30, 61.9, 8], [0, 0.25, 0], () => {
    box(s, [0, 0, 0], [14, 1.8, 20], 0xf2ecdf, 0.1, 0.8);
    box(s, [0, 1, 0], [14.6, 0.25, 20.6], NAVY, 0.1, 0.5);
    box(s, [-7.3, 0, 0], [0.3, 2.2, 20.6], NAVY, 0.1, 0.5);
  });
  s.lathe(
    [-30, 61, -16],
    [
      [0, 0],
      [0, 4],
      [9, 4],
      [9, 3.5],
      [7.4, 3.4],
      [7.3, 0],
    ],
    0xe9e2d4,
    0.2,
    28,
  );
  s.cylinder([-30, 69.4, -16], 0.12, 2.4, 0x2a211a, 0, 0.9, 6);
  s.ball([-30, 71.2, -16], 0.55, 0xffb45a, GLOW + 0.5, 10);
  duck(s, [18, 40.2, 8], 0.9);
}

/** The usual rubber duck, about 9 cm long. */
export function duck(s: Sculpt, at: Point, turn: number) {
  s.group(at, [0, turn, 0], () => {
    const yellow = 0xf0b71c;
    cast(
      s,
      [
        [0, 0.5, 0.4],
        [0.3, 3.2, 2.6],
        [2, 4.5, 3.5],
        [3.8, 4.1, 3.1],
        [5, 2.6, 2.1],
        [5.5, 0.1, 0.1],
      ],
      yellow,
      0.28,
      2.1,
      28,
    );
    s.group([-4, 4.2, 0], [0, 0, -0.7], () =>
      s.egg(zero, [2, 0.8, 1.2], yellow, 0.28, 16),
    );
    s.ball([2.2, 7, 0], 2.35, yellow, 0.28, 24);
    s.egg([4.7, 6.7, 0], [1.2, 0.4, 1], 0xd9641e, 0.3, 14);
    for (const side of [-1, 1])
      s.ball([3.8, 7.8, side * 1.25], 0.33, BLACK, 0.1, 10);
  });
}

export function toilet({ s }: Hands) {
  cast(
    s,
    [
      [0, 11.5, 21, 36],
      [1, 12.4, 22, 36],
      [10, 12, 21.5, 36.5],
      [22, 13.6, 22, 38.5],
      [32, 17.2, 24.5, 42],
      [38.5, 18.7, 26, 43.5],
      [40.4, 18.6, 25.8, 43.5],
      [40.6, 14, 20, 43.5],
      [34, 12, 18, 43],
      [22, 6, 8, 40],
      [20, 0.2, 0.2, 40],
    ],
    PORCELAIN,
    GLAZE,
    2.25,
    56,
  );
  box(s, [0, 30, 14], [25, 20, 26], PORCELAIN, 5, GLAZE, 4);
  // The seat and the lid, with a gap between them.
  for (const [y, h] of [
    [41.2, 1.9],
    [43.6, 2.2],
  ] as const)
    cast(
      s,
      [
        [y, 17.4, 24.6, 43.5],
        [y + 0.3, 18.8, 26, 43.5],
        [y + h - 0.6, 19, 26.2, 43.5],
        [y + h - 0.1, 18, 25.4, 43.5],
        [y + h, 9, 12, 43.5],
        [y + h, 0.01, 0.01, 43.5],
      ],
      0xf7f6f3,
      0.16,
      2.3,
      56,
    );
  for (const side of [-1, 1])
    s.group([side * 7.5, 44, 19.4], [0, 0, Math.PI / 2], () =>
      s.cylinder(zero, 1.2, 4, CHROME, 0.3, POLISHED, 16),
    );
  box(s, [0, 59, 9.6], [39, 36, 17], PORCELAIN, 3.2, GLAZE, 5);
  box(s, [0, 78.2, 9.8], [40.6, 3.4, 18.6], PORCELAIN, 1.3, GLAZE, 4);
  s.cylinder([0, 80.1, 9.8], 2.9, 0.7, CHROME, 0.2, POLISHED, 28);
  box(s, [0, 80.5, 9.8], [0.25, 0.1, 5.4], 0x55585a, 0, 0.4);
  // The tap on the wall that its water comes from.
  s.group([-21, 12, 2], [Math.PI / 2, 0, 0], () => {
    s.cylinder([0, -1.6, 0], 2.6, 0.6, CHROME, 0.2, POLISHED, 24);
    s.cylinder(zero, 1.3, 4, CHROME, 0.3, POLISHED, 18);
  });
  s.tube(
    bend([
      [-21, 12, 3],
      [-21.6, 12.6, 6],
      [-19, 22, 9],
      [-17, 41, 9],
    ]),
    0.6,
    CHROME,
    BRUSHED,
    10,
  );
}

/** Paper on a holder on the wall, at `y`. */
export function paper(s: Sculpt, y: number) {
  s.group([0, y, 0], zero, () => {
    s.group([7.5, 0, 1], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 2.4, 1.6, CHROME, 0.4, POLISHED, 24),
    );
    s.tube(
      bend(
        [
          [7.5, 0, 1],
          [7.5, 0, 8],
          [6.5, 0, 9],
          [-7, 0, 9],
        ],
        5,
      ),
      0.8,
      CHROME,
      POLISHED,
      12,
    );
    s.group([0, 0, 9], [0, 0, Math.PI / 2], () =>
      s.lathe(
        zero,
        [
          [-5, 2],
          [-5, 5.6],
          [-4.9, 5.7],
          [4.9, 5.7],
          [5, 5.6],
          [5, 2],
        ],
        0xfbfaf6,
        0.95,
        32,
      ),
    );
    sheet(s, 4, 6, (u, v) => [5 - u * 10, (v - 1) * 13, 14.7], 0xfbfaf6, 0.95);
  });
}

export function brush(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 5],
      [14, 5.2],
      [14.4, 4.9],
      [13.6, 4.4],
      [2, 4.2],
    ],
    0xe9e6df,
    0.35,
    28,
  );
  s.cylinder([0, 25, 0], 0.8, 26, CHROME, 0.3, BRUSHED, 14);
  s.cylinder([0, 14.6, 0], 4.6, 0.8, CHROME, 0.3, BRUSHED, 24);
}

export function spareRolls(s: Sculpt) {
  for (const [x, y, z] of [
    [0, 5, 0],
    [0, 15.1, 0],
    [12, 5, 1],
  ] as Point[])
    s.lathe(
      [x, y, z],
      [
        [-5, 2],
        [-5, 5.6],
        [-4.9, 5.7],
        [4.9, 5.7],
        [5, 5.6],
        [5, 2],
      ],
      0xfbfaf6,
      0.95,
      32,
    );
}

/** A double washstand, 190 cm wide, with its mirror and lights. */
export function washstand({ s, glass }: Hands) {
  box(s, [0, 54, 24], [186, 52, 46], OAK, 0.6, GRAIN_X);
  for (const side of [-1, 1])
    for (const [y, h] of [
      [67, 24],
      [41.6, 25],
    ] as const)
      for (const half of [-0.5, 0.5]) {
        const x = side * 46.5 + half * 46.4;
        box(s, [x, y, 47.4], [45.6, h, 1.8], OAK, 0.3, GRAIN_X);
        s.group([x, y + h / 2 - 4, 49.6], [0, 0, Math.PI / 2], () =>
          s.cylinder(zero, 0.55, 15, BLACK, 0.2, METAL + 0.45, 10),
        );
        for (const a of [-6, 6])
          box(
            s,
            [x + a, y + h / 2 - 4, 48.8],
            [0.7, 0.7, 1.6],
            BLACK,
            0,
            METAL + 0.45,
          );
      }
  box(s, [0, 82, 25], [190, 4, 50], MARBLE, 0.5, STONE + 0.12);
  box(s, [0, 88, 1], [190, 8, 2], MARBLE, 0.3, STONE + 0.12);
  for (const side of [-1, 1]) {
    s.group([side * 45, 84, 27], zero, () => {
      cast(
        s,
        [
          [0, 13, 9],
          [0.8, 15, 10.5],
          [5, 20.5, 15],
          [10, 23.6, 17.8],
          [12.6, 24.4, 18.5],
          [13, 24, 18.2],
          [12.4, 23, 17.2],
          [8, 20.5, 15],
          [3.2, 14, 9.5],
          [2, 5, 4],
          [2, 0.2, 0.2],
        ],
        PORCELAIN,
        GLAZE,
        2.5,
        56,
      );
      s.cylinder([0, 2.4, 0], 2.6, 0.8, CHROME, 0.3, POLISHED, 24);
      s.cylinder([0, 0.4, -21.5], 2.9, 0.9, CHROME, 0.3, POLISHED, 24);
      s.tube(
        bend(
          [
            [0, 0, -21.5],
            [0, 20, -21.5],
            [0, 27, -20],
            [0, 30, -14],
            [0, 29, -7],
            [0, 26.5, -5],
          ],
          6,
        ),
        1.5,
        CHROME,
        POLISHED,
        16,
      );
      s.tube(
        [
          [0, 24, -21.5],
          [0, 31, -25],
        ],
        0.5,
        CHROME,
        POLISHED,
        10,
      );
    });
  }
  box(s, [0, 146, 1.2], [182, 82, 2.4], BLACK, 0.4, METAL + 0.5);
  s.quad(
    [-89.6, 106.4, 2.6],
    [89.6, 106.4, 2.6],
    [89.6, 185.6, 2.6],
    [-89.6, 185.6, 2.6],
    [0, 0, 1],
    0xffffff,
    MIRROR,
  );
  for (const x of [-102, 102]) {
    s.group([x, 146, 0.8], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 5, 1.6, 0xb08d57, 0.4, METAL + 0.25, 28),
    );
    s.tube(
      bend([
        [x, 146, 1],
        [x, 146, 8],
        [x, 149, 11],
        [x, 153, 11],
      ]),
      0.8,
      0xb08d57,
      METAL + 0.25,
      12,
    );
    s.ball([x, 162, 11], 9, 0xffdfb0, GLOW + 0.2, 28);
  }
  // What people leave next to the taps.
  bottle(s, [-8, 84, 14], 3.6, 17, 0x6b4a2c, BLACK, true);
  bottle(s, [0, 84, 13], 3.2, 14, 0xd8d2c2, BLACK, true);
  box(s, [-2, 84.4, 16], [30, 1, 17], WALNUT, 0.4, GRAIN_X);
  bottle(s, [8, 84.9, 14], 2.4, 10, SAGE, 0xb08d57);
  s.lathe(
    [10, 84, 32],
    [
      [0, 0],
      [0, 3.6],
      [9.6, 3.9],
      [9.6, 3.4],
      [1, 3.1],
      [1, 0],
    ],
    0xd9d4c8,
    0.45,
    28,
  );
  for (const [turn, lean, paint] of [
    [0.4, 0.2, 0x3e7fa8],
    [2.4, 0.26, 0xc4574a],
    [4.4, 0.22, 0x5b9a6a],
  ] as const) {
    const dx = Math.cos(turn) * lean,
      dz = Math.sin(turn) * lean;
    s.tube(
      [
        [10 - dx * 6, 85.5, 32 - dz * 6],
        [10 + dx * 10, 99, 32 + dz * 10],
        [10 + dx * 14, 104, 32 + dz * 14],
      ],
      [0.45, 0.4, 0.3],
      paint,
      0.3,
      8,
    );
    s.group([10 + dx * 13.4, 103, 32 + dz * 13.4], [0, turn, 0], () =>
      box(s, [0.7, 0, 0], [0.9, 2.8, 1], 0xffffff, 0.2, 0.9),
    );
  }
  s.group([22, 84.9, 40], [0, 0.5, 0], () => {
    s.egg([0, 1, 0], [7, 1.2, 1.9], 0xf4f6f8, 0.3, 18);
    box(s, [0.5, 1.7, 0], [7, 0.9, 2.2], 0xc7433b, 0.4, 0.35);
    s.group([8, 1, 0], [0, 0, Math.PI / 2], () =>
      s.cylinder(zero, 1.2, 2, 0xc7433b, 0.2, 0.35, 16),
    );
  });
  pile(s, [84, 84, 24], [LINEN, SAGE], 18, 26);
  for (const [x, r, h] of [
    [-84, 4, 9],
    [-76, 3.2, 6],
  ] as const) {
    glass.lathe(
      [x, 84.2, 14],
      [
        [0, 0],
        [0, r],
        [h, r],
        [h + 0.4, r * 0.8],
      ],
      0xf2f6f5,
      0.06,
      28,
    );
    s.lathe(
      [x, 84.2, 14],
      [
        [0.5, 0],
        [0.5, r * 0.9],
        [h * 0.6, r * 0.86],
        [h * 0.7, r * 0.5],
        [h * 0.72, 0],
      ],
      0xfaf8f3,
      0.95,
      20,
    );
    s.lathe(
      [x, 84.2, 14],
      [
        [h + 0.3, 0],
        [h + 0.3, r * 1.06],
        [h + 1.6, r * 1.06],
        [h + 1.8, 0],
      ],
      0xb08d57,
      METAL + 0.25,
      28,
    );
  }
  towelRing(s, 96);
}

function towelRing(s: Sculpt, x: number) {
  s.group([x + 14, 98, 0], zero, () => {
    s.group([0, 6, 1.5], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 2, 3, CHROME, 0.4, POLISHED, 20),
    );
    s.group([0, -3, 4], [Math.PI / 2, 0, 0], () =>
      s.ring(zero, 9, 0.6, CHROME, POLISHED, 36),
    );
  });
  towel(s, x + 14, 87, 4, 17, 34, 30, SAGE, 4);
}

/** A corner shower, 100 by 100 cm, with walls at X 0 and Z 0. */
export function shower({ s, glass }: Hands) {
  box(s, [50, 2.2, 50], [100, 4.4, 100], 0xefeeea, 1, 0.35);
  box(s, [50, 4.5, 50], [92, 0.2, 92], 0xe6e5e0, 0, 0.55);
  s.cylinder([50, 4.8, 24], 5.6, 0.5, CHROME, 0.2, BRUSHED, 28);
  // Dark green tiles up to the top of the glass.
  const green = 0x2c5a4c;
  s.quad(
    [0.4, 4, 0.5],
    [104, 4, 0.5],
    [104, 212, 0.5],
    [0.4, 212, 0.5],
    [0, 0, 1],
    green,
    TILE + 0.1,
    13,
    26,
  );
  s.quad(
    [0.5, 4, 0.4],
    [0.5, 4, 104],
    [0.5, 212, 104],
    [0.5, 212, 0.4],
    [1, 0, 0],
    green,
    TILE + 0.1,
    13,
    26,
  );
  // One fixed pane, and a door that stands a little open.
  const pane = (at: Point, turn: number, width: number) =>
    glass.group(at, [0, turn, 0], () =>
      box(glass, [width / 2, 101, 0], [width, 192, 0.8], 0xb9d6cd, 0, 0.05),
    );
  pane([4, 0, 99], 0, 94);
  pane([99, 0, 97], Math.PI / 2 + 0.0, 40);
  pane([99, 0, 55], Math.PI / 2 - 0.42, 53);
  box(s, [51, 198, 99], [98, 2.4, 2], CHROME, 0.3, POLISHED);
  box(s, [99, 198, 50], [2, 2.4, 98], CHROME, 0.3, POLISHED);
  box(s, [99, 101, 99], [2, 193, 2], CHROME, 0.3, POLISHED);
  box(s, [2, 101, 99], [2, 193, 2], CHROME, 0.3, POLISHED);
  box(s, [99, 101, 2], [2, 193, 2], CHROME, 0.3, POLISHED);
  box(s, [99, 101, 56], [1.6, 193, 1.6], CHROME, 0.3, POLISHED);
  // The shower itself, on the wall at Z 0.
  s.tube(
    [
      [50, 104, 6],
      [50, 208, 6],
    ],
    1.1,
    CHROME,
    POLISHED,
    16,
  );
  s.tube(
    bend(
      [
        [50, 206, 6],
        [50, 212, 9],
        [50, 213, 22],
        [50, 212, 38],
        [50, 206, 40],
      ],
      6,
    ),
    1.1,
    CHROME,
    POLISHED,
    16,
  );
  s.lathe(
    [50, 202, 40],
    [
      [0, 0],
      [0, 13],
      [0.8, 13.4],
      [1.6, 13],
      [2.4, 4],
      [4.4, 1.8],
      [4.4, 0],
    ],
    CHROME,
    POLISHED,
    44,
  );
  s.group([50, 104, 6], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, 2.4, 27, CHROME, 0.5, POLISHED, 24),
  );
  for (const side of [-1, 1]) {
    s.group([50 + side * 17, 104, 6], [0, 0, Math.PI / 2], () =>
      s.cylinder(zero, 2.8, 6, CHROME, 0.6, BRUSHED, 24),
    );
    s.group([50 + side * 8, 104, 3], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 3.4, 5, CHROME, 0.4, POLISHED, 24),
    );
  }
  s.tube(
    bend(
      [
        [50, 101, 7],
        [56, 70, 12],
        [66, 62, 13],
        [72, 90, 12],
        [64, 142, 10],
        [56, 156, 9],
      ],
      9,
    ),
    0.75,
    CHROME,
    BRUSHED,
    10,
  );
  s.group([54, 158, 10], [0.9, 0.3, 0], () => {
    s.cylinder([0, 0, -6], 1.2, 12, CHROME, 0.4, POLISHED, 14);
    s.cylinder(zero, 5, 2.6, CHROME, 0.8, POLISHED, 28);
  });
  // A corner shelf with what a family uses.
  for (const y of [96, 132]) {
    box(s, [12, y, 12], [23, 1.4, 23], 0x2a2a2b, 0.4, METAL + 0.5);
    bottle(
      s,
      [7, y + 0.7, 7],
      3.4,
      20,
      y > 100 ? 0x3d7f8c : 0xe7e2d6,
      0xffffff,
    );
    bottle(
      s,
      [15.5, y + 0.7, 6.4],
      3,
      17,
      y > 100 ? 0xd98b4a : 0x7a2f45,
      BLACK,
    );
    bottle(
      s,
      [7, y + 0.7, 16],
      2.8,
      14,
      y > 100 ? 0xf2ede0 : 0x44603f,
      0xffffff,
      y > 100,
    );
  }
  s.group([20, 134.5, 17], zero, () =>
    s.egg([0, 0.4, 0], [3.8, 1.5, 2.6], 0xe9d9b4, 0.4, 18),
  );
}

/** A washing machine, or a dryer next to it. */
export function washer({ s }: Hands, dryer = false) {
  const white = 0xeff0f0;
  box(s, [0, 43.5, 30], [59.6, 83, 57], white, 1.6, 0.3, 3);
  box(s, [0, 1.2, 30], [55, 2.4, 50], 0x3a3b3d, 0.4, 0.6);
  box(s, [0, 78, 58.4], [59, 12, 1.6], dryer ? 0xdadcdd : white, 0.6, 0.25);
  box(s, [12, 78, 59.3], [14, 6, 0.4], 0x0d1114, 0.2, 0.06);
  box(s, [12, 78, 59.6], [8, 2.4, 0.1], 0x9fe3ff, 0, GLOW + 0.12);
  s.group([-4, 78, 60], [Math.PI / 2, 0, 0], () => {
    s.cylinder(zero, 3.6, 3, CHROME, 0.6, BRUSHED, 36);
    box(s, [0, 1.6, -2], [0.4, 0.2, 2.4], BLACK, 0, 0.4);
  });
  if (!dryer) box(s, [-20, 78, 59.4], [16, 7, 0.5], 0xe4e6e7, 0.3, 0.3);
  for (let i = 0; i < 4; i++)
    s.group(
      [22 + (i % 2) * 3, 76 + Math.floor(i / 2) * 4, 59.4],
      [Math.PI / 2, 0, 0],
      () => s.cylinder(zero, 0.8, 0.6, 0xc9cccd, 0.2, 0.3, 12),
    );
  s.group([0, 42, 58.6], [Math.PI / 2, 0, 0], () => {
    s.lathe(
      zero,
      [
        [0, 23],
        [1.6, 22.6],
        [3, 20.6],
        [3.2, 18.6],
        [2, 17],
        [0.4, 16.6],
      ],
      dryer ? 0xd4d7d8 : CHROME,
      dryer ? 0.25 : BRUSHED,
      60,
    );
    s.lathe(
      zero,
      [
        [1.2, 16.8],
        [2.8, 14],
        [4.2, 9],
        [4.7, 4],
        [4.8, 0],
      ],
      0x14191c,
      0.04,
      48,
    );
  });
  s.group([-20.4, 42, 62], [0, 0, 0], () =>
    box(s, zero, [3, 11, 2], 0xb8bbbd, 0.9, BRUSHED),
  );
}

export function detergent(s: Sculpt) {
  cast(
    s,
    [
      [0, 9, 5.4],
      [0.8, 10, 6],
      [14, 10, 6],
      [20, 8.4, 5.4],
      [23, 4, 3.4],
      [24, 3.2, 3.2],
    ],
    0x2d6ca8,
    0.28,
    3,
    36,
  );
  s.cylinder([0, 26, 0], 3.4, 4.4, 0xf0f2f3, 0.5, 0.3, 24);
  box(s, [0, 10, 6.05], [13, 11, 0.2], 0xf4f1e6, 0, 0.45);
  box(s, [24, 11, 0], [18, 22, 8], 0xd9e6ea, 0.4, 0.6);
  box(s, [24, 12, 4.1], [14, 9, 0.2], 0x3b8f78, 0, 0.5);
}

/** A heated towel rail, 60 by 150 cm. */
export function towelRail(s: Sculpt) {
  for (const x of [-28, 28]) {
    s.tube(
      [
        [x, 22, 8],
        [x, 172, 8],
      ],
      1.7,
      CHROME,
      POLISHED,
      16,
    );
    for (const y of [22, 172]) s.ball([x, y, 8], 1.7, CHROME, POLISHED, 14);
    for (const y of [40, 154])
      s.group([x, y, 4], [Math.PI / 2, 0, 0], () =>
        s.cylinder(zero, 1.2, 8, CHROME, 0.2, POLISHED, 14),
      );
  }
  for (const [from, count] of [
    [30, 5],
    [66, 5],
    [102, 5],
    [138, 5],
  ] as const)
    for (let i = 0; i < count; i++)
      s.tube(
        [
          [-28, from + i * 5.6, 8.6],
          [28, from + i * 5.6, 8.6],
        ],
        1.1,
        CHROME,
        POLISHED,
        12,
      );
  towel(s, -2, 126, 9, 46, 56, 50, CLAY, 2);
  towel(s, 4, 89, 9.4, 40, 46, 30, LINEN, 7);
}

/** Hooks on the wall with a robe and two towels. */
export function hooks({ s }: Hands) {
  box(s, [0, 172, 1.4], [104, 9, 2.8], OAK, 0.6, GRAIN_X);
  for (const x of [-38, 0, 38]) {
    s.tube(
      bend(
        [
          [x, 172, 2],
          [x, 170, 7],
          [x, 173, 9.4],
          [x, 176, 9.4],
        ],
        5,
      ),
      0.8,
      BLACK,
      METAL + 0.45,
      12,
    );
    s.ball([x, 176.6, 9.4], 1.4, BLACK, METAL + 0.45, 14);
  }
  // Cloth that hangs from one point, in folds that open towards the bottom.
  const hang = (
    x: number,
    top: number,
    length: number,
    wide: number,
    deep: number,
    folds: number,
    paint: Paint,
  ) =>
    sheet(
      s,
      72,
      26,
      (u, v) => {
        const a = u * TAU,
          drop = 1 - v;
        const open = 0.16 + 0.84 * Math.min(1, drop * 2.2) ** 0.6;
        const fold =
          1 +
          0.17 * Math.sin(a * folds + x) * Math.min(1, drop * 3) +
          0.06 * Math.sin(a * 13 + drop * 3);
        return [
          x + Math.cos(a) * wide * open * fold,
          top - drop * length + Math.sin(a * 2 + x) * 1.5 * drop,
          1.4 + deep * (0.9 + Math.sin(a) * open * fold),
        ];
      },
      paint,
      CLOTH,
    );
  hang(-38, 172, 96, 13, 5, 6, NAVY);
  hang(38, 172, 84, 12, 5, 5, CLAY);
  // The robe has sleeves and a belt.
  const cream = 0xe7dfcf;
  hang(0, 173, 118, 21, 6.4, 7, cream);
  for (const side of [-1, 1])
    s.tube(
      bend(
        [
          [side * 9, 164, 9],
          [side * 19, 146, 10],
          [side * 23, 116, 9],
          [side * 22, 98, 9],
        ],
        6,
      ),
      [
        4, 5, 5.6, 6, 6.2, 6.4, 6.6, 6.7, 6.8, 6.9, 7, 7, 7, 7, 7, 7.1, 7.2,
        7.3, 7.4,
      ],
      cream,
      CLOTH,
      18,
    );
  s.tube(
    bend(
      [
        [-19, 112, 11],
        [-8, 109, 16],
        [6, 109, 16.4],
        [19, 112, 11],
      ],
      6,
    ),
    1.7,
    cream,
    CLOTH,
    10,
  );
  s.tube(
    bend(
      [
        [4, 109, 16.5],
        [6, 96, 16],
        [5, 78, 15],
      ],
      6,
    ),
    1.4,
    cream,
    CLOTH,
    10,
  );
}

/** An open oak shelf, 90 by 185 cm. */
export function shelves({ s, glass }: Hands) {
  for (const x of [-44, 44])
    for (const z of [3, 33])
      box(s, [x, 92.5, z], [3, 185, 3], OAK, 0.4, GRAIN_Y);
  const floors = [14, 54, 92, 128, 160];
  for (const y of floors) box(s, [0, y, 18], [91, 2.4, 34], OAK, 0.4, GRAIN_X);
  const on = (i: number) => floors[i]! + 1.2;
  for (const x of [-22, 22])
    s.group([x, on(0), 18], zero, () => {
      basket(s, 14, 27, 0xb78f5f, 1.35);
      pile(s, [0, 16, 0], [x < 0 ? LINEN : 0xd9cdb8], 28, 20);
    });
  pile(s, [-24, on(1), 18], [LINEN, CLAY, LINEN, SAGE], 36, 27);
  pile(s, [20, on(1), 18], [NAVY, 0xd9cdb8, NAVY], 38, 27);
  for (const [x, y] of [
    [-33, 0],
    [-19, 0],
    [-5, 0],
    [-26, 12],
    [-12, 12],
  ] as const)
    rolled(s, [x, on(2) + y, 18], 6.6, 28, y ? LINEN : 0xc9d0c2);
  bottle(s, [16, on(2), 16], 4, 22, 0x5b3c26, BLACK, true);
  bottle(s, [27, on(2), 13], 3.4, 18, 0xe9e4d6, 0xb08d57);
  bottle(s, [34, on(2), 20], 3, 14, 0x86a19a, 0xffffff);
  s.group([-27, on(3), 18], [0, 0.2, 0], spareRolls.bind(null, s));
  for (const [x, r, h, fill] of [
    [8, 5.4, 14, 0xf4efe4],
    [21, 4.6, 11, 0xcaa36a],
    [33, 5, 13, 0x9fb7a8],
  ] as const) {
    glass.lathe(
      [x, on(3), 18],
      [
        [0, 0],
        [0, r],
        [h, r],
        [h + 1, r * 0.8],
      ],
      0xf2f6f5,
      0.06,
      32,
    );
    s.lathe(
      [x, on(3), 18],
      [
        [0.4, 0],
        [0.4, r * 0.92],
        [h * 0.66, r * 0.92],
        [h * 0.7, 0],
      ],
      fill,
      0.9,
      28,
    );
    s.cylinder([x, on(3) + h + 1.6, 18], r * 0.86, 2, WALNUT, 0.4, GRAIN_X, 28);
  }
  s.group([-20, on(4), 18], zero, () => trailing(s, 9, 11, 0x9c9488));
  box(s, [18, on(4) + 8, 18], [30, 16, 20], 0xcfc6b4, 0.8, 0.85);
  box(s, [18, on(4) + 15, 18], [31.4, 4, 21.4], 0xc2b8a4, 0.8, 0.85);
}

export function scales({ s, glass }: Hands) {
  box(s, [0, 1.4, 0], [31, 1.4, 31], 0x23272a, 0.6, 0.25);
  box(glass, [0, 2.5, 0], [32, 0.8, 32], 0x1b2326, 0.3, 0.55);
  for (const x of [-8.5, 8.5])
    for (const z of [-3, 9])
      s.cylinder([x, 3, z], 3.6, 0.3, CHROME, 0.1, BRUSHED, 24);
  box(s, [0, 3, -10.6], [9, 0.2, 4.6], 0x0a0d0e, 0, 0.06);
  box(s, [0, 3.15, -10.6], [5.4, 0.05, 2.2], 0xbfeaff, 0, GLOW + 0.12);
}

/** A rack for wet clothes, 170 by 55 cm. */
export function dryingRack(s: Sculpt) {
  const steel = 0xe3e5e6,
    coated = 0.35;
  for (const x of [-52, 52]) {
    s.tube(
      [
        [x, 0, -26],
        [x, 94, 24],
      ],
      0.9,
      steel,
      coated,
      10,
    );
    s.tube(
      [
        [x, 0, 26],
        [x, 94, -24],
      ],
      0.9,
      steel,
      coated,
      10,
    );
  }
  for (const z of [-26, 26])
    s.tube(
      [
        [-52, 0.9, z],
        [52, 0.9, z],
      ],
      0.9,
      steel,
      coated,
      10,
    );
  for (const z of [-27, 27])
    s.tube(
      [
        [-86, 94, z],
        [86, 94, z],
      ],
      0.9,
      steel,
      coated,
      10,
    );
  for (let i = 0; i <= 12; i++)
    s.tube(
      [
        [-86 + i * 14.33, 94, -27],
        [-86 + i * 14.33, 94, 27],
      ],
      0.55,
      steel,
      coated,
      8,
    );
  const hung = (
    x: number,
    width: number,
    front: number,
    back: number,
    paint: Paint,
    seed: number,
  ) =>
    s.group([x, 0, 0], [0, Math.PI / 2, 0], () =>
      towel(s, 0, 94, 0, width, front, back, paint, seed),
    );
  hung(-71.7, 48, 44, 38, LINEN, 1);
  hung(-43, 44, 36, 42, NAVY, 5);
  hung(-14.3, 50, 48, 44, 0xd9cdb8, 8);
  hung(14.4, 34, 24, 26, CLAY, 3);
  hung(43, 46, 40, 34, SAGE, 6);
  hung(71.7, 30, 22, 24, 0xe8e4da, 9);
}

/** A low oak bench with towels on it, 110 cm wide. */
export function bench(s: Sculpt) {
  for (let i = 0; i < 4; i++)
    box(s, [0, 43, 5 + i * 9.2], [110, 3, 8.4], OAK, 0.5, GRAIN_X);
  for (const x of [-46, 46]) {
    for (const z of [4, 33])
      box(s, [x, 20.7, z], [4, 41.4, 4], OAK, 0.4, GRAIN_Y);
    box(s, [x, 38, 18.5], [3, 5, 27], OAK, 0.3, WOOD + 0.3);
  }
  pile(s, [-30, 44.6, 18], [LINEN, LINEN, CLAY], 40, 28);
}

export function fan(s: Sculpt) {
  box(s, [0, -1.2, 0], [30, 2.4, 30], 0xeeeeea, 0.8, 0.4);
  for (let i = -4; i <= 4; i++)
    box(s, [i * 2.7, -2.5, 0], [0.9, 0.4, 24], 0x35373a, 0, 0.6);
}

export function hamper(s: Sculpt, paint: Paint) {
  basket(s, 21, 52, paint);
  // Washing that didn't quite fit.
  const rand = seedRandom(9);
  for (const [x, z, r, color] of [
    [-5, 3, 12, LINEN],
    [8, -4, 10.5, NAVY],
    [3, 9, 9, CLAY],
  ] as const)
    s.group([x, 50 + rand() * 3, z], [rand(), rand() * 3, rand()], () =>
      sheet(
        s,
        36,
        18,
        (u, v) => {
          const a = u * TAU,
            b = (v - 0.5) * Math.PI;
          const k =
            r *
            (1 +
              0.13 * Math.sin(a * 5 + b * 4) +
              0.08 * Math.sin(a * 9 - b * 7));
          return [
            Math.cos(a) * Math.cos(b) * k,
            Math.sin(b) * k * 0.6,
            Math.sin(a) * Math.cos(b) * k,
          ];
        },
        color,
        CLOTH,
      ),
    );
}

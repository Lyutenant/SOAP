import {
  seedRandom,
  TAU,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "./plan";
import { zero, box, sheet, cast, bend } from "./shapes";
import { CLOTH, GLOW, LEAF, METAL, STONE, WICKER, WOOD } from "./surface";

// What most rooms of a home have, in centimetres. Each thing stands on the floor
// at 0, 0. If it belongs against a wall, the wall is at Z 0 and it faces +Z.

const CHROME = 0xcfd2d4;
const BRUSHED = METAL + 0.3;
const BLACK = 0x1b1b1c;
const OAK = 0xc69d6d;
const WALNUT = 0x7d5637;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const LINEN = 0xeee8dc;
const MARBLE = 0xf0eeea;

export function bottle(
  s: Sculpt,
  [x, y, z]: Point,
  r: number,
  h: number,
  paint: Paint,
  cap: Paint = 0xf5f5f2,
  pump = false,
) {
  s.lathe(
    [x, y, z],
    [
      [0, 0],
      [0, r * 0.92],
      [r * 0.12, r],
      [h * 0.76, r],
      [h * 0.84, r * 0.86],
      [h * 0.88, r * 0.42],
      [h * 0.9, r * 0.36],
    ],
    paint,
    0.24,
    28,
  );
  // A label.
  s.lathe(
    [x, y, z],
    [
      [h * 0.2, r * 1.012],
      [h * 0.62, r * 1.012],
    ],
    0xf4f1e8,
    0.5,
    28,
  );
  if (!pump) {
    s.cylinder(
      [x, y + h * 0.95, z],
      r * 0.45,
      h * 0.12,
      cap,
      r * 0.08,
      0.3,
      24,
    );
    return;
  }
  s.cylinder([x, y + h * 0.92, z], r * 0.4, h * 0.06, cap, 0.1, 0.3, 20);
  s.cylinder([x, y + h * 1.02, z], r * 0.12, h * 0.16, cap, 0, 0.3, 12);
  s.tube(
    bend([
      [x, y + h * 1.1, z - 0.4],
      [x, y + h * 1.12, z + r * 0.7],
      [x, y + h * 1.07, z + r * 1.5],
    ]),
    r * 0.16,
    cap,
    0.3,
    10,
  );
}

/** A towel over a rail that runs along X at `y` and `z`. */
export function towel(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  width: number,
  front: number,
  back: number,
  paint: Paint,
  seed = 1,
) {
  const total = front + back + 5;
  const path = (d: number): [number, number, number] => {
    if (d < front) return [y - front + d, z + 2.2, 1 - d / front];
    if (d > front + 5)
      return [y - (d - front - 5), z - 2.2, (d - front - 5) / back];
    const a = ((d - front) / 5) * Math.PI;
    return [y + Math.sin(a) * 1.8, z + Math.cos(a) * 2.2, 0];
  };
  sheet(
    s,
    26,
    46,
    (u, v) => {
      const [h, depth, loose] = path(v * total);
      const wave =
        Math.sin(u * 13 + seed) * 0.8 + Math.sin(u * 29 + seed * 3) * 0.35;
      return [
        x + (0.5 - u) * (width - loose * 1.6),
        h + Math.sin(u * 9 + seed) * 0.4 * loose,
        depth + Math.sign(depth - z) * loose * (wave + 1.1),
      ];
    },
    paint,
    CLOTH,
  );
  // The woven band near the bottom.
  sheet(
    s,
    26,
    1,
    (u, v) => {
      const [h, depth, loose] = path(front * 0.1 + v * 4);
      const wave =
        Math.sin(u * 13 + seed) * 0.8 + Math.sin(u * 29 + seed * 3) * 0.35;
      return [
        x + (0.5 - u) * (width - loose * 1.6),
        h,
        depth + loose * (wave + 1.1) + 0.25,
      ];
    },
    LINEN,
    0.8,
  );
}

/** Folded towels in a pile. */
export function pile(
  s: Sculpt,
  [x, y, z]: Point,
  paints: Paint[],
  width = 36,
  depth = 26,
) {
  const rand = seedRandom(Math.round(x * 7 + z * 3 + y) + 5);
  paints.forEach((paint, i) => {
    const turn = (rand() - 0.5) * 0.09;
    s.group([x + rand() - 0.5, y + 3.1 + i * 6, z], [0, turn, 0], () => {
      for (const h of [-1.5, 1.5])
        box(s, [0, h, 0], [width, 2.95, depth], paint, 1.4, CLOTH, 4);
      box(s, [0, 0, -1.6], [width - 1, 3.2, depth - 2], paint, 1.4, CLOTH, 3);
    });
  });
}

export function basket(
  s: Sculpt,
  r: number,
  h: number,
  paint: Paint,
  wide = 1,
) {
  const rows = Math.round(h / 1.7);
  cast(
    s,
    [
      [0, r * 0.84 * wide, r * 0.84],
      [h * 0.5, r * 0.97 * wide, r * 0.97],
      [h, r * wide, r],
    ],
    paint,
    WICKER,
    wide > 1 ? 3.4 : 2,
    64,
    [Math.round(r * 2.4 * wide), rows],
  );
  cast(
    s,
    [
      [h - 0.8, (r + 0.4) * wide, r + 0.4],
      [h + 0.6, (r + 0.5) * wide, r + 0.5],
      [h + 0.6, (r - 0.9) * wide, r - 0.9],
      [h * 0.5, (r - 1.3) * wide, r - 1.3],
    ],
    paint,
    WICKER,
    wide > 1 ? 3.4 : 2,
    64,
    [Math.round(r * 2.4 * wide), 5],
  );
}

/** A window, 170 by 120 cm, with its sill at 0 and the wall around it. */
export function windowFrame({ s, glass }: Hands) {
  const white = 0xf4f3ef;
  for (const x of [-83, 0, 83])
    box(s, [x, 60, -4], [x ? 6 : 7, 120, 7], white, 0.6, 0.35);
  for (const y of [3, 117]) box(s, [0, y, -4], [170, 6, 7], white, 0.6, 0.35);
  for (const x of [-42, 42]) {
    box(s, [x, 82, -4], [78, 3, 5], white, 0.4, 0.35);
    glass.quad(
      [x - 38, 6, -4],
      [x + 38, 6, -4],
      [x + 38, 114, -4],
      [x - 38, 114, -4],
      [0, 0, 1],
      0xeaf2f0,
      0.02,
    );
  }
  box(s, [5, 62, 0.4], [1.6, 11, 2.4], CHROME, 0.6, BRUSHED);
  // The sides of the opening, a stone sill and a rolled blind.
  box(s, [0, -2, 3], [184, 4, 24], MARBLE, 0.8, STONE + 0.16);
  s.group([0, 117, 4], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, 3, 164, 0xe5dfd0, 0.3, 0.8, 20),
  );
  box(s, [0, 107, 4.6], [162, 18, 0.4], 0xe5dfd0, 0, 0.85);
  box(s, [0, 97.4, 4.6], [162, 1.6, 1.4], white, 0.4, 0.4);
}

/** A panel radiator, 120 by 50 cm, 12 cm off the floor. */
export function radiator({ s }: Hands) {
  const white = 0xf1f0ec;
  box(s, [0, 37, 7], [118, 46, 5], white, 0.6, 0.4);
  sheet(
    s,
    216,
    1,
    (u, v) => [
      59 - u * 118,
      14.6 + v * 45,
      10 + 0.9 * Math.max(-0.6, Math.sin(u * TAU * 36)),
    ],
    white,
    0.4,
  );
  box(s, [0, 60.6, 7], [120, 1.2, 9], white, 0.4, 0.4);
  box(s, [0, 13.6, 7], [120, 1.2, 9], white, 0.4, 0.4);
  s.tube(
    bend([
      [62, 16, 7],
      [65, 16, 7],
      [66, 12, 7],
      [66, 0, 7],
    ]),
    0.8,
    CHROME,
    BRUSHED,
    12,
  );
  s.group([66, 17, 7], [0, 0, Math.PI / 2], () =>
    s.cylinder([0, -3, 0], 2.2, 7, 0xf6f6f4, 0.6, 0.35, 20),
  );
  for (const x of [-45, 45]) box(s, [x, 40, 2], [4, 30, 4], white, 0.2, 0.5);
}

export function door({ s }: Hands) {
  const white = 0xece8df;
  for (const x of [-48, 48])
    box(s, [x, 104, 1.6], [9, 208, 3.2], white, 0.5, 0.45);
  box(s, [0, 209, 1.6], [105, 9, 3.2], white, 0.5, 0.45);
  box(s, [0, 102, 0.8], [87, 203, 2], white, 0.2, 0.42);
  for (const x of [-21, 21])
    for (const [y, h] of [
      [52, 72],
      [148, 88],
    ] as const) {
      box(s, [x, y, 1.8], [31, h, 1.2], white, 0.5, 0.42);
      box(s, [x, y, 2.3], [24, h - 7, 1.2], white, 0.9, 0.42);
    }
  const brass = 0xb08d57;
  box(s, [-36, 100, 2.4], [4.4, 22, 1], brass, 0.4, METAL + 0.25);
  s.tube(
    bend(
      [
        [-36, 104, 2],
        [-36, 104, 7],
        [-34, 104, 8],
        [-24, 103.6, 8],
      ],
      5,
    ),
    1,
    brass,
    METAL + 0.2,
    14,
  );
}

/** Oak shelves on the wall. */
export function ledge({ s }: Hands, width: number) {
  box(s, [0, 0, 9], [width, 3, 18], OAK, 0.4, GRAIN_X);
  for (const x of [-width / 2 + 10, width / 2 - 10]) {
    box(s, [x, -8, 1], [2.4, 14, 1], BLACK, 0.2, METAL + 0.45);
    box(s, [x, -2.2, 8], [2.4, 1, 15], BLACK, 0.2, METAL + 0.45);
  }
}

export function stool(s: Sculpt) {
  s.cylinder([0, 43.5, 0], 17, 4, WALNUT, 1, GRAIN_X, 48);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    s.tube(
      [
        [Math.cos(a) * 11, 42, Math.sin(a) * 11],
        [Math.cos(a) * 16, 0, Math.sin(a) * 16],
      ],
      [1.8, 1.3],
      WALNUT,
      GRAIN_Y,
      14,
    );
  }
  s.group([0, 17, 0], zero, () => s.ring(zero, 13.4, 0.9, WALNUT, GRAIN_X, 40));
}

/** A tufted mat with a flat hem. */
export function mat(s: Sculpt, width: number, depth: number, paint: Paint) {
  box(s, [0, 0.5, 0], [width, 1, depth], paint, 0.4, CLOTH);
  const rows = Math.floor((depth - 8) / 5);
  for (let i = 0; i < rows; i++)
    box(
      s,
      [0, 1.5, (i - (rows - 1) / 2) * 5],
      [width - 8, 2.6, 4.9],
      paint,
      1.2,
      CLOTH,
      3,
    );
}

export function roundMat(s: Sculpt, r: number, paint: Paint) {
  const profile: [number, number][] = [
    [0, r],
    [1.6, r],
    [1.9, r - 0.8],
  ];
  for (let k = r - 1; k > 1; k -= 1.5) profile.push([2.2, k], [1.5, k - 0.75]);
  s.lathe(zero, [...profile, [2, 0]], paint, CLOTH, 64);
}

export function bin(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 11],
      [2.6, 11.4],
      [2.6, 10.8],
      [25, 10.8],
      [25, 11.2],
      [26, 11.2],
      [29, 9],
      [30.4, 4],
      [30.6, 0],
    ],
    CHROME,
    BRUSHED,
    48,
  );
  box(s, [0, 1.6, 12.4], [6, 1.2, 5], BLACK, 0.4, 0.5);
}

/** Leaves on arching stems, about 150 cm tall, in a pot. */
/** Taller than a person, and slim until it's above the road round it. */
export function palm(s: Sculpt) {
  cast(
    s,
    [
      [0, 13, 13],
      [1, 14, 14],
      [26, 18, 18],
      [30, 19, 19],
      [31, 18.6, 18.6],
      [30.4, 17, 17],
      [25, 16, 16],
    ],
    0xd7cfc1,
    0.55,
    2,
    48,
  );
  s.cylinder([0, 25.5, 0], 16.4, 1, 0x3a2b20, 0.2, 0.95, 32);
  const rand = seedRandom(77);
  for (let i = 0; i < 15; i++) {
    const turn = i * 2.4 + rand() * 0.4;
    const reach = (12 + (i / 15) * 38) * (0.85 + rand() * 0.3),
      top = 200 - (i / 15) * 32;
    const c = Math.cos(turn),
      d = Math.sin(turn);
    const stem = (t: number): Point => {
      const out = reach * t ** 1.9,
        y = 26 + (top - 26) * (1.42 * t - 0.5 * t * t * t);
      return [c * (2.4 + out), y, d * (2.4 + out)];
    };
    const points = Array.from({ length: 13 }, (_, k) => stem(k / 12));
    s.tube(
      points,
      points.map((_, k) => 0.85 - k * 0.055),
      0x6e7d3a,
      0.5,
      7,
    );
    const green = [0x3f6b2c, 0x4c7a33, 0x35602b][i % 3]!;
    for (let k = 0; k < 17; k++)
      for (const side of [-1, 1]) {
        const t = 0.36 + (k / 17) * 0.64;
        const p = stem(t),
          q = stem(Math.min(1, t + 0.02));
        const long =
          (9 + 15 * Math.sin(Math.PI * (0.16 + 0.8 * (k / 17)))) *
          (0.9 + rand() * 0.2);
        const ahead: Point = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const size = Math.hypot(...ahead) || 1;
        const across: Point = [-d * side, 0, c * side];
        const to = across.map(
          (v, n) => v * 0.8 + (ahead[n]! / size) * 0.6 - (n === 1 ? 0.34 : 0),
        ) as Point;
        leaf(s, p, to, long, 1.5, green);
      }
  }
}

/** One long leaf that bends down towards its tip. */
export function leaf(
  s: Sculpt,
  from: Point,
  to: Point,
  long: number,
  wide: number,
  paint: Paint,
) {
  const size = Math.hypot(...to);
  const [x, y, z] = to.map((v) => v / size) as Point;
  const flat = Math.hypot(x, z) || 1;
  const across: Point = [-z / flat, 0, x / flat];
  const first = s.size;
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const w = wide * Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.88)) ** 0.8;
    const drop = long * 0.2 * t * t;
    for (const side of [-1, 0, 1]) {
      s.vertex(
        [
          from[0] + x * long * t + across[0] * w * side,
          from[1] + y * long * t - drop + Math.abs(side) * w * 0.25,
          from[2] + z * long * t + across[2] * w * side,
        ],
        [
          -x * y * 0.6 + across[0] * -side * 0.25,
          1,
          -z * y * 0.6 + across[2] * -side * 0.25,
        ],
        paint,
        LEAF,
        side / 2 + 0.5,
        t,
      );
    }
    const k = first + i * 3;
    if (i) {
      s.join(k - 3, k - 2, k + 1, k);
      s.join(k - 2, k - 1, k + 2, k + 1);
    }
  }
}

/** A small plant that hangs over its pot. */
export function trailing(s: Sculpt, r: number, h: number, pot: Paint) {
  cast(
    s,
    [
      [0, r * 0.7, r * 0.7],
      [0.6, r * 0.76, r * 0.76],
      [h, r, r],
      [h + 0.5, r * 0.96, r * 0.96],
      [h - 1, r * 0.88, r * 0.88],
    ],
    pot,
    0.5,
    2,
    36,
  );
  s.cylinder([0, h - 1.4, 0], r * 0.88, 0.6, 0x3a2b20, 0, 0.95, 24);
  const rand = seedRandom(Math.round(r * 31 + h));
  for (let i = 0; i < 46; i++) {
    const a = rand() * TAU,
      out = r * (0.2 + rand() * 0.8),
      up = 0.9 - (out / r) * 0.8;
    leaf(
      s,
      [Math.cos(a) * out * 0.6, h - 1, Math.sin(a) * out * 0.6],
      [Math.cos(a), up + rand() * 0.7, Math.sin(a)],
      r * (0.9 + rand() * 0.8),
      r * 0.17,
      rand() > 0.5 ? 0x4f7f3a : 0x6b9446,
    );
  }
}

/** Pictures of plants. */
export function picture(
  s: Sculpt,
  width: number,
  height: number,
  seed: number,
) {
  box(s, [0, 0, 1], [width, height, 2], BLACK, 0.2, 0.4);
  box(s, [0, 0, 1.6], [width - 3, height - 3, 1], 0xf6f2e8, 0, 0.25);
  const rand = seedRandom(seed);
  const green = [0x55704a, 0x6f7f4c, 0x3f5f58][seed % 3]!;
  s.tube(
    bend([
      [-1, -height * 0.32, 2.3],
      [1.4, 0, 2.3],
      [-0.6, height * 0.3, 2.3],
    ]),
    0.25,
    green,
    0.7,
    6,
  );
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? 1 : -1,
      y = -height * 0.26 + (i / 11) * height * 0.56;
    const long =
      width *
      (0.13 + 0.1 * Math.sin((i / 11) * Math.PI)) *
      (0.9 + rand() * 0.2);
    s.group(
      [side * long * 0.9, y + long * 0.4, 2.2],
      [0, 0, side * (0.45 + rand() * 0.2)],
      () => s.egg(zero, [long, long * 0.36, 0.12], green, 0.7, 14),
    );
  }
}

/** A light in the ceiling, which is at 0. */
export function downlight(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 7.4],
      [-0.9, 7.2],
      [-1.1, 6.2],
      [-0.5, 5.4],
    ],
    0xf4f4f2,
    0.35,
    32,
  );
  s.lathe(
    zero,
    [
      [-0.55, 5.6],
      [-0.56, 0],
    ],
    0xffedd2,
    GLOW + 0.85,
    24,
  );
}

/** Three glass lamps that hang from the ceiling, which is at 0. */
export function pendants(s: Sculpt) {
  s.cylinder([0, -1.2, 0], 13, 2.4, BLACK, 0.4, METAL + 0.45, 36);
  for (const [x, z, drop, r] of [
    [-7, 3, 74, 9.5],
    [6, 6, 102, 11],
    [2, -8, 128, 8.5],
  ] as const) {
    s.tube(
      [
        [x, -2, z],
        [x, -drop + r + 3, z],
      ],
      0.3,
      BLACK,
      0.6,
      6,
    );
    s.cylinder(
      [x, -drop + r + 1.6, z],
      2.2,
      4,
      0xb08d57,
      0.4,
      METAL + 0.25,
      20,
    );
    s.ball([x, -drop, z], r, 0xffe2b8, GLOW + 0.17, 30);
  }
}

export function socket(s: Sculpt, double = true) {
  const w = double ? 15 : 8.2;
  box(s, [0, 0, 0.5], [w, 8.2, 1], 0xf5f5f2, 0.4, 0.3);
  if (double)
    for (const x of [-3.6, 3.6])
      box(s, [x, 0, 1], [5.4, 5.4, 0.3], 0xe5e5e1, 0.4, 0.3);
  else box(s, [0, 0, 1.2], [6, 6, 0.6], 0xfbfbf9, 0.3, 0.25);
}

import {
  rgb,
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import { leaf, ledge, trailing } from "../kit/household";
import { zero, box, sheet, smooth, bend, type Ring } from "../kit/shapes";
import { CLOTH, GLOW, LEAF, METAL, WATER, WOOD } from "../kit/surface";

// The fridge, the dining place and what stands round a kitchen, in centimetres.
// Each thing stands on the floor at 0, 0. If it belongs against a wall, the wall
// is at Z 0 and it faces +Z. The game's axes are left-handed: for someone who
// looks at a thing from the front, +X is on the left.

const STEEL = 0xc6c9ca;
const CHROME = 0xcfd2d4;
const POLISHED = METAL + 0.1;
const BRUSHED = METAL + 0.3;
const BLACK = 0x1b1b1c;
const OAK = 0xc69d6d;
const PINE = 0xd4b07c;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const GRAIN_Z = WOOD + 0.3;
const CORD = 0xcdb88c;
const LINEN = 0xeee8dc;
const PAPER = 0xf7f4ec;
const CHINA = 0xf1eee6;
const GLAZE = 0.12;
const SAGE = 0x8d9c84;
const CLAY = 0xb9755a;
const NAVY = 0x3a4a63;
const RED = 0xb8342b;
const YELLOW = 0xe6b422;
const GREEN = 0x4f7f3a;
const CLEAR = 0xf2f6f5;

type Spot = [number, number];

/** A flat shape that faces +Z, from its corners in X and Y. It has no dents. */
export function cutout(
  s: Sculpt,
  corners: Spot[],
  z: number,
  paint: Paint,
  finish = 0.8,
) {
  const first = s.size,
    last = corners.length - 1;
  for (const [x, y] of corners) s.vertex([x, y, z], [0, 0, 1], paint, finish);
  for (let i = 1; i < last; i += 2)
    s.join(first, first + i, first + i + 1, first + Math.min(i + 2, last));
}
const patch = (x: number, y: number, w: number, h: number): Spot[] => [
  [x - w / 2, y - h / 2],
  [x + w / 2, y - h / 2],
  [x + w / 2, y + h / 2],
  [x - w / 2, y + h / 2],
];
const disc = (x: number, y: number, r: number, sides = 16): Spot[] =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * TAU;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** Like `cast`, but straight from ring to ring. Repeat a ring for a crease. */
function turned(
  s: Sculpt,
  rings: Point[],
  paint: Paint,
  finish: number,
  square: number,
  sides: number,
) {
  const round = (x: number) => Math.sign(x) * Math.abs(x) ** (2 / square);
  sheet(
    s,
    sides,
    rings.length - 1,
    (u, v) => {
      const at = v * (rings.length - 1),
        i = Math.min(rings.length - 2, Math.floor(at));
      const [y, a, b] = [0, 1, 2].map(
        (k) => rings[i]![k]! + (rings[i + 1]![k]! - rings[i]![k]!) * (at - i),
      ) as Point;
      return [a * round(Math.cos(u * TAU)), y, b * round(Math.sin(u * TAU))];
    },
    paint,
    finish,
  );
}

/** A sheet of paper that hangs from the middle of its top edge. */
function hung(
  s: Sculpt,
  at: Point,
  turn: number,
  [width, height]: Spot,
  paint: Paint,
  draw: () => void,
) {
  // The bottom stands off a little, as paper does.
  s.group(at, [-0.03, 0, turn], () => {
    box(s, [0, -height / 2, 0], [width, height, 0.08], paint, 0, 0.85);
    draw();
  });
}

/** Hills or a beach, as printed on a card. Its middle is at `x`, `y`. */
function scenery(
  s: Sculpt,
  x: number,
  y: number,
  w: number,
  h: number,
  beach: boolean,
) {
  const low = y - h / 2;
  cutout(s, patch(x, y, w, h), 0.1, beach ? 0x9cc9de : 0xc4d9e2);
  cutout(s, disc(x + w * 0.26, y + h * 0.25, h * 0.1, 14), 0.16, 0xf6dc8a);
  if (beach) {
    cutout(s, patch(x, low + h * 0.3, w, h * 0.42), 0.16, 0x2f7f9b);
    cutout(
      s,
      [
        [x - w / 2, low],
        [x + w / 2, low],
        [x + w / 2, low + h * 0.18],
        [x + w * 0.1, low + h * 0.27],
        [x - w / 2, low + h * 0.34],
      ],
      0.22,
      0xe6cf9f,
    );
    // A boat.
    const at = x - w * 0.16,
      deck = low + h * 0.46;
    cutout(
      s,
      [
        [at - w * 0.04, deck],
        [at + w * 0.04, deck],
        [at + w * 0.07, deck + h * 0.05],
        [at - w * 0.07, deck + h * 0.05],
      ],
      0.22,
      RED,
    );
    cutout(
      s,
      [
        [at - w * 0.05, deck + h * 0.08],
        [at + w * 0.05, deck + h * 0.08],
        [at + w * 0.01, deck + h * 0.34],
      ],
      0.22,
      0xfbfaf5,
    );
    return;
  }
  const hill = (z: number, top: number, from: number, paint: Paint) =>
    cutout(
      s,
      [
        [x - w / 2, low],
        [x + w / 2, low],
        ...Array.from({ length: 9 }, (_, i): Spot => {
          const t = i / 8;
          return [
            x + w * (0.5 - t),
            low + h * (top + 0.16 * Math.sin(t * Math.PI + from)),
          ];
        }),
      ],
      z,
      paint,
    );
  hill(0.16, 0.42, 0, 0x7f9a8c);
  hill(0.22, 0.26, 0.9, 0x55784a);
}

/** Two people, from the shoulders up. */
function portrait(s: Sculpt, y: number, w: number, h: number) {
  cutout(s, patch(0, y, w, h), 0.1, 0xb9c6b4);
  for (const [x, z, shirt, skin, hair] of [
    [0.18, 0.16, 0xd9c9a8, 0xe6bb9c, 0xb98a4a],
    [-0.2, 0.26, NAVY, 0xd9a585, 0x4a3223],
  ] as const) {
    const at = x * w,
      head = y - h * 0.02 + Math.abs(x) * h * 0.4;
    const r = h * 0.15;
    cutout(s, disc(at, head + r * 0.35, r * 1.18, 12), z, hair);
    cutout(
      s,
      [
        [at - w * 0.24, y - h / 2],
        [at + w * 0.24, y - h / 2],
        [at + w * 0.2, head - r * 1.9],
        [at + w * 0.07, head - r * 1.1],
        [at - w * 0.07, head - r * 1.1],
        [at - w * 0.2, head - r * 1.9],
      ],
      z + 0.04,
      shirt,
    );
    cutout(s, disc(at, head, r, 12), z + 0.08, skin);
  }
}

/** What a child draws with crayons: home, the sun and everybody. */
function childsDrawing(s: Sculpt) {
  const crayon = (points: Spot[], paint: Paint, r = 0.16) =>
    s.tube(
      points.map(([x, y]): Point => [x, y, 0.14]),
      r,
      paint,
      0.75,
      5,
    );
  const outline = (corners: Spot[], paint: Paint) =>
    crayon([...corners, corners[0]!], paint);
  // Grass, coloured in with one long scribble.
  crayon(
    Array.from({ length: 44 }, (_, i): Spot => [
      -13.2 + i * 0.61,
      i % 2 ? -17.2 - Math.sin(i) * 0.4 : -19.6 + Math.sin(i * 3) * 0.3,
    ]),
    0x4f9a3f,
    0.22,
  );
  const wall: Spot[] = [
    [1.2, -9.6],
    [1, -16.8],
    [9.6, -17],
    [9.3, -9.8],
  ];
  cutout(s, wall, 0.1, 0xf3d56b);
  crayon(wall, 0xc98a1c);
  const roof: Spot[] = [
    [-0.2, -9.6],
    [10.8, -9.7],
    [5.4, -4.4],
  ];
  cutout(s, roof, 0.1, 0xd9594a);
  outline(roof, 0xa92f28);
  cutout(s, patch(3.4, -14.9, 2, 4), 0.16, 0x3f74b5);
  outline(patch(7, -12.9, 2.2, 2.2), 0x3f74b5);
  crayon(
    [
      [7, -14],
      [7, -11.8],
    ],
    0x3f74b5,
  );
  cutout(s, disc(-10.4, -4.2, 2.1), 0.1, 0xf4c21f);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    crayon(
      [2.6, 3.7].map((r): Spot => [
        -10.4 + Math.cos(a) * r,
        -4.2 + Math.sin(a) * r,
      ]),
      0xf0a81a,
    );
  }
  // A big one and a small one, holding hands.
  for (const [x, tall, paint] of [
    [-3.6, 1, 0x7a3f96],
    [-7.8, 0.72, 0xd0432f],
  ] as const) {
    const up = (h: number) => -17.6 + h * tall;
    outline(disc(x, up(7.2), 1.15 * tall, 10), paint);
    crayon(
      [
        [x - 1.2 * tall, up(0)],
        [x, up(2.8)],
        [x, up(6)],
      ],
      paint,
    );
    crayon(
      [
        [x, up(2.8)],
        [x + 1.2 * tall, up(0)],
      ],
      paint,
    );
    crayon(
      [
        [x - 2, -13.6 - (1 - tall) * 1.4],
        [x, up(4.9)],
        [x + 2, -13.6 + (1 - tall) * 0.4],
      ],
      paint,
    );
  }
}

function shoppingList(s: Sculpt, height: number) {
  cutout(s, patch(0, -0.9, 9, 1.8), 0.1, CLAY);
  const rand = seedRandom(5);
  for (let y = -3.6; y > 1.6 - height; y -= 1.75) {
    const long = 3 + rand() * 3;
    cutout(s, disc(3.5, y, 0.26, 8), 0.1, 0x3d4a63);
    // Handwriting, from too far away to read.
    s.tube(
      Array.from({ length: 12 }, (_, i): Point => [
        2.8 - (i / 11) * long,
        y + (rand() - 0.5) * 0.6,
        0.08,
      ]),
      0.07,
      0x3d4a63,
      0.8,
      5,
    );
  }
}

/** Four corners as from `patch` and their Z, then how much the surface there
 * faces outwards and ahead. */
type Loop = [Spot[], number, number, number];
/** Four sides that go from one upright rectangle to the next. */
function framed(s: Sculpt, loops: Loop[], paint: Paint, finish: number) {
  const ways: Spot[] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  ways.forEach(([nx, ny], side) => {
    const first = s.size;
    loops.forEach(([corners, z, out, ahead], j) => {
      for (const [x, y] of [corners[side]!, corners[(side + 1) % 4]!])
        s.vertex([x, y, z], [nx * out, ny * out, ahead], paint, finish);
      const k = first + j * 2;
      if (j) s.join(k - 2, k - 1, k + 1, k);
    });
  });
}

/** A big fridge with a freezer beside it. Its top is flat, for the road. */
export function fridge({ s }: Hands) {
  const front = 67.6;
  box(s, [0, 102.5, 31], [90, 195, 62], 0x85898c, 0.6, 0.45);
  box(s, [0, 4, 30], [86, 8, 58], 0x232425, 0.4, 0.6);
  for (let i = 0; i < 4; i++)
    box(s, [0, 2 + i * 1.5, 59.4], [80, 0.6, 0.8], 0x3b3d3f, 0, 0.5);
  // The seal round the doors, which you see as a dark line.
  box(s, [0, 103.5, 62.6], [88.6, 190, 1.4], 0x202122, 0, 0.7);
  box(s, [-22.6, 103.7, 65.4], [44.6, 191.4, 4.4], STEEL, 1.3, BRUSHED);
  // The freezer's door has a hollow in it.
  const edge = (by: number) =>
    patch(22.6, 103.7, 44.6 - by * 2, 191.4 - by * 2);
  const hollow = patch(25, 117, 17.6, 24.4),
    deep = 63.4;
  framed(
    s,
    [
      [edge(0), 63.2, 1, 0],
      [edge(0), front - 1.3, 1, 0],
      [edge(0.38), front - 0.38, 1, 1],
      [edge(1.3), front, 0, 1],
      [hollow, front, 0, 1],
    ],
    STEEL,
    BRUSHED,
  );
  framed(
    s,
    [
      [hollow, front, -1, 0],
      [hollow, deep, -1, 0],
    ],
    BLACK,
    0.35,
  );
  cutout(s, hollow, deep, BLACK, 0.35);
  for (const side of [-1, 1]) {
    const x = side * 4.6;
    s.tube(
      [
        [x, 52, 70.7],
        [x, 172, 70.7],
      ],
      1.25,
      CHROME,
      METAL + 0.2,
      16,
    );
    for (const y of [52, 172]) {
      s.ball([x, y, 70.7], 1.25, CHROME, METAL + 0.2, 12);
      const post = y < 100 ? y + 5 : y - 5;
      s.group([x, post, front + 1.3], [Math.PI / 2, 0, 0], () =>
        s.cylinder(zero, 1, 3.4, CHROME, 0.2, METAL + 0.2, 12),
      );
    }
  }

  // Cold water and ice, from the freezer.
  s.group([25, 117, front], zero, () => {
    box(s, [0, 19.2, 0.2], [19.6, 11.8, 1], 0x141618, 0.4, 0.08);
    for (const x of [-4.5, -1.5, 1.5, 4.5])
      cutout(s, disc(x, 19.2, 0.5, 12), 0.76, 0xbfe4f2, GLOW + 0.1);
    for (const x of [-9.3, 9.3])
      box(s, [x, 0, 0.1], [1.2, 25.4, 0.8], CHROME, 0.2, BRUSHED);
    box(s, [0, 12.7, 0.1], [19.8, 1.2, 0.8], CHROME, 0.2, BRUSHED);
    s.cylinder([0, 10.7, -2], 1.5, 3.4, 0x3a3d40, 0.3, 0.3, 16);
    s.group([0, 6, -3.8], [-0.12, 0, 0], () =>
      box(s, [0, -5, 0], [5, 10, 0.5], 0x3a3e42, 0.2, 0.25),
    );
    // The tray, and the bars that glasses stand on.
    box(s, [0, -12.7, 0.6], [19.9, 1.2, 2.6], CHROME, 0.3, BRUSHED);
    for (let i = -5; i <= 5; i++)
      box(s, [i * 1.45, -12, -1.9], [0.5, 0.4, 3.9], CHROME, 0.1, BRUSHED);
  });

  // What a family keeps on the door.
  const magnet = (x: number, y: number, paint: Paint, r = 1.5) =>
    s.group([x, y, front + 0.5], [Math.PI / 2, 0, 0], () =>
      s.lathe(
        zero,
        [
          [-0.4, r],
          [0.3, r],
          [0.7, r * 0.75],
          [0.75, 0],
        ],
        paint,
        0.25,
        18,
      ),
    );
  const paper = front + 0.14;
  hung(s, [-16, 163, paper], 0.02, [9, 19], PAPER, () => shoppingList(s, 19));
  hung(s, [-31.4, 164, paper], -0.07, [15, 10.4], 0xfdfcf8, () =>
    scenery(s, 0, -5.2, 13.8, 9.2, true),
  );
  hung(s, [-25.6, 139, paper], 0.035, [28, 20.4], 0xfdfcf8, () =>
    childsDrawing(s),
  );
  magnet(-16, 162.2, RED);
  magnet(-31.4, 163.2, 0x2f6f9e);
  magnet(-15.2, 138.2, YELLOW);
  magnet(-36.2, 137.6, 0x4c8a4a);
  magnet(-39.4, 147, BLACK, 1.1);
}

/** A round oak table on a turned pedestal. Its feet stay within 34 cm of its
 * middle, and nothing else is lower than 65, so a road can run past them. */
export function roundTable(s: Sculpt, radius = 52) {
  // The boards show on the top only. The edge goes round them all.
  const TOP = 75,
    flat = radius - 0.8;
  const boards = Math.round(radius / 7),
    wide = (flat * 2) / boards;
  const rand = seedRandom(12);
  for (let i = 0; i < boards; i++) {
    const paint = tint(OAK, 0.93 + rand() * 0.12);
    const from = Math.acos(((i + 1) * wide) / flat - 1),
      to = Math.acos((i * wide) / flat - 1);
    const steps = Math.ceil((to - from) / 0.12),
      first = s.size;
    for (let j = 0; j <= steps; j++) {
      const a = from + ((to - from) * j) / steps;
      for (const side of [1, -1])
        s.vertex(
          [Math.cos(a) * flat, TOP, side * Math.sin(a) * flat],
          [0, 1, 0],
          paint,
          GRAIN_Z,
        );
      const k = first + j * 2;
      if (j) s.join(k - 2, k, k + 1, k - 1);
    }
  }
  s.lathe(
    zero,
    [
      [TOP - 3.2, 0],
      [TOP - 3.2, radius - 1.8],
      [TOP - 2, radius - 0.3],
      [TOP - 0.8, radius],
      [TOP, flat],
    ],
    tint(OAK, 0.97),
    GRAIN_X,
    60,
  );
  // Bars under the top keep its boards flat.
  box(s, [0, 69.9, 0], [radius * 1.5, 4.1, 7], OAK, 0.6, GRAIN_X);
  box(s, [0, 70, 0], [7, 3.9, radius * 1.5], OAK, 0.6, GRAIN_Z);
  s.lathe(
    zero,
    [
      [9.6, 0],
      [9.8, 3],
      [11, 4.6],
      [12.4, 5.2],
      [12.4, 5.2],
      [27.6, 5.2],
      [28.4, 6.6],
      [30, 6.6],
      [30.8, 5],
      [32, 4.7],
      [34.5, 5.9],
      [37.5, 7.3],
      [40.5, 7.9],
      [43.5, 7.5],
      [47.5, 6],
      [52, 4.7],
      [57, 4.2],
      [58, 5.4],
      [59.6, 5.4],
      [60.4, 4.4],
      [64, 5.4],
      [67, 8.6],
      [68.2, 9.4],
      [68.2, 9.4],
      [68.2, 0],
    ],
    OAK,
    GRAIN_Y,
    20,
  );
  // How far out, how high the middle is, and half the height and the width.
  const foot: Ring[] = [
    [3, 19.6, 6.2, 2.5],
    [9, 18.4, 5.6, 2.5],
    [15, 14.2, 4.7, 2.5],
    [21, 8.8, 3.6, 2.5],
    [26, 4.6, 2.6, 2.6],
    [30, 2.2, 1.9, 2.8],
    [33, 1.5, 1.5, 2.8],
    [33.9, 1.4, 0.9, 1.9],
    [34, 1.4, 0, 0],
  ];
  const round = (k: number) => Math.sign(k) * Math.abs(k) ** 0.55;
  for (let i = 0; i < 4; i++)
    s.group(zero, [0, (i / 4) * TAU, 0], () =>
      sheet(
        s,
        12,
        foot.length - 1,
        (u, v) => [
          smooth(foot, v, 0),
          smooth(foot, v, 1) + smooth(foot, v, 2) * round(Math.sin(u * TAU)),
          smooth(foot, v, 3) * round(Math.cos(u * TAU)),
        ],
        OAK,
        i % 2 ? GRAIN_Z : GRAIN_X,
      ),
    );
}

/** A seat woven from paper cord between four corners, in X and Z. The cords go
 * over the rails, and meet where the seams run in from the corners. */
function woven(s: Sculpt, y: number, [a, b, c, d]: Spot[], ridge: number) {
  const left: Spot = [ridge, 0],
    right: Spot = [-ridge, 0];
  const rand = seedRandom(3);
  for (const seam of [
    [a!, left, right, b!],
    [b!, right, c!],
    [c!, right, left, d!],
    [d!, left, a!],
  ]) {
    const from = seam[0]!,
      to = seam.at(-1)!;
    const edge = [to[0] - from[0], to[1] - from[1]] as const;
    const long = Math.hypot(...edge),
      count = Math.round(long / 1.1);
    const [ex, ez] = [edge[0] / long, edge[1] / long];
    // Out of the seat.
    const [ox, oz] = [ez, -ex];
    const along = (p: Spot) =>
      ((p[0] - from[0]) * ex + (p[1] - from[1]) * ez) / long;
    const inside = (t: number): Spot => {
      const i = Math.max(
        1,
        seam.findIndex((p, k) => k > 0 && along(p) >= t - 1e-6),
      );
      const [p, q] = [seam[i - 1]!, seam[i]!];
      const share = (t - along(p)) / (along(q) - along(p));
      return [p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share];
    };
    for (let i = 0; i < count; i++) {
      const paint = tint(CORD, 0.9 + rand() * 0.16);
      const first = s.size;
      for (const side of [0, 1]) {
        const t = (i + side) / count;
        const [x, z] = [from[0] + edge[0] * t, from[1] + edge[1] * t];
        const [ix, iz] = inside(t);
        const deep = Math.hypot(ix - x, iz - z);
        // Each cord is round, which its light shows.
        const lean = side ? 0.75 : -0.75;
        const put = (p: Point, out: number, up: number) =>
          s.vertex(
            p,
            [ox * out + ex * lean, up, oz * out + ez * lean],
            paint,
            CLOTH,
          );
        put([ix, y - 0.08 * deep, iz], 0, 1);
        put([x, y, z], 0.35, 1);
        put([x + ox * 1.5, y - 1.5, z + oz * 1.5], 1, 0.1);
        put([x + ox * 0.6, y - 3.4, z + oz * 0.6], 0.6, -1);
        put([ix, y - 3.2, iz], 0, -1);
      }
      for (let k = 0; k < 4; k++)
        s.join(first + k, first + 5 + k, first + 6 + k, first + 1 + k);
    }
  }
}

/** A dining chair with a cord seat, facing +Z. */
export function chair(s: Sculpt) {
  const wood = tint(OAK, 0.96);
  const FRONT = 21,
    BACK = 17.6,
    Z = 18.5;
  /** Where the back legs are at a height: they lean away from the table. */
  const lean = (y: number) =>
    -Z - (y > 42 ? (y - 42) * 0.17 : (42 - y) * 0.055);
  for (const side of [-1, 1]) {
    s.tube(
      [
        [side * FRONT, 0, Z],
        [side * FRONT, 22, Z],
        [side * FRONT, 44.6, Z],
      ],
      [1.35, 1.75, 1.9],
      wood,
      GRAIN_Y,
      12,
    );
    s.egg([side * FRONT, 44.6, Z], [1.9, 0.9, 1.9], wood, GRAIN_Y, 12);
    const heights = [0, 22, 42, 62, 81.2];
    s.tube(
      heights.map((y): Point => [side * BACK, y, lean(y)]),
      [1.35, 1.75, 1.9, 1.7, 1.35],
      wood,
      GRAIN_Y,
      12,
    );
    s.egg(
      [side * BACK, 81.2, lean(81.2)],
      [1.35, 0.8, 1.35],
      wood,
      GRAIN_Y,
      12,
    );
    for (const y of [17, 29])
      s.tube(
        [
          [side * FRONT, y, Z],
          [side * BACK, y, lean(y)],
        ],
        0.95,
        wood,
        GRAIN_Z,
        9,
      );
  }
  for (const [y, z, x] of [
    [24, Z, FRONT],
    [24, lean(24), BACK],
  ] as const)
    s.tube(
      [
        [-x, y, z],
        [x, y, z],
      ],
      0.95,
      wood,
      GRAIN_X,
      9,
    );
  // Two boards, bent to fit a back.
  for (const [y, h] of [
    [75, 9.4],
    [58.5, 6],
  ] as const)
    sheet(
      s,
      12,
      8,
      (u, v) => {
        const round = (k: number) => Math.sign(k) * Math.abs(k) ** 0.45;
        const x = (v * 2 - 1) * BACK,
          up = y + (h / 2) * round(Math.sin(u * TAU));
        return [
          x,
          up,
          lean(up) -
            3.4 * (1 - (x / BACK) ** 2) +
            0.8 * round(Math.cos(u * TAU)),
        ];
      },
      wood,
      GRAIN_X,
    );
  woven(
    s,
    45,
    [
      [FRONT, Z],
      [-FRONT, Z],
      [-BACK, -Z],
      [BACK, -Z],
    ],
    2.4,
  );
}

/** A stool for a worktop, with a leather seat. */
export function barStool(s: Sculpt) {
  const leather = 0x8c5a36;
  s.lathe(
    zero,
    [
      [60.4, 16.4],
      [60.6, 17.2],
      [61.8, 17.8],
      [63.2, 17.5],
      [64.3, 16],
      [64.9, 12.5],
      [65, 6],
      [64.9, 0],
    ],
    leather,
    0.42,
    40,
  );
  // The seam round it.
  s.ring([0, 60.9, 0], 17.5, 0.3, tint(leather, 0.75), 0.5, 28);
  s.cylinder([0, 59.2, 0], 16.4, 2.4, OAK, 0.4, GRAIN_X, 36);
  const reach = (y: number) => 19.5 - y * 0.135;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + TAU / 8;
    s.tube(
      [0, 30, 58.4].map((y): Point => [
        Math.cos(a) * reach(y),
        y,
        Math.sin(a) * reach(y),
      ]),
      [1.25, 1.6, 1.8],
      OAK,
      GRAIN_Y,
      14,
    );
  }
  s.ring([0, 22, 0], reach(22), 0.75, STEEL, BRUSHED, 32);
  s.ring([0, 44, 0], reach(44) - 0.4, 0.8, OAK, GRAIN_X, 26);
}

/** Metal hammered flat, along Z. Each ring is how far along, half how wide, how
 * high its edges are, and how much its middle is higher. */
function flatware(s: Sculpt, rings: Ring[], across = 4) {
  sheet(
    s,
    across,
    (rings.length - 1) * 2,
    (u, v) => [
      (u * 2 - 1) * smooth(rings, v, 1),
      smooth(rings, v, 2) + smooth(rings, v, 3) * (1 - (u * 2 - 1) ** 2),
      smooth(rings, v, 0),
    ],
    CHROME,
    POLISHED,
  );
}
/** From its neck to its end, which is towards the person who holds it. */
const HANDLE: Ring[] = [
  [-1.6, 0.32, 0.75, 0.16],
  [2.4, 0.42, 0.5, 0.16],
  [7, 0.8, 0.12, 0.16],
  [9.4, 0.92, 0.12, 0.14],
  [10.4, 0.5, 0.12, 0.08],
  [10.6, 0.02, 0.12, 0],
];

function fork(s: Sculpt) {
  flatware(s, [
    [-6, 1.2, 0.3, 0.1],
    [-4.8, 1.16, 0.3, 0.1],
    [-3.4, 0.7, 0.45, 0.14],
    ...HANDLE,
  ]);
  for (const x of [-1, -0.34, 0.34, 1])
    s.tube(
      [
        [x, 0.36, -5.8],
        [x, 0.4, -8],
        [x * 0.96, 0.95, -10.2],
      ],
      [0.2, 0.19, 0.1],
      CHROME,
      POLISHED,
      6,
    );
}
function spoon(s: Sculpt) {
  flatware(
    s,
    [
      [-10.2, 0.05, 1, 0],
      [-9.6, 1.2, 1, -0.45],
      [-7.6, 2, 0.95, -0.85],
      [-5, 1.75, 0.95, -0.8],
      [-3, 0.7, 0.95, -0.2],
      ...HANDLE,
    ],
    8,
  );
}
function knife(s: Sculpt) {
  flatware(s, [
    [-11.4, 0.05, 0.2, 0],
    [-10.9, 0.5, 0.2, 0.06],
    [-8, 0.95, 0.2, 0.1],
    [-3, 0.95, 0.2, 0.1],
    [0, 0.6, 0.15, 0.3],
    [5, 0.75, 0.12, 0.36],
    [9.6, 0.9, 0.12, 0.34],
    [11, 0.6, 0.12, 0.2],
    [11.3, 0.02, 0.12, 0],
  ]);
}

const DINNER = 13.4;
function plate(s: Sculpt, at: Point, r: number, paint: Paint, sides = 40) {
  const k = r / DINNER;
  s.lathe(
    at,
    (
      [
        [0, 0],
        [0, 7.6],
        [0.5, 8.2],
        [1.1, 10],
        [2.1, 13.2],
        [2.35, 13.4],
        [2.4, 13.1],
        [1.6, 10.2],
        [1, 8.6],
        [0.8, 7],
        [0.8, 0],
      ] as Spot[]
    ).map(([h, w]): Spot => [h * Math.sqrt(k), w * k]),
    paint,
    GLAZE,
    sides,
  );
}

/** A tumbler. Both sides of the glass catch the light. Its bottom is a little
 * above the table, or the two would flicker. */
function tumbler(glass: Sculpt, at: Point, r: number, h: number) {
  glass.lathe(
    at,
    [
      [0.06, 0],
      [0.06, r * 0.84],
      [0.4, r * 0.88],
      [h, r],
      [h + 0.1, r * 0.97],
      [h, r * 0.94],
      [1.2, r * 0.8],
      [1, 0],
    ],
    CLEAR,
    0.05,
    24,
  );
}

/** For one person, who sits at +Z. Their fork is on their left, at +X. */
export function placeSetting({ s, glass }: Hands) {
  plate(s, zero, DINNER, CHINA);
  // A line of blue round the rim.
  s.lathe(
    zero,
    [
      [2.05, 13.24],
      [2.36, 13.49],
      [2.48, 13.08],
    ],
    0x54708a,
    GLAZE,
    40,
  );
  s.lathe(
    [0, 0.8, 0],
    [
      [0, 0],
      [0, 3.4],
      [0.5, 3.5],
      [1.1, 4.7],
      [2.1, 6],
      [3.6, 7],
      [5.4, 7.6],
      [5.6, 7.4],
      [5.3, 7.1],
      [3.4, 6.4],
      [1.8, 4.6],
      [1.1, 2.6],
      [1, 0],
    ],
    0x7f97a3,
    GLAZE,
    32,
  );
  s.group([19.6, 0, 1], [0, 0.03, 0], () => {
    box(s, [0, 0.3, 0], [9.4, 0.6, 20], LINEN, 0.28, CLOTH);
    box(s, [0.5, 0.75, 0.3], [8.2, 0.5, 19], LINEN, 0.24, CLOTH);
    for (const z of [-7.2, -6.2])
      box(s, [0.5, 1, z], [7.7, 0.12, 0.5], 0x54708a, 0, CLOTH);
    s.group([0.3, 1.08, 1], [0, -0.04, 0], () => fork(s));
  });
  s.group([-16.8, 0, 1.4], zero, () => knife(s));
  s.group([-20.6, 0, 1.2], [0, 0.03, 0], () => spoon(s));
  tumbler(glass, [-15.4, 0, -15], 3.7, 10.4);
}

/** Like a lathe, but painted differently from side to side. */
function skin(
  s: Sculpt,
  profile: Spot[],
  paint: (turn: number, up: number) => Paint,
  finish: number,
  sides: number,
) {
  const first = s.size,
    end = profile.length - 1;
  profile.forEach(([h, r], j) => {
    const below = profile[Math.max(0, j - 1)]!,
      above = profile[Math.min(end, j + 1)]!;
    const [rise, narrow] = [above[0] - below[0], below[1] - above[1]];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      s.vertex(
        [x * r, h, z * r],
        [x * rise, narrow, z * rise],
        paint(a, j / end),
        finish,
      );
      const k = first + j * (sides + 1) + i;
      if (i && j) s.join(k - sides - 2, k - sides - 1, k, k - 1);
    }
  });
}

const mix = (a: Paint, b: Paint, t: number) => {
  const to = rgb(b);
  return rgb(a).map((v, k) => v + (to[k]! - v) * t) as Point;
};

/** Its middle is at `at`, and it leans over by `tilt`. */
function apple(s: Sculpt, at: Point, tilt: Point, ripe: Paint, r = 3.7) {
  s.group(at, tilt, () => {
    const shape: Spot[] = [
      [-0.74, 0.02],
      [-0.86, 0.26],
      [-0.82, 0.5],
      [-0.5, 0.82],
      [-0.05, 1],
      [0.4, 0.98],
      [0.75, 0.74],
      [0.86, 0.46],
      [0.76, 0.2],
      [0.56, 0.05],
      [0.52, 0.02],
    ];
    skin(
      s,
      shape.map(([h, w]): Spot => [h * r, w * r]),
      (a, v) => {
        const streak = 0.5 + 0.5 * Math.sin(a * 2 + 1) + 0.25 * Math.sin(a * 9);
        const top = Math.max(0, v - 0.62) * 2;
        return mix(ripe, 0xc9b445, Math.min(1, top + streak * 0.28));
      },
      0.24,
      20,
    );
    s.tube(
      [
        [0, r * 0.5, 0],
        [0.15, r * 0.86, 0],
        [0.45, r * 1.14, 0.1],
      ],
      [0.13, 0.12, 0.2],
      0x5a4228,
      0.8,
      6,
    );
  });
}

function citrus(s: Sculpt, at: Point, tilt: Point, r = 3.8) {
  s.group(at, tilt, () => {
    s.egg(zero, [r, r * 0.96, r], 0xe8811c, 0.4, 18);
    s.lathe(
      [0, r * 0.94, 0],
      [
        [0, 0.6],
        [0.2, 0.4],
        [0.24, 0],
      ],
      0x66753a,
      0.7,
      7,
    );
  });
}

/** Four bananas side by side, joined at 0, 0, 0. They arch over towards +Z. */
function bananas(s: Sculpt) {
  for (let i = 0; i < 4; i++) {
    const x = i - 1.5,
      rise = 12 + (i % 2) * 0.3;
    const along = (t: number): Point => {
      const a = t * 1.76 - 0.78,
        apart = Math.min(1, t / 0.35);
      return [
        x * (0.5 + 2.7 * apart * (2 - apart)),
        rise * (Math.cos(a) - Math.cos(0.78)) - x * x * 0.3 * apart,
        12 * (Math.sin(a) + Math.sin(0.78)) + x * t * 0.5,
      ];
    };
    const run = (from: number, to: number, radii: number[], paint: Paint) =>
      s.tube(
        radii.map((_, k) =>
          along(from + ((to - from) * k) / (radii.length - 1)),
        ),
        radii,
        paint,
        0.42,
        10,
      );
    run(0, 0.13, [0.62, 0.55, 0.74], 0xa8a23c);
    // Each part starts inside the one before it, which hides the seam.
    run(
      0.12,
      0.955,
      [0.6, 1.25, 1.6, 1.72, 1.74, 1.7, 1.55, 1.2, 0.6],
      i === 2 ? 0xe2b52b : 0xe9bf33,
    );
    run(0.95, 1, [0.7, 0.45, 0.05], 0x4a3a1e);
  }
  s.egg([0, 0.1, -0.2], [1.5, 0.8, 0.9], 0x7a6c2c, 0.7, 10);
}

/** A bunch of grapes that lies over an edge. The edge is at 0, 0, 0 and the
 * bunch hangs down on its +Z side. */
function grapes(s: Sculpt, paint: Paint) {
  const COUNT = 44;
  const spine = bend(
    [
      [0, 2.4, -6],
      [0, 2.4, -2.4],
      [0, 1.2, 1.4],
      [0, -2, 3.1],
      [0, -6.6, 3.3],
    ],
    12,
  );
  s.tube(
    bend([
      [0.6, 3.2, -8.4],
      [0, 3, -6],
      [0, 2.4, -2.4],
    ]),
    0.24,
    0x7a7a3c,
    0.7,
    6,
  );
  const rand = seedRandom(21);
  for (let i = 0; i < COUNT; i++) {
    const t = i / (COUNT - 1),
      a = i * 2.4;
    const [, y, z] = spine[Math.round(t * (spine.length - 1))]!;
    const out =
      2.7 * Math.min(1, 0.3 + t * 3, 1.5 - t * 1.25) * (0.8 + rand() * 0.25);
    // Round the way that the bunch runs, which turns from level to down.
    const down = Math.min(1, t * 1.6) * (Math.PI / 2);
    const lift = Math.sin(a) * out;
    const [up, ahead] = [y + lift * Math.cos(down), z + lift * Math.sin(down)];
    // None goes into the wood: inside, the bowl slopes down from its edge.
    const inside = up > -1.5 && ahead < 1.1;
    s.ball(
      [
        Math.cos(a) * out,
        inside ? Math.max(up, 1.1 + Math.min(0, ahead) * 0.8) : up,
        inside ? ahead : Math.max(ahead, 1.1),
      ],
      1.05 + rand() * 0.16,
      tint(paint, 0.85 + rand() * 0.35),
      0.32,
      9,
    );
  }
}

/** Fruit in a wide wooden bowl. */
export function fruitBowl(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 6],
      [0.5, 6.8],
      [2.2, 11.6],
      [5, 16],
      [7.8, 18.6],
      [8.3, 18.6],
      [8.3, 18],
      [5.4, 15],
      [2.8, 10.6],
      [1.5, 6],
      [1.4, 0],
    ],
    0x9a6b41,
    GRAIN_X,
    48,
  );
  const ring = (i: number, r: number, y: number): Point => {
    const a = (i / 8) * TAU + 0.2;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const PINK = 0xa8261f,
    PALE = 0x9fae3c;
  citrus(s, ring(0, 10.4, 6.8), [0.5, 0, -0.4]);
  apple(s, ring(1, 10.4, 6.6), [0.5, 0.4, 0.1], PINK);
  citrus(s, ring(2, 10.4, 6.8), [0.9, 0, 0.2]);
  apple(s, ring(3, 10.4, 6.6), [0.5, 2, 0.3], PALE);
  citrus(s, ring(4, 10.4, 6.8), [0.4, 0, 0.7]);
  apple(s, ring(5, 10.4, 6.6), [0.3, 0, 0.5], PINK);
  citrus(s, ring(6, 10.4, 6.8), [-0.5, 0, 0.3]);
  citrus(s, ring(7, 10.4, 6.8), [-0.6, 0, -0.3]);
  citrus(s, [0, 5.2, -0.8], [0.2, 0, 0.3]);
  // On top of those, with the bananas behind.
  apple(s, [3.9, 11.7, 3.6], [0.35, 1, -0.2], PINK);
  citrus(s, [-3.8, 12, 3.6], [0.7, 0, 0.3]);
  s.group([9, 12.7, -6.8], [0, -Math.PI / 2, 0], () => bananas(s));
  s.group([15.3, 8.3, 10.5], [0, 0.97, 0], () => grapes(s, 0x4b2440));
}

/** A jug 19 cm high, with its spout towards +X. */
function jug(s: Sculpt, paint: Paint, sides = 36) {
  const rings: Ring[] = [
    [0.6, 0.1, 0],
    [0, 4.6, 0],
    [0.5, 5.3, 0],
    [3.4, 6.7, 0],
    [7.4, 7.2, 0],
    [11.4, 5.9, 0],
    [14.6, 4.6, 0],
    [17, 4.8, 0.45],
    [19, 5.7, 1],
    [19.1, 5.4, 1],
    [17, 4.4, 0.45],
    [13.6, 4.2, 0],
    [11, 5.2, 0],
  ];
  sheet(
    s,
    sides,
    (rings.length - 1) * 3,
    (u, v) => {
      const a = u * TAU;
      const near = Math.atan2(Math.sin(a), Math.cos(a));
      const pour = smooth(rings, v, 2) * Math.exp(-(near ** 2) * 5);
      const r = smooth(rings, v, 1) + pour * 2.4;
      return [
        Math.cos(a) * r,
        smooth(rings, v, 0) + pour * 0.7,
        Math.sin(a) * r,
      ];
    },
    paint,
    GLAZE,
  );
  s.tube(
    bend([
      [-4.35, 16.2, 0],
      [-7.6, 17.4, 0],
      [-10.4, 14.6, 0],
      [-10, 9.6, 0],
      [-6.8, 6.4, 0],
    ]),
    0.8,
    paint,
    GLAZE,
    10,
  );
}

/** A jug of tulips. */
export function vase({ s }: Hands) {
  jug(s, 0xe9e7e0);
  s.cylinder([0, 13.4, 0], 4.3, 0.4, 0x4a5a44, 0, 0.3, 20);
  const rand = seedRandom(31);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + 0.5,
      out = i ? 5 + (i / 11) * 10.5 : 1,
      top = 40 - (i / 11) ** 1.6 * 11 + rand() * 1.5;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const stem = bend(
      [
        [-c * 1.6, 13, -d * 1.6],
        [c * 1.8, 19.4, d * 1.8],
        [c * out * 0.62, 19.4 + (top - 19.4) * 0.62, d * out * 0.62],
        [c * out, top, d * out],
      ],
      3,
    );
    s.tube(stem, 0.38, 0x7c9a4e, 0.5, 6);
    const paint = [0xc7323a, 0xe39aa6, 0xd9512f, 0xf0dfae][i % 4]!;
    s.group(stem.at(-1)!, [0.12 + out * 0.035, Math.atan2(c, d), 0], () =>
      tulip(s, paint, 0.92 + rand() * 0.2),
    );
  }
  // Broad leaves that come out of the water too.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.2;
    leaf(
      s,
      [Math.cos(a) * 1.4, 13.5, Math.sin(a) * 1.4],
      [Math.cos(a), 1.6 + rand() * 1.1, Math.sin(a)],
      19 + rand() * 7,
      1.9,
      i % 2 ? 0x6f8f56 : 0x5f8249,
    );
  }
}

function tulip(s: Sculpt, paint: Paint, size: number) {
  s.egg([0, 0.6, 0], [0.75, 1.1, 0.75], 0xc9b850, 0.6, 6);
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * TAU,
      out = (i % 2 ? 1 : 0.88) * size;
    sheet(
      s,
      4,
      5,
      (u, v) => {
        const a =
          turn + (u - 0.5) * 1.75 * Math.sin(Math.PI * (0.2 + 0.8 * v)) ** 0.62;
        const r =
          out *
          2.5 *
          Math.sin(Math.PI * (0.05 + (0.79 - (i % 2) * 0.05) * v)) ** 0.7;
        return [Math.cos(a) * r, v * 5.6 * size - 0.3, Math.sin(a) * r];
      },
      tint(paint, i % 2 ? 1 : 0.86),
      0.5,
    );
  }
}

/** Cereal, milk, jam and a mug of coffee. */
export function breakfast({ s, glass }: Hands) {
  s.group([12, 0, -6], [0, -0.22, 0], () => cerealBox(s));
  // Milk in a glass bottle, with a foil top.
  const neck = (r: number): Spot[] => [
    [0.06, 0],
    [0.06, r * 0.94],
    [0.4, r],
    [12.4, r],
    [14.6, r * 0.86],
    [17, r * 0.56],
    [19, r * 0.48],
  ];
  s.group([-5, 0, -7], zero, () => {
    glass.lathe(
      [-5, 0, -7],
      [...neck(4.3), [20.6, 2.1], [21, 2.4], [21.8, 2.4]],
      CLEAR,
      0.05,
      30,
    );
    s.lathe(zero, [...neck(4.05), [19, 0]], 0xfaf8f1, 0.3, 30);
    s.lathe(
      zero,
      [
        [20.9, 2.55],
        [21.9, 2.5],
        [22.3, 2.1],
        [22.1, 1.8],
        [22.1, 0],
      ],
      0xb9c7d4,
      METAL + 0.25,
      24,
    );
  });
  // Strawberry jam.
  s.group([-14.6, 0, 2], zero, () => {
    glass.lathe(
      [-14.6, 0, 2],
      [
        [0.06, 0],
        [0.06, 3.4],
        [0.5, 3.7],
        [6.8, 3.7],
        [7.6, 3.2],
        [8.2, 3.1],
      ],
      CLEAR,
      0.05,
      28,
    );
    s.lathe(
      zero,
      [
        [0.4, 0],
        [0.4, 3.2],
        [0.8, 3.5],
        [6.3, 3.5],
        [6.6, 0],
      ],
      0x7d101a,
      0.12,
      28,
    );
    s.lathe(
      zero,
      [
        [1.8, 3.76],
        [5.4, 3.76],
      ],
      PAPER,
      0.7,
      28,
    );
    s.group([0, 3.6, 3.7], zero, () => {
      cutout(s, disc(0, -0.2, 0.95, 14), 0.12, RED);
      cutout(s, patch(0, 0.85, 1, 0.5), 0.16, GREEN);
    });
    s.lathe(
      zero,
      [
        [7.8, 3.4],
        [7.8, 3.55],
        [9, 3.55],
        [9.3, 3.3],
        [9.3, 0],
      ],
      0xc9a24b,
      METAL + 0.25,
      32,
    );
  });
  s.group([0, 0, 7], [0, -0.5, 0], () => mug(s, 0x476a72));
}

function mug(s: Sculpt, paint: Paint) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 3.4],
      [0.6, 4],
      [9, 4.2],
      [9.3, 4.05],
      [9, 3.85],
      [7.6, 3.75],
    ],
    paint,
    GLAZE,
    32,
  );
  s.lathe(
    zero,
    [
      [7.7, 3.8],
      [7.7, 0],
    ],
    0x4a2a17,
    0.08,
    28,
  );
  s.tube(
    bend([
      [3.9, 7.6, 0],
      [6.2, 7.8, 0],
      [7.2, 5.6, 0],
      [6.2, 3, 0],
      [3.9, 2.2, 0],
    ]),
    0.6,
    paint,
    GLAZE,
    10,
  );
}

/** Its front shows a bowl of what's inside. */
function cerealBox(s: Sculpt) {
  const [W, H, D] = [19, 28.5, 6.4];
  const card = 0x2b6c8c,
    warm = 0xf0b437,
    loops = [0xd98b2b, 0xc96f22, 0xe3a24a];
  box(s, [0, H / 2, 0], [W, H, D], card, 0.12, 0.42);
  // It's open, with one flap up.
  s.group([0, H - 0.1, -D / 2 + 0.1], [0.5, 0, 0], () =>
    box(s, [0, 1.5, 0], [W - 0.4, 3, 0.12], 0xb9a98a, 0, 0.8),
  );
  box(s, [0, H + 0.03, 0.4], [W - 1, 0.1, D - 1.6], 0x6f6552, 0, 0.9);
  const loop = (x: number, y: number, z: number, r: number, k: number) => {
    cutout(s, disc(x, y, r, 14), z, loops[k % 3]!, 0.42);
    cutout(
      s,
      disc(x, y, r * 0.38, 8),
      z + 0.05,
      tint(loops[k % 3]!, 0.5),
      0.42,
    );
  };
  s.group([0, 0, D / 2], zero, () => {
    // A swoosh, where another box would have a name.
    cutout(
      s,
      [
        [-W / 2 + 0.2, 20],
        [W / 2 - 0.2, 22.6],
        [W / 2 - 0.2, 27.6],
        [-W / 2 + 0.2, 26],
      ],
      0.05,
      warm,
      0.42,
    );
    cutout(s, disc(0, 10.4, 7.6, 32), 0.05, 0x57a3bd, 0.42);
    cutout(
      s,
      Array.from({ length: 20 }, (_, i): Spot => {
        const a = (i / 19) * Math.PI;
        return [Math.cos(a) * 6.4, 10 + Math.sin(a) * 2.6];
      }),
      0.1,
      0xfaf6ea,
      0.42,
    );
    const rand = seedRandom(14);
    for (let i = 0; i < 11; i++) {
      const row = i > 5 ? 1 : 0;
      loop(
        -4.6 + (i % 6) * 1.85 + row * 0.9,
        10.6 + row * 1.5 + rand() * 0.4,
        // Those that overlap are at different heights.
        0.15 + row * 0.1 + (i % 2) * 0.05,
        1.05,
        i,
      );
    }
    cutout(
      s,
      Array.from({ length: 20 }, (_, i): Spot => {
        const a = Math.PI + (i / 19) * Math.PI;
        return [Math.cos(a) * 7, 10.2 + Math.sin(a) * 6];
      }),
      0.42,
      0xf4f2ea,
      0.42,
    );
    cutout(s, patch(0, 7.8, 11.6, 0.6), 0.47, RED, 0.42);
    for (const [x, y, k] of [
      [5.4, 16.4, 0],
      [-4.4, 17.2, 1],
      [0.6, 16, 2],
    ] as const)
      loop(x, y, 0.15, 1.3, k);
    cutout(s, disc(-6.4, 3.4, 1.9, 18), 0.5, warm, 0.42);
  });
  // The small print on both sides.
  for (const side of [-1, 1])
    s.group([(side * W) / 2, 0, 0], [0, (side * Math.PI) / 2, 0], () => {
      cutout(s, patch(0, 12, D - 1.2, 15), 0.05, 0xf4f2ea, 0.42);
      for (let i = 0; i < 9; i++)
        cutout(s, patch(0, 18 - i * 1.5, D - 2, 0.35), 0.1, 0x55606a, 0.42);
      cutout(s, patch(0, 24, D - 1.2, 4), 0.05, warm, 0.42);
    });
}

/** A cookbook that stands with its back towards +Z. Its middle is at `x`. */
function book(
  s: Sculpt,
  x: number,
  [thick, tall, deep]: Point,
  paint: Paint,
  band: Paint,
) {
  for (const side of [-1, 1])
    box(
      s,
      [x + side * (thick / 2 - 0.14), tall / 2, 0],
      [0.28, tall, deep],
      paint,
      0,
      0.5,
    );
  box(
    s,
    [x, tall / 2, -0.4],
    [thick - 0.5, tall - 0.8, deep - 1],
    PAPER,
    0,
    0.9,
  );
  box(s, [x, tall / 2, deep / 2 - 0.2], [thick, tall, 0.8], paint, 0.3, 0.5);
  cutout(
    s,
    patch(x, tall * 0.68, thick - 0.7, tall * 0.26),
    deep / 2 + 0.26,
    band,
    0.5,
  );
  cutout(
    s,
    patch(x, tall * 0.13, thick - 0.7, 1.2),
    deep / 2 + 0.26,
    band,
    0.5,
  );
}

/** An oak shelf with what's used every day. It's at least 90 cm wide, and the
 * bottom of its board is at 0. */
export function openShelf(hands: Hands, width = 100) {
  const { s, glass } = hands;
  s.group([0, 1.5, 0], zero, () => ledge(hands, width));
  const TOP = 3,
    MIDDLE = 9.4;
  // Small plates under two bowls.
  const plates = width * 0.36;
  for (let i = 0; i < 5; i++)
    plate(
      s,
      [plates, TOP + i * 0.95, MIDDLE],
      8.4,
      i % 3 ? CHINA : 0xb9c4c4,
      28,
    );
  for (const y of [4.5, 5.8])
    s.lathe(
      [plates, TOP + y, MIDDLE],
      [
        [0, 0],
        [0, 2.8],
        [1.4, 4.4],
        [4.6, 6.4],
        [4.8, 6.2],
        [1.8, 4],
        [0.9, 0],
      ],
      0x7f97a3,
      GLAZE,
      30,
    );
  s.group(
    [width * 0.2, TOP, MIDDLE],
    [0, 0.5, 0],
    () => jug(s, CHINA, 28),
    0.86,
  );
  // Cookbooks, the last of which leans on the rest.
  s.group([width * 0.1, TOP, 8.6], zero, () => {
    let x = 0;
    for (const [thick, tall, deep, paint, band] of [
      [3.2, 25, 16, CLAY, 0xf0e4cc],
      [2.2, 23, 15, 0x3f5d52, 0xd9c489],
      [2.8, 26, 16, 0xe4ddcc, RED],
      [1.8, 21, 14.6, YELLOW, 0x4a3a22],
      [3.4, 24, 15.6, NAVY, 0xe9e4d8],
      [2.4, 22.4, 15, 0x8a3a35, 0xe6c9a0],
    ] as const) {
      book(s, x - thick / 2, [thick, tall, deep], paint, band);
      x -= thick + 0.06;
    }
    s.group([x - 5.6, 0.3, 0], [0, 0, -0.2], () =>
      book(s, 1.1, [2.2, 23.4, 15], SAGE, CHINA),
    );
  });
  for (const [x, z] of [
    [-0.22, 6],
    [-0.27, 12.4],
  ] as const)
    tumbler(glass, [width * x, TOP, z], 3.3, 9.6);
  s.group([-width * 0.38, TOP, 11.8], zero, () => trailing(s, 5.6, 8.6, CLAY));
}

/** A round clock on the wall, 32 cm across. It's ten past ten. */
export function clock({ s, glass }: Hands) {
  s.group(zero, [Math.PI / 2, 0, 0], () => {
    s.lathe(
      zero,
      [
        [0, 15.2],
        [2.6, 16],
        [4, 16],
        [4.5, 15.7],
        [4.6, 15.2],
        [4.3, 14.8],
        [2.4, 14.6],
      ],
      BLACK,
      0.28,
      56,
    );
    s.lathe(
      zero,
      [
        [2.5, 14.7],
        [2.5, 0],
      ],
      0xf7f5ee,
      0.55,
      48,
    );
  });
  glass.group(zero, [Math.PI / 2, 0, 0], () =>
    glass.lathe(
      zero,
      [
        [4.2, 14.9],
        [4.5, 9],
        [4.6, 0],
      ],
      CLEAR,
      0.02,
      40,
    ),
  );
  for (let i = 0; i < 60; i++)
    s.group(zero, [0, 0, (i / 60) * TAU], () =>
      cutout(
        s,
        i % 5 ? patch(0, 13.5, 0.22, 0.9) : patch(0, 12.6, 0.75, 2.7),
        2.65,
        BLACK,
      ),
    );
  // Turning this way goes clockwise for someone who looks at it.
  const hand = (turn: number, long: number, wide: number, z: number) =>
    s.group([0, 0, z], [0, 0, turn * TAU], () =>
      box(s, [0, long / 2 - 1.4, 0], [wide, long + 2.8, 0.24], BLACK, 0.1, 0.4),
    );
  hand((10 + 1 / 6) / 12, 7.8, 0.95, 3);
  hand(1 / 6, 11.8, 0.7, 3.3);
  s.group([0, 0, 3.6], [0, 0, 0.62 * TAU], () =>
    box(s, [0, 4, 0], [0.22, 16, 0.14], RED, 0, 0.4),
  );
  s.group([0, 0, 3.4], [Math.PI / 2, 0, 0], () =>
    s.cylinder(zero, 0.85, 1.1, RED, 0.2, 0.35, 16),
  );
}

/** A cork board, 60 by 45 cm, drawn round its middle. */
export function pinboard(s: Sculpt) {
  box(s, [0, 0, 0.8], [57, 42, 1.2], 0xb58657, 0, 0.9);
  for (const side of [-1, 1]) {
    box(s, [0, side * 21.4, 1.1], [60, 2.2, 2.2], OAK, 0.3, GRAIN_X);
    box(s, [side * 28.9, 0, 1.1], [2.2, 40.6, 2.2], OAK, 0.3, GRAIN_Y);
  }
  const rand = seedRandom(8);
  for (let i = 0; i < 260; i++) {
    const [x, y] = [(rand() - 0.5) * 55, (rand() - 0.5) * 40];
    const [r, turn] = [0.12 + rand() * 0.24, rand() * TAU];
    cutout(
      s,
      [0, 1.9, 3.1, 4.6].map((a) => [
        x + Math.cos(a + turn) * r * 1.4,
        y + Math.sin(a + turn) * r,
      ]),
      1.46,
      rand() > 0.35 ? 0x9a6f45 : 0xc99e6c,
      0.9,
    );
  }
  const FRONT = 1.56;
  const pin = (x: number, y: number, paint: Paint) => {
    s.ball([x, y, FRONT + 1.1], 0.62, paint, 0.25, 10);
    s.tube(
      [
        [x, y, FRONT],
        [x, y, FRONT + 0.8],
      ],
      0.3,
      paint,
      0.25,
      6,
    );
  };
  // This month, under a picture.
  hung(s, [16.6, 17.4, FRONT], 0, [18, 27], 0xfbfaf5, () => {
    scenery(s, 0, -6.6, 16.6, 11, false);
    for (let i = 0; i < 12; i++)
      s.tube(
        [
          [-7.7 + i * 1.4, -0.7, 0.05],
          [-7.7 + i * 1.4, 0, 0.35],
          [-7.7 + i * 1.4, 0.35, 0],
        ],
        0.12,
        0x8a8d90,
        METAL + 0.3,
        5,
      );
    cutout(s, patch(0, -13.6, 16.6, 1.3), 0.1, CLAY);
    for (let i = 0; i < 31; i++) {
      const day = i + 2,
        weekend = day % 7 > 4;
      // The week starts on the left, which is +X.
      cutout(
        s,
        patch(7.2 - (day % 7) * 2.4, -15.8 - Math.floor(day / 7) * 2.2, 2, 1.8),
        0.1,
        weekend ? 0xeed3c6 : 0xe4e6e4,
      );
    }
    s.tube(
      disc(0, -20.2, 1.5, 14).map(([x, y], i): Point => [x + i * 0.03, y, 0.2]),
      0.13,
      RED,
      0.6,
      5,
    );
  });
  pin(16.6, 17, RED);
  const photo = (at: Spot, turn: number, draw: () => void) => {
    hung(s, [...at, FRONT], turn, [10, 11.6], 0xfdfcf9, draw);
    pin(at[0], at[1] - 0.8, 0x2f6f9e);
  };
  photo([-2, 17.6], 0.06, () => portrait(s, -4.8, 8.6, 8.2));
  photo([-1, 2.4], -0.08, () => scenery(s, 0, -4.8, 8.6, 8.2, true));
  photo([-14.6, 18], -0.05, () => scenery(s, 0, -4.8, 8.6, 8.2, false));
  const note = (at: Spot, turn: number, paint: Paint, lines: number) => {
    hung(s, [...at, FRONT], turn, [7.4, 7.4], paint, () => {
      for (let i = 0; i < lines; i++)
        cutout(
          s,
          patch(0.5 - (i % 2) * 0.4, -2.4 - i * 1.3, 5 - (i % 2) * 0.8, 0.22),
          0.1,
          0x4a4a55,
        );
    });
    pin(at[0], at[1] - 0.7, YELLOW);
  };
  note([-13.4, 3.6], 0.05, 0xf3df7c, 3);
  note([-22.4, 1.2], -0.07, 0xe9a9a4, 2);
  note([-23.4, 15.8], 0.08, 0xa9cbb0, 3);
  // A shopping receipt, longer than anything else.
  hung(s, [-14.6, -7, FRONT], 0.03, [5.4, 12], 0xfdfdfb, () => {
    for (let i = 0; i < 7; i++) {
      cutout(s, patch(1, -1.8 - i * 1.3, 2.4, 0.2), 0.1, 0x6a6d70);
      cutout(s, patch(-1.8, -1.8 - i * 1.3, 0.9, 0.2), 0.1, 0x6a6d70);
    }
  });
  pin(-14.6, -7.6, 0x4c8a4a);
}

/** A steel bin with a lid and a pedal, 40 by 30 cm and 65 cm high. */
export function pedalBin(s: Sculpt) {
  const SQUARE = 5,
    SIDES = 48;
  turned(
    s,
    [
      [0, 18.8, 13.8],
      [0.4, 19.4, 14.4],
      [3.4, 19.4, 14.4],
      [3.4, 20, 15],
    ],
    BLACK,
    0.5,
    SQUARE,
    SIDES,
  );
  turned(
    s,
    [
      [3.4, 20, 15],
      [3.5, 20, 15],
      [56.5, 20, 15],
      [56.6, 20, 15],
      [57, 19.6, 14.6],
    ],
    STEEL,
    BRUSHED,
    SQUARE,
    SIDES,
  );
  turned(
    s,
    [
      [57, 19.4, 14.4],
      [58.6, 19.4, 14.4],
    ],
    BLACK,
    0.6,
    SQUARE,
    SIDES,
  );
  turned(
    s,
    [
      [58.6, 19.4, 14.4],
      [58.6, 20, 15],
      [58.6, 20, 15],
      [62, 20, 15],
      [62.7, 19.8, 14.8],
      [63.4, 19.1, 14.1],
      [64.3, 16.4, 11.6],
      [64.8, 11, 7.6],
      [65, 4, 3],
      [65, 0, 0],
    ],
    STEEL,
    METAL + 0.22,
    SQUARE,
    SIDES,
  );
  // The hinge, and the pedal that lifts the lid.
  box(s, [0, 57.6, -15.4], [16, 5.6, 1.8], BLACK, 0.5, 0.5);
  box(s, [0, 2, 14.2], [15, 3, 1], 0x0c0c0d, 0.3, 0.7);
  box(s, [0, 1.9, 17.4], [13, 1, 6], CHROME, 0.4, BRUSHED);
  for (let i = 0; i < 5; i++)
    box(s, [-4.4 + i * 2.2, 2.45, 18], [1.1, 0.3, 3.8], BLACK, 0.1, 0.8);
}

/** From the market: oranges, carrots, lettuce and peppers. */
export function crate(s: Sculpt) {
  const [W, D, H] = [45, 32, 21];
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      box(
        s,
        [x * (W / 2 - 2.3), H / 2 + 0.6, z * (D / 2 - 2.3)],
        [2.6, H + 1.2, 2.6],
        tint(PINE, 0.92),
        0.2,
        GRAIN_Y,
      );
  const rand = seedRandom(4);
  for (let i = 0; i < 3; i++) {
    const y = 3.6 + i * 7.1;
    for (const side of [-1, 1]) {
      box(
        s,
        [0, y, side * (D / 2 - 0.5)],
        [W, 6, 1],
        tint(PINE, 0.94 + rand() * 0.12),
        0.15,
        GRAIN_X,
      );
      box(
        s,
        [side * (W / 2 - 0.5), y, 0],
        [1, 6, D - 2],
        tint(PINE, 0.94 + rand() * 0.12),
        0.15,
        GRAIN_Z,
      );
      if (i === 2)
        s.group([(side * W) / 2, y, 0], [0, (side * Math.PI) / 2, 0], () =>
          cutout(
            s,
            disc(0, 0, 1.2, 20).map(([x, up]) => [x + Math.sign(x) * 3.4, up]),
            0.06,
            0x2a1d12,
          ),
        );
    }
  }
  for (let i = 0; i < 4; i++)
    box(s, [0, 0.5, -11.4 + i * 7.6], [W - 2, 1, 6.6], PINE, 0, GRAIN_X);
  // Crumpled paper under everything. You can't look through between the boards.
  box(s, [0, 9.9, 0], [W - 2.2, 9.8, D - 2.2], 0x8a6d48, 0, 0.9);
  sheet(
    s,
    16,
    12,
    (u, v) => [
      (u - 0.5) * (W - 2.2),
      15.7 +
        0.4 * Math.sin(u * 23 + v * 9) +
        0.3 * Math.sin(v * 27 - u * 11 + 2 * Math.sin(u * 14)),
      (v - 0.5) * (D - 2.2),
    ],
    0xb39267,
    0.9,
  );

  for (let i = 0; i < 9; i++)
    citrus(
      s,
      [18 - (i % 3) * 7.6, 17.6, -9.6 + Math.floor(i / 3) * 7.8],
      [rand(), 0, rand() - 0.5],
    );
  // Each of these lies between four of the others.
  for (const [x, z] of [
    [14.2, -5.7],
    [14.2, 2.1],
    [6.6, -5.7],
  ] as const)
    citrus(s, [x, 22.8, z], [rand() - 0.3, 0, rand() - 0.5]);
  s.group([-12, 16.4, -5.2], [0.12, 0, 0.1], () => lettuce(s), 1.12);
  // A courgette between them.
  s.tube(
    [
      [-2.9, 17, -13],
      ...bend(
        [
          [-2.9, 17, -12.6],
          [-2.3, 17.1, -4],
          [-3.2, 17.3, 4.8],
        ],
        4,
      ),
      [-3.3, 17.3, 5.3],
      [-3.4, 17.4, 6.8],
      [-3.4, 17.4, 6.9],
    ],
    [0.6, 1.3, 1.9, 2.1, 2.2, 2.2, 2.2, 2.1, 1.9, 1.5, 0.95, 0.8, 0.05],
    0x2f5a2c,
    0.3,
    14,
  );
  pepper(s, [-17.6, 18.4, 7.4], [0.9, 0.3, 0.5], RED);
  pepper(s, [-9.4, 18, 7], [1.2, -0.6, 0], YELLOW);
  // A bunch of carrots, whose tips lie on the edge.
  s.group([3.4, 22.4, 10.4], [0, 0.35, 0], () => {
    for (let i = 0; i < 6; i++) {
      const [y, z] = i > 3 ? [2, i * 2.1 - 9.9] : [0, i * 2.1 - 3.1];
      const at = -5 + rand() * 1.5;
      s.tube(
        [
          ...bend(
            [
              [at - 9 - rand() * 2, y - 0.5, z * 1.1],
              [at - 4, y - 0.2, z * 1.1],
              [at + 3, y, z],
            ],
            4,
          ),
          [at + 3.6, y, z],
        ],
        [0.1, 0.35, 0.55, 0.72, 0.87, 1, 1.1, 1.17, 1.15, 0.6],
        i % 2 ? 0xe07a26 : 0xd66c1d,
        0.55,
        10,
      );
      for (let k = 0; k < 6; k++)
        leaf(
          s,
          [at + 3.3, y, z + (k - 2.5) * 0.15],
          [1, 0.2 + rand() * 0.6, (rand() - 0.5) * 0.9],
          8 + rand() * 6,
          0.6,
          k % 2 ? 0x4f8a34 : 0x67a045,
        );
    }
  });
}

/** Ruffled leaves round a heart. Each bends upwards from the stalk. */
function lettuce(s: Sculpt) {
  const LEAVES = 16;
  for (let i = 0; i < LEAVES; i++) {
    const t = i / (LEAVES - 1),
      turn = i * 2.4;
    const from = 0.95 - t * 0.85,
      bent = 1.5 - t * 0.75,
      long = 6.2 + t * 3.4;
    sheet(
      s,
      10,
      5,
      (u, v) => {
        const across = 1 - u * 2,
          steep = from + bent * v;
        const wide =
          (3 + t * 2.2) * Math.sin(Math.PI * (0.1 + 0.74 * v)) ** 0.6;
        const up =
          0.32 * wide * across ** 2 +
          0.75 * v * v * Math.sin(across * 8.5 + v * 5 + i);
        const out =
          0.5 +
          (long / bent) * (Math.sin(steep) - Math.sin(from)) -
          Math.sin(steep) * up;
        const high =
          (long / bent) * (Math.cos(from) - Math.cos(steep)) +
          Math.cos(steep) * up;
        const [c, d] = [Math.cos(turn), Math.sin(turn)];
        return [c * out - d * across * wide, high, d * out + c * across * wide];
      },
      mix(0xc6d687, 0x5f9540, t),
      LEAF,
    );
  }
}

function pepper(s: Sculpt, at: Point, tilt: Point, paint: Paint) {
  s.group(at, tilt, () => {
    const rings: Ring[] = [
      [-4.4, 0.05, 0],
      [-4.8, 1.8, 0],
      [-3.4, 3, 0],
      [0, 3.7, 0],
      [3, 4, 0],
      [4.4, 3.1, 0],
      [4.2, 1.4, 0],
      [3.5, 0.3, 0],
    ];
    sheet(
      s,
      20,
      (rings.length - 1) * 2,
      (u, v) => {
        const a = u * TAU,
          r = smooth(rings, v, 1) * (1 + 0.09 * Math.cos(a * 4));
        return [Math.cos(a) * r, smooth(rings, v, 0), Math.sin(a) * r];
      },
      paint,
      0.16,
    );
    s.tube(
      [
        ...bend(
          [
            [0, 3.4, 0],
            [0.1, 4.8, 0],
            [0.9, 6.4, 0],
          ],
          3,
        ),
        [0.95, 6.5, 0],
      ],
      [0.9, 0.6, 0.5, 0.5, 0.5, 0.55, 0.6, 0.05],
      GREEN,
      0.5,
      8,
    );
  });
}

const CRADLE = 3.9;
/** A bar along X with a hollow for each bottle. */
function cradles(s: Sculpt, y: number, z: number, at: number[], half: number) {
  const DEEP = 1.8,
    TALL = 4,
    STEPS = 8;
  const edge: Spot[] = [[-half, TALL]];
  for (const x of at)
    for (let i = 0; i <= STEPS; i++) {
      // How far round the bottle goes until the bar's top.
      const a = -1.26 + (i / STEPS) * 2.52;
      edge.push([x + Math.sin(a) * CRADLE, 5.2 - Math.cos(a) * CRADLE]);
    }
  edge.push([half, TALL]);
  for (const side of [-1, 1]) {
    const first = s.size;
    edge.forEach(([x, up], i) => {
      s.vertex([x, y, z + side * DEEP * 0.5], [0, 0, side], OAK, GRAIN_X);
      s.vertex([x, y + up, z + side * DEEP * 0.5], [0, 0, side], OAK, GRAIN_X);
      const k = first + i * 2;
      if (i) s.join(k - 2, k, k + 1, k - 1);
    });
  }
  for (let i = 1; i < edge.length; i++) {
    const [[x, up], [to, on]] = [edge[i - 1]!, edge[i]!];
    s.quad(
      [x, y + up, z - DEEP / 2],
      [to, y + on, z - DEEP / 2],
      [to, y + on, z + DEEP / 2],
      [x, y + up, z + DEEP / 2],
      [up - on, to - x, 0],
      OAK,
      GRAIN_X,
    );
  }
  s.quad(
    [-half, y, z - DEEP / 2],
    [half, y, z - DEEP / 2],
    [half, y, z + DEEP / 2],
    [-half, y, z + DEEP / 2],
    [0, -1, 0],
    OAK,
    GRAIN_X,
  );
}

/** Six bottles that lie with their necks towards +Z. */
export function wineRack({ s }: Hands) {
  const PITCH = 11,
    HALF = 17.2,
    [BACK, FRONT] = [-11, 1.6];
  const at = [-PITCH, 0, PITCH];
  for (const x of [-HALF - 1, HALF + 1]) {
    for (const z of [BACK, FRONT])
      box(s, [x, 13, z], [2, 26, 2.6], OAK, 0.25, GRAIN_Y);
    for (const y of [5, 17, 24.6])
      box(
        s,
        [x, y, (BACK + FRONT) / 2],
        [1.4, 2.2, FRONT - BACK - 2],
        OAK,
        0.15,
        GRAIN_Z,
      );
  }
  for (const y of [3, 15])
    for (const z of [BACK, FRONT]) cradles(s, y, z, at, HALF);
  for (const z of [BACK, FRONT])
    box(s, [0, 24.6, z], [HALF * 2, 2, 1.6], OAK, 0.2, GRAIN_X);
  const DARK = 0x182313;
  for (const [i, [glass, foil, label]] of (
    [
      [DARK, 0x6e1a22, 0xf0e8d6],
      [0x6f7a3a, 0xb99a55, 0xf6f3ea],
      [DARK, 0x23262b, 0xe5d3b0],
      [DARK, 0xb99a55, 0xf0e8d6],
      [DARK, 0x6e1a22, 0x2c2a2a],
      [0x6f7a3a, 0x3f6b4a, 0xf6f3ea],
    ] as const
  ).entries())
    s.group(
      [at[i % 3]!, (i < 3 ? 3 : 15) + 5.2, -14.4],
      [Math.PI / 2, 0, 0],
      () => {
        s.lathe(
          zero,
          [
            [1, 0],
            [0.2, 2.4],
            [0, 3.1],
            [0.5, 3.6],
            [18.4, 3.65],
            [20.6, 3.1],
            [22.8, 1.8],
            [24, 1.45],
            [27.6, 1.35],
          ],
          glass,
          0.05,
          22,
        );
        s.lathe(
          zero,
          [
            [25.2, 1.5],
            [29.4, 1.42],
            [29.4, 1.62],
            [30.4, 1.62],
            [30.6, 1.4],
            [30.6, 0],
          ],
          foil,
          METAL + 0.35,
          18,
        );
        s.lathe(
          zero,
          [
            [6, 3.7],
            [14.4, 3.7],
          ],
          label,
          0.7,
          22,
        );
      },
    );
}

/** A broom, and a dustpan next to it. Both lean on the wall. */
export function broom(s: Sculpt) {
  const TILT = 0.17,
    OUT = 24,
    LONG = 133;
  /** `up` along the broom and `out` of its front. */
  const on = (x: number, up: number, out: number): Point => [
    x,
    up * Math.cos(TILT) + out * Math.sin(TILT),
    OUT - up * Math.sin(TILT) + out * Math.cos(TILT),
  ];
  s.group([-14, 0, 0], zero, () => {
    s.tube([on(0, 17, 0), on(0, LONG, 0)], 1.15, PINE, GRAIN_Y, 14);
    s.tube([on(0, LONG - 9, 0), on(0, LONG, 0)], 1.22, SAGE, 0.4, 14);
    s.ball(on(0, LONG, 0), 1.22, SAGE, 0.4, 12);
    s.tube(
      [on(0, 17, 0), on(0, 25, 0), on(0, 25.1, 0)],
      [1.9, 1.5, 1.1],
      SAGE,
      0.4,
      16,
    );
    s.group([0, 0, OUT], [-TILT, 0, 0], () =>
      box(s, [0, 15.6, 0], [33, 3.4, 5], SAGE, 1.1, 0.4),
    );
    // Many thin bristles side by side, which spread out on the floor.
    const rand = seedRandom(6);
    const row = ([x, out]: Spot, [dx, dout]: Spot, count: number) => {
      for (let i = 0; i < count; i++) {
        const paint = tint(0xc9a867, 0.72 + rand() * 0.4);
        // Neighbours end in front of each other, so where they cross one covers
        // the other.
        const layer = i % 2 ? 0.15 : -0.15,
          stray = (rand() - 0.5) * 0.45,
          short = rand() * 0.8;
        const first = s.size;
        for (const side of [0, 1]) {
          const t = (i + side) / count,
            // Each is round, which its light shows.
            lean = side ? 0.8 : -0.8;
          const [a, b] = [x + dx * t, out + dout * t];
          const [end, , far] = on(a * 17.2, 0, b * 3.4);
          for (const p of [
            on(a * 15.8, 14.2, b * 2.1),
            on(a * 16.2, 7, b * 2.6),
            [
              end + dx * stray + dout * layer,
              short,
              far + dout * stray - dx * layer,
            ] as Point,
          ])
            s.vertex(p, [dx * lean + dout, 0.1, dout * lean - dx], paint, 0.85);
        }
        for (const k of [first, first + 1]) s.join(k, k + 3, k + 4, k + 1);
      }
    };
    row([1, 1], [-2, 0], 76);
    row([-1, -1], [2, 0], 76);
    row([-1, 1], [0, -2], 13);
    row([1, -1], [0, 2], 13);
  });
  // The pan stands on its lip, with its hollow side out.
  s.group([20, 0.4, 11.2], [-0.24, 0, 0], () => {
    const [WIDE, LOW] = [14, 24];
    box(s, [0, LOW / 2, 0], [WIDE * 2, LOW, 0.4], SAGE, 0.15, 0.35);
    // Its sides get higher towards the handle.
    for (const side of [-1, 1])
      for (const face of [-1, 1]) {
        const x = side * WIDE + face * 0.2;
        s.quad(
          [x, 0, 0],
          [x, 0, 1.4],
          [x, LOW, 6.6],
          [x, LOW, 0],
          [face, 0, 0],
          SAGE,
          0.35,
        );
        if (face > 0)
          s.quad(
            [x, 0, 1.4],
            [x, LOW, 6.6],
            [x - 0.4, LOW, 6.6],
            [x - 0.4, 0, 1.4],
            [0, -0.2, 1],
            SAGE,
            0.35,
          );
      }
    box(s, [0, LOW, 3.3], [WIDE * 2 + 1, 0.5, 6.8], SAGE, 0.2, 0.35);
    box(s, [0, 0.1, 0.1], [WIDE * 2, 0.8, 0.5], BLACK, 0.2, 0.7);
    s.tube(
      bend(
        [
          [0, LOW, 3],
          [0, LOW + 4, 2.6],
          [0, LOW + 13, 0.4],
          [0, LOW + 17, 0],
        ],
        3,
      ),
      [1.5, 1.1, 1, 1, 1.15, 1.3, 1.35, 1.3, 1.25, 1.15],
      SAGE,
      0.35,
      12,
    );
    s.ball([0, LOW + 17, 0], 1.15, SAGE, 0.35, 12);
  });
}

/** A flat woven rug with a fringe at both ends. Its stripes run across it. */
export function runner(s: Sculpt, width: number, length: number) {
  const HIGH = 0.6,
    WOOL = 0xe0d6c0;
  /** From an end to the middle, in centimetres. The rest is plain. */
  const stripes: [number, Paint][] = [
    [4, WOOL],
    [2.6, NAVY],
    [1.2, WOOL],
    [5, CLAY],
    [1.2, WOOL],
    [1.2, NAVY],
    [1.2, WOOL],
    [1.2, NAVY],
    [7, WOOL],
    [1.6, SAGE],
    [1.6, WOOL],
    [1.6, SAGE],
    [9, WOOL],
    [1.2, CLAY],
    [1.2, WOOL],
    [3, NAVY],
    [1.2, WOOL],
    [1.2, CLAY],
    [9, WOOL],
  ];
  let from = length / 2;
  for (let i = 0; from > 0.01; i++) {
    const [size, paint] = stripes[i % stripes.length]!;
    const to = Math.max(0, from - size);
    for (const side of [-1, 1])
      box(
        s,
        [0, HIGH / 2, (side * (from + to)) / 2],
        [width, HIGH, from - to],
        paint,
        0,
        CLOTH,
      );
    from = to;
  }
  const rand = seedRandom(2);
  const knots = Math.round(width / 1.7);
  for (const side of [-1, 1])
    for (let i = 0; i < knots; i++) {
      const x = ((i + 0.5) / knots - 0.5) * (width - 0.6),
        end = (side * length) / 2;
      s.tube(
        [
          [x, 0.34, end - side * 0.2],
          [x, 0.32, end + side * 1.2],
          [x + (rand() - 0.5) * 1.1, 0.2, end + side * (3.4 + rand() * 0.8)],
        ],
        [0.24, 0.32, 0.2],
        WOOL,
        CLOTH,
        5,
      );
    }
}

/** Water and dinner, on a mat. */
export function petBowls(s: Sculpt) {
  turned(
    s,
    [
      [0, 23.6, 13.6],
      [0.5, 24, 14],
      [0.9, 23.6, 13.6],
      [0.9, 22.8, 12.8],
      [0.6, 22.4, 12.4],
      [0.6, 0, 0],
    ],
    0x5c6870,
    0.75,
    8,
    56,
  );
  for (const x of [-10.8, 10.8]) {
    s.lathe(
      [x, 0.6, 0],
      [
        [0, 0],
        [0, 9],
        [0.3, 9.2],
        [1.1, 9.1],
        [1.1, 8.9],
      ],
      BLACK,
      0.7,
      40,
    );
    s.lathe(
      [x, 0.6, 0],
      [
        [0.8, 8.9],
        [4.8, 7.8],
        [5.3, 7.9],
        [5.5, 7.7],
        [5.3, 7.4],
        [2.6, 6.4],
        [1.4, 4.8],
        [1.2, 0],
      ],
      CHROME,
      METAL + 0.22,
      40,
    );
  }
  s.lathe(
    [10.8, 4.8, 0],
    [
      [0, 7],
      [0, 0],
    ],
    0x8fa6ab,
    WATER,
    40,
  );
  const rand = seedRandom(15);
  s.lathe(
    [-10.8, 0, 0],
    [
      [4, 6.7],
      [4.6, 4],
      [4.8, 0],
    ],
    0x6b4426,
    0.9,
    20,
  );
  for (let i = 0; i < 52; i++) {
    const r = 6.2 * Math.sqrt(i / 52),
      a = i * 2.4;
    s.group(
      [-10.8 + Math.cos(a) * r, 5 - (r / 6.2) ** 2 * 0.7, Math.sin(a) * r],
      [rand() * 3, rand() * 3, rand() * 3],
      () =>
        s.egg(
          zero,
          [0.95, 0.55, 0.8],
          tint(0x96612f, 0.75 + rand() * 0.5),
          0.8,
          6,
        ),
    );
  }
}

/** Two steps, for what's on the top shelf. The lower one is at +Z. */
export function stepStool(s: Sculpt) {
  const [HALF, THICK] = [18.4, 2.2];
  // One board on each side, cut into two steps and two feet.
  for (const x of [-HALF, HALF])
    for (const [y, h, z, d] of [
      [28.6, 19.6, -9, 20],
      [12.9, 11.8, 0, 38],
      [3.5, 7, -15.5, 7],
      [3.5, 7, 15.5, 7],
    ] as const)
      box(s, [x, y, z], [THICK, h, d], SAGE, 0, 0.45);
  for (const [y, z] of [
    [39.4, -8.6],
    [19.8, 10.6],
  ] as const) {
    box(s, [0, y, z], [42, 2.2, 21], OAK, 0.6, GRAIN_X);
  }
  box(s, [0, 33.6, -17.6], [HALF * 2 - THICK, 8, 1.8], SAGE, 0.2, 0.45);
  box(s, [0, 12.8, -17.6], [HALF * 2 - THICK, 7, 1.8], SAGE, 0.2, 0.45);
  box(s, [0, 29.4, 0.2], [HALF * 2 - THICK, 18.2, 1.4], SAGE, 0, 0.45);
  // A slot to carry it by.
  s.group([0, 40.5, -8.6], [-Math.PI / 2, 0, 0], () =>
    cutout(
      s,
      disc(0, 0, 1.4, 20).map(([x, y]) => [x + Math.sign(x) * 4, y]),
      0.08,
      0x2a1d12,
    ),
  );
}

import { TAU, tint, type Paint, type Point, type Sculpt } from "../sculpt";
import type { Hands } from "../kit/plan";
import { bend, box, cast, sheet, smooth, zero, type Ring } from "../kit/shapes";
import { GLOW, METAL, WOOD } from "../kit/surface";

// Everything for cooking, in centimetres. Each thing stands on 0, 0. What has a
// front shows it to +Z, and handles and spouts point along X. Whoever looks at a
// front has +X on their left.

const STEEL = 0xc6c9cb;
const POLISHED = METAL + 0.09;
const BRUSHED = METAL + 0.28;
const ALUMINIUM = 0xb4b7b9;
const IRON = 0x242526;
const BLACK = 0x1b1b1c;
/** Black glass, and what's behind it. */
const SMOKED = 0x101315;
const BRASS = 0xb08d57;
const BEECH = 0xc39561;
const GRAIN_X = WOOD + 0.1;
const CREAM = 0xeee3c9;
const ENAMEL = 0.1;
const PETROL = 0x2b6470;
const FLAME = 0xb23a1e;
const MINT = 0x9fc0ae;
const DISPLAY = 0x9fe3ff;

/** A bar with worn upper edges. Its path is in the middle of its underside, and
 * never runs straight up. */
function bar(
  s: Sculpt,
  path: Point[],
  wide: number,
  high: number,
  paint: Paint,
  finish: number,
) {
  const w = wide / 2,
    c = Math.min(wide, high) * 0.25;
  const edge: [number, number][] = [
    [-w, 0],
    [-w, high - c],
    [c - w, high],
    [w - c, high],
    [w, high - c],
    [w, 0],
  ];
  const last = path.length - 1;
  const cuts = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)]!,
      b = path[Math.min(last, i + 1)]!;
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2];
    const flat = Math.hypot(x, z),
      long = Math.hypot(flat, y);
    const turn = (right: number, up: number): Point => [
      (-z * right - (x * y * up) / long) / flat,
      (flat * up) / long,
      (x * right - (z * y * up) / long) / flat,
    ];
    return {
      ahead: [x, y, z] as Point,
      turn,
      at: (k: number) =>
        turn(...edge[k % 6]!).map((v, n) => v + p[n]!) as Point,
    };
  });
  for (let k = 0; k < 6; k++) {
    const [a, b] = edge[k]!,
      [c, d] = edge[(k + 1) % 6]!;
    cuts.forEach((cut, i) => {
      const first = s.size,
        n = cut.turn(b - d, c - a);
      s.vertex(cut.at(k), n, paint, finish);
      s.vertex(cut.at(k + 1), n, paint, finish);
      if (i) s.join(first - 2, first - 1, first + 1, first);
    });
  }
  for (const [cut, way] of [
    [cuts[0]!, -1],
    [cuts[last]!, 1],
  ] as const) {
    const first = s.size;
    const n = cut.ahead.map((v) => v * way) as Point;
    for (let k = 0; k < 6; k++) s.vertex(cut.at(k), n, paint, finish);
    s.join(first, first + 1, first + 4, first + 5);
    s.join(first + 1, first + 2, first + 3, first + 4);
  }
}

/** Once around a level rectangle with round corners, from the middle of a side.
 * It reaches `a` along X and `b` along Z. */
function around(at: Point, a: number, b: number, r: number) {
  const [x, y, z] = at;
  const path: Point[] = [[x, y, z - b]];
  for (const [side, end, turn] of [
    [1, -1, -1],
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
  ] as const)
    for (let i = 0; i <= 3; i++) {
      const angle = ((turn + i / 3) * Math.PI) / 2;
      path.push([
        x + side * (a - r) + Math.cos(angle) * r,
        y,
        z + end * (b - r) + Math.sin(angle) * r,
      ]);
    }
  return [...path, path[0]!];
}

/** A tube with closed ends. */
function rod(
  s: Sculpt,
  path: Point[],
  r: number,
  paint: Paint,
  finish: number,
  sides: number,
) {
  const last = path.length - 1;
  s.tube(
    path,
    path.map((_, i) => (i % last ? r : 0.02)),
    paint,
    finish,
    sides,
  );
}

/** A door of black glass with a window in it, its front at Z `front`. Both
 * outlines are left, right, low and high. */
function glassDoor(
  { s, glass }: Hands,
  front: number,
  [left, right, low, high]: [number, number, number, number],
  [from, to, sill, top]: [number, number, number, number],
) {
  for (const [a, b, c, d] of [
    [left, from, low, high],
    [to, right, low, high],
    [from, to, low, sill],
    [from, to, top, high],
  ] as const)
    box(
      s,
      [(a + b) / 2, (c + d) / 2, front - 1.3],
      [b - a, d - c, 2.6],
      SMOKED,
      0,
      0.05,
    );
  glass.quad(
    [from, sill, front - 0.2],
    [to, sill, front - 0.2],
    [to, top, front - 0.2],
    [from, top, front - 0.2],
    [0, 0, 1],
    0x15120f,
    0.14,
  );
}

/** Like `cast`, but lying along X. The rings hold where they are, half their
 * height, half their depth and how high their middle is. */
function loft(
  s: Sculpt,
  rings: Ring[],
  paint: Paint,
  finish: number,
  square = 2,
  sides = 32,
) {
  const power = 2 / square;
  const round = (x: number) => Math.sign(x) * Math.abs(x) ** power;
  sheet(
    s,
    sides,
    (rings.length - 1) * 3,
    (u, v) => [
      smooth(rings, v, 0),
      smooth(rings, v, 3) + smooth(rings, v, 1) * round(Math.sin(u * TAU)),
      smooth(rings, v, 2) * round(Math.cos(u * TAU)),
    ],
    paint,
    finish,
  );
}

/** A lathe whose sides are flat. One of them faces +X. */
function facets(
  s: Sculpt,
  profile: [number, number][],
  paint: Paint,
  finish: number,
  sides = 8,
) {
  // The middle of a flat side is nearer than its corners.
  const out = 1 / Math.cos(Math.PI / sides);
  for (let i = 0; i < sides; i++) {
    const at = (h: number, r: number, turn: number): Point => {
      const a = ((i + turn - 0.5) / sides) * TAU;
      return [Math.cos(a) * r * out, h, Math.sin(a) * r * out];
    };
    for (let j = 1; j < profile.length; j++) {
      const [h, r] = profile[j - 1]!,
        [k, q] = profile[j]!;
      const [x, , z] = at(0, 1, 0.5);
      s.quad(
        at(h, r, 0),
        at(h, r, 1),
        at(k, q, 1),
        at(k, q, 0),
        [x * (k - h), (r - q) * out, z * (k - h)],
        paint,
        finish,
      );
    }
  }
}

/** Which bars of a digit are lit: the top one, the upper two, the middle one,
 * the lower two and the bottom one. */
const DIGITS = [
  "1110111",
  "0010010",
  "1011101",
  "1011011",
  "0111010",
  "1101011",
  "1101111",
  "1010010",
  "1111111",
  "1111011",
] as const;

/** The time in glowing digits, facing +Z, so it reads towards -X. */
function clock(s: Sculpt, [x, y, z]: Point, time: string, high: number) {
  const half = high * 0.25,
    thick = high * 0.06;
  const lit = (cx: number, cy: number, a: number, b: number) =>
    s.quad(
      [x - cx - a, y + cy - b, z],
      [x - cx + a, y + cy - b, z],
      [x - cx + a, y + cy + b, z],
      [x - cx - a, y + cy + b, z],
      [0, 0, 1],
      DISPLAY,
      GLOW + 0.12,
    );
  const wide = (c: string) => high * (c === ":" ? 0.36 : 0.76);
  let at = -[...time].reduce((sum, c) => sum + wide(c), 0) / 2;
  for (const c of time) {
    const mid = at + wide(c) / 2;
    at += wide(c);
    if (c === ":") {
      for (const side of [-1, 1]) lit(mid, side * half * 0.8, thick, thick);
      continue;
    }
    const bars = DIGITS[Number(c)]!;
    for (const [i, up] of [
      [0, 1],
      [3, 0],
      [6, -1],
    ] as const)
      if (bars[i] === "1") lit(mid, up * high * 0.5, half - thick, thick);
    for (const [i, side, up] of [
      [1, -1, 1],
      [2, 1, 1],
      [4, -1, -1],
      [5, 1, -1],
    ] as const)
      if (bars[i] === "1") lit(mid + side * half, up * half, thick, half * 0.8);
  }
}

/** A steel knob on a front that faces +Z, turned by `turn`. */
function knob(s: Sculpt, at: Point, r: number, turn: number) {
  s.group(at, [Math.PI / 2, 0, 0], () => {
    s.lathe(
      zero,
      [
        [0, r * 1.16],
        [0.25, r * 1.16],
        [0.3, r],
        [0.3, r],
        [2, r * 0.94],
        [2.3, r * 0.84],
        [2.3, r * 0.84],
        [2.3, 0],
      ],
      STEEL,
      BRUSHED,
      28,
    );
    s.group([0, 2.3, 0], [0, turn, 0], () =>
      box(s, [0, 0, -r * 0.5], [0.26, 0.12, r * 0.6], BLACK, 0, 0.4),
    );
  });
}

const BURNERS = [
  [-29, -14.2, 3.9],
  [-29, 4.4, 3.4],
  [29, -14.2, 3.9],
  [29, 4.4, 2.7],
] as const;
/** The top of the hob's tray, and of its grates. */
const TRAY = 0.8,
  GRATE = 6;

/** A gas hob, 90 by 52 cm, with one burner lit, at X -29 and Z 4.4. Pots
 * stand on its grates at Y 6: on that one, at -29, -14.2, at 29, -14.2, at 29, 4.4
 * and at 0, -5. */
export function hob({ s }: Hands) {
  // The tray has enough corners to show the shadows of what's on it.
  sheet(
    s,
    15,
    9,
    (u, v) => [(u - 0.5) * 87, TRAY, (v - 0.5) * 49],
    STEEL,
    BRUSHED,
  );
  bar(s, around(zero, 44.2, 25.2, 3), 1.6, 1.3, STEEL, BRUSHED);
  for (const [x, z, r] of BURNERS) {
    crown(s, x, z, r);
    s.lathe([x, TRAY + 1.6, z], cap(r), IRON, 0.34, 28);
  }
  // The one in the middle has two rings, for a wok.
  crown(s, 0, -5, 6.2);
  s.lathe(
    [0, TRAY + 1.6, -5],
    [
      [0, 6.3],
      [0.25, 6.5],
      [0.7, 6.2],
      [0.85, 5.6],
      [0.75, 4.1],
      [0, 3.8],
      [-1.5, 3.7],
    ],
    IRON,
    0.34,
    36,
  );
  crown(s, 0, -5, 2.1);
  s.lathe([0, TRAY + 1.6, -5], cap(2.1), IRON, 0.34, 20);

  const [x, z, r] = BURNERS[1];
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * TAU;
    const at = (out: number, up: number): Point => [
      x + Math.cos(a) * (r + out),
      TRAY + 1.05 + up,
      z + Math.sin(a) * (r + out),
    ];
    const tip = 2.2 + 0.3 * Math.sin(i * 2.7);
    s.tube(
      [at(0.4, 0.05), at(0.95, 0.5), at(1.3, 1.25), at(1.4, tip)],
      [0.2, 0.38, 0.32, 0.02],
      0x2f6bff,
      GLOW + 0.08,
      6,
    );
    s.tube(
      [at(-0.05, 0.2), at(0.4, 0.5), at(0.95, 1.25)],
      [0.18, 0.28, 0.02],
      0xa8e4ff,
      GLOW + 0.09,
      5,
    );
  }

  for (const side of [-1, 0, 1]) grate(s, side * 29, side !== 0);
  for (let i = -2; i <= 2; i++) {
    const x = i * 11;
    s.lathe(
      [x, TRAY, 19.6],
      [
        [0, 2.7],
        [0.3, 2.6],
        [0.3, 2.15],
        [0.3, 2.15],
        [2.3, 2],
        [2.6, 1.75],
        [2.65, 0],
      ],
      IRON,
      0.3,
      24,
    );
    s.group([x, TRAY + 2.65, 19.6], [0, i === -2 ? 1.2 : 0, 0], () =>
      box(s, [0, 0, -1], [0.3, 0.12, 1.5], 0xe9e9e6, 0, 0.4),
    );
  }
}

/** The aluminium part of a burner, with the slots that the gas comes out of. */
function crown(s: Sculpt, x: number, z: number, r: number) {
  s.lathe(
    [x, TRAY, z],
    [
      [0, r * 1.25],
      [0.3, r * 1.12],
      [0.5, r * 0.96],
      [0.5, r * 0.96],
      [1.6, r * 0.96],
    ],
    ALUMINIUM,
    METAL + 0.42,
    28,
  );
  const slots = Math.round(r * 6);
  for (let i = 0; i < slots; i++) {
    const at = (turn: number, y: number): Point => {
      const a = ((i + turn) / slots) * TAU;
      return [x + Math.cos(a) * r * 0.985, y, z + Math.sin(a) * r * 0.985];
    };
    const out = at(0.5, 0);
    s.quad(
      at(0.3, TRAY + 0.75),
      at(0.7, TRAY + 0.75),
      at(0.7, TRAY + 1.5),
      at(0.3, TRAY + 1.5),
      [out[0] - x, 0, out[2] - z],
      BLACK,
      0.8,
    );
  }
}
const cap = (r: number): [number, number][] => [
  [0, r * 0.9],
  [0, r * 1.02],
  [0.2, r * 1.07],
  [0.55, r * 1.02],
  [0.75, r * 0.86],
  [0.85, 0],
];

/** A cast-iron grate over two burners, or over the big one. */
function grate(s: Sculpt, x: number, two: boolean) {
  const a = 14.2,
    b = 18.5,
    z = -5,
    high = 1.3;
  // Bars end at the frame's sloping edge, so no two tops are in one place.
  const A = a - 0.5,
    B = b - 0.5;
  const iron = (from: [number, number], to: [number, number]) =>
    bar(
      s,
      [
        [x + from[0], GRATE - high, z + from[1]],
        [x + to[0], GRATE - high, z + to[1]],
      ],
      1,
      high,
      IRON,
      0.55,
    );
  bar(s, around([x, GRATE - high, z], a, b, 2.4), 1.2, high, IRON, 0.55);
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      box(
        s,
        [
          x + side * (a - 0.95),
          (TRAY + GRATE - high) / 2 + 0.05,
          z + end * (b - 0.95),
        ],
        [1.3, GRATE - high - TRAY + 0.1, 1.3],
        IRON,
        0,
        0.55,
      );
  if (two) {
    iron([-A, 0], [A, 0]);
    for (const end of [-9.2, 9.4]) {
      const near = 1.7;
      const way = Math.sign(end);
      iron([-A, end], [-near, end]);
      iron([A, end], [near, end]);
      iron([0, way * B], [0, end + way * near]);
      iron([0, way * 0.4], [0, end - way * near]);
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    const c = Math.cos((i / 8) * TAU),
      d = Math.sin((i / 8) * TAU);
    const reach = Math.min(A / Math.abs(c), B / Math.abs(d));
    iron([c * reach, d * reach], [c * 3, d * 3]);
  }
}

/** Food in the oven has to look lit by the lamp in there, so its paint gets
 * darker downwards. Rings hold their height, radius and how much light they get. */
function baked(
  s: Sculpt,
  [x, y, z]: Point,
  rings: [number, number, number][],
  paint: Paint,
  sides: number,
) {
  const first = s.size;
  rings.forEach(([h, r, light], j) => {
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU;
      s.vertex(
        [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r],
        [Math.cos(a), 0.5, Math.sin(a)],
        tint(paint, light),
        LIT,
      );
      const k = first + j * (sides + 1) + i;
      if (i && j) s.join(k - sides - 2, k - sides - 1, k, k - 1);
    }
  });
}
const LIT = GLOW + 0.07;

/** An oven for a gap in the units 60 cm wide and high, with its lower edge at
 * Y 0. Its handle and knobs stick out in front of Z 58. */
export function oven(hands: Hands) {
  const { s } = hands;
  // The housing, which is open in front.
  const outside = 0x8d9092;
  for (const x of [-29.4, 29.4])
    box(s, [x, 30, 28.1], [0.1, 59.4, 55.8], outside, 0, 0.5);
  for (const y of [0.35, 59.65])
    box(s, [0, y, 28.1], [58.7, 0.1, 55.8], outside, 0, 0.5);
  box(s, [0, 30, 0.25], [58.7, 59.2, 0.1], outside, 0, 0.5);

  // Inside, where a lamp at the back makes everything warm.
  const X = 22.5,
    LOW = 6,
    TOP = 38,
    BACK = 12,
    DOOR = 55.4;
  const wall = (a: Point, b: Point, c: Point, d: Point, n: Point) => {
    const first = s.size;
    for (const p of [a, b, c, d]) {
      const far = Math.hypot(p[0] - 12, p[1] - 34, (p[2] - BACK) * 0.7);
      s.vertex(p, n, tint(0xa8733c, Math.max(0.2, 1.05 - far * 0.024)), LIT);
    }
    s.join(first, first + 1, first + 2, first + 3);
  };
  wall(
    [-X, LOW, BACK],
    [X, LOW, BACK],
    [X, TOP, BACK],
    [-X, TOP, BACK],
    [0, 0, 1],
  );
  for (const x of [-X, X])
    wall(
      [x, LOW, BACK],
      [x, LOW, DOOR],
      [x, TOP, DOOR],
      [x, TOP, BACK],
      [-x, 0, 0],
    );
  for (const [y, up] of [
    [LOW, 1],
    [TOP, -1],
  ] as const)
    wall([-X, y, BACK], [X, y, BACK], [X, y, DOOR], [-X, y, DOOR], [0, up, 0]);
  s.group([13, 31, BACK], [Math.PI / 2, 0, 0], () =>
    s.lathe(
      zero,
      [
        [0.2, 3],
        [1.2, 2.4],
        [1.6, 0],
      ],
      0xffe3ae,
      GLOW + 0.3,
      18,
    ),
  );
  // The fan's cover.
  s.group([-3, 23, BACK], [Math.PI / 2, 0, 0], () => {
    for (const r of [3, 5.5, 8]) s.ring([0, 0.4, 0], r, 0.3, 0x5b3a1c, LIT, 20);
  });
  // Runners on both sides, and a shelf on them.
  const wire = 0xd2a066;
  for (const x of [-X + 0.8, X - 0.8])
    for (const y of [11, 18, 25, 32])
      s.tube(
        [
          [x, y, BACK],
          [x, y, DOOR],
        ],
        0.3,
        tint(wire, y / 32),
        LIT,
        5,
      );
  for (const z of [BACK + 2, 33, DOOR - 2])
    s.tube(
      [
        [-X + 0.6, 18.7, z],
        [X - 0.6, 18.7, z],
      ],
      0.35,
      wire,
      LIT,
      6,
    );
  for (let i = -7; i <= 7; i++)
    s.tube(
      [
        [i * 2.9, 19.2, BACK + 2],
        [i * 2.9, 19.2, DOOR - 2],
      ],
      0.2,
      tint(wire, 0.8),
      LIT,
      5,
    );
  // Muffins that have risen over their tin.
  box(s, [0, 20.4, 36], [38, 1.8, 28], 0x3a2614, 0.4, LIT);
  box(s, [0, 21.5, 36], [40, 0.4, 30], 0x7b5530, 0.1, LIT);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const big = 1 + 0.05 * Math.sin(i * 5 + j * 3);
      baked(
        s,
        [(i - 1.5) * 9.4, 21.6, 36 + (j - 1) * 9.2],
        [
          [0, 3.4, 0.3],
          [1.3, 3.7, 0.42],
          [1.7 * big, 4.35 * big, 0.55],
          [2.7 * big, 4.3 * big, 0.78],
          [4 * big, 3.2 * big, 1],
          [4.7 * big, 1.6 * big, 1.12],
          [4.9 * big, 0, 1.16],
        ],
        0xd98b36,
        16,
      );
    }

  glassDoor(hands, 58, [-29.7, 29.7, 1, 46.6], [-20.7, 20.7, 9.2, 35.8]);
  box(s, [0, 0.55, 56.5], [59.4, 0.8, 2.4], STEEL, 0.1, BRUSHED);
  s.group([0, 41.4, 62.4], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, 1.15, 52, STEEL, 0.25, BRUSHED, 18),
  );
  for (const x of [-21, 21])
    s.group([x, 41.4, 60], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 0.8, 4.4, STEEL, 0, BRUSHED, 14),
    );

  // The panel above it.
  box(s, [0, 53.4, 56.4], [59.4, 12.4, 3.2], STEEL, 0.4, BRUSHED);
  box(s, [0, 53.4, 58], [20, 7, 0.3], SMOKED, 0.1, 0.05);
  clock(s, [0, 53.6, 58.2], "10:10", 2.7);
  for (const side of [-1, 1]) {
    knob(s, [side * 20.5, 53.4, 58], 2.7, side < 0 ? 0.9 : -1.7);
    // Marks around the knobs.
    for (let i = -4; i <= 4; i++)
      s.group([side * 20.5, 53.4, 58.05], [0, 0, i * 0.52], () =>
        box(s, [0, 3.9, 0], [0.18, 0.7, 0.06], 0x34373a, 0, 0.5),
      );
  }
}

/** An extractor over an island. Its underside is at Y 0, and its chimney ends at
 * the ceiling. */
export function hood({ s }: Hands, width = 90, depth = 60, chimney = 75) {
  const w = width / 2,
    d = depth / 2;
  // The canopy's edge is folded down, lower than the filters.
  bar(s, around(zero, w - 0.6, d - 0.6, 0.7), 1.2, 10, STEEL, BRUSHED);
  box(s, [0, 5.75, 0], [width - 1.8, 8.3, depth - 1.8], STEEL, 0, BRUSHED);
  const count = Math.max(1, Math.round((width - 16) / 26)),
    wide = (width - 16) / count,
    long = depth - 22;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * wide;
    box(s, [x, 1.3, 0], [wide - 0.6, 0.8, long + 2], ALUMINIUM, 0, METAL + 0.4);
    // Folded steel that catches the fat.
    const folds = 18,
      one = (wide - 3) / folds;
    for (let k = 0; k < folds; k++) {
      const from = x - (wide - 3) / 2 + k * one,
        up = k % 2 ? 1 : -1;
      const a = 0.56 - up * 0.28,
        b = 0.56 + up * 0.28;
      s.quad(
        [from, a, -long / 2],
        [from + one, b, -long / 2],
        [from + one, b, long / 2],
        [from, a, long / 2],
        [up * 0.56, -one, 0],
        ALUMINIUM,
        METAL + 0.36,
      );
    }
    box(s, [x, 0.25, long / 2 - 3], [7, 0.5, 1.6], BLACK, 0.2, 0.4);
  }
  for (const x of [-w + 14, w - 14])
    for (const z of [-d + 5.6, d - 5.6]) {
      s.lathe(
        [x, 1.6, z],
        [
          [-0.1, 2.7],
          [-0.4, 2.9],
          [-0.35, 3.5],
          [0, 3.6],
        ],
        STEEL,
        POLISHED,
        24,
      );
      s.lathe(
        [x, 1.6, z],
        [
          [-0.15, 2.8],
          [-0.16, 0],
        ],
        0xffeccf,
        GLOW + 0.6,
        20,
      );
    }
  // Buttons on the front edge.
  for (let i = -2; i <= 2; i++)
    s.group([i * 3, 5.8, d], [Math.PI / 2, 0, 0], () =>
      s.cylinder(
        zero,
        0.75,
        0.7,
        i ? STEEL : DISPLAY,
        0.12,
        i ? POLISHED : GLOW + 0.1,
        14,
      ),
    );
  // The upper half of the chimney slides into the lower one.
  const half = chimney * 0.52;
  box(s, [0, 10.5, 0], [33, 1, 33], STEEL, 0.3, BRUSHED);
  box(s, [0, 10 + half / 2, 0], [30, half, 30], STEEL, 0.3, BRUSHED);
  box(
    s,
    [0, 10 + (half + chimney) / 2 - 1, 0],
    [29, chimney - half + 2, 29],
    STEEL,
    0.3,
    BRUSHED,
  );
}

/** An enamel kettle that whistles, with its spout towards +X. */
export function kettle(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 8.6],
      [0.3, 9],
      [0.9, 9.1],
    ],
    STEEL,
    BRUSHED,
    44,
  );
  s.lathe(
    zero,
    [
      [0.8, 9.1],
      [1.4, 9.7],
      [2.8, 10],
      [4.6, 9.95],
      [7, 9.4],
      [9.4, 8.3],
      [11.4, 6.9],
      [12.6, 5.7],
      [13, 5.2],
    ],
    PETROL,
    ENAMEL,
    44,
  );
  s.lathe(
    zero,
    [
      [12.9, 5.4],
      [13.15, 5.5],
      [13.35, 5.3],
      [13.3, 5],
    ],
    STEEL,
    POLISHED,
    36,
  );
  s.lathe(
    zero,
    [
      [13.2, 5.1],
      [13.6, 4.7],
      [14.2, 3.3],
      [14.5, 1.6],
      [14.5, 0],
    ],
    PETROL,
    ENAMEL,
    36,
  );
  s.lathe(
    [0, 14.4, 0],
    [
      [0, 0.85],
      [0.35, 0.65],
      [0.75, 0.65],
      [1.05, 1],
      [1.35, 1.28],
      [1.7, 1.36],
      [2.05, 1.22],
      [2.3, 0.8],
      [2.4, 0],
    ],
    BEECH,
    GRAIN_X,
    18,
  );
  // The spout, and the whistle on it.
  s.tube(
    bend(
      [
        [7.6, 6.6, 0],
        [9.9, 8.3, 0],
        [11.2, 10.6, 0],
        [12.3, 12.6, 0],
      ],
      4,
    ),
    [2.7, 2.55, 2.4, 2.25, 2.1, 1.95, 1.8, 1.7, 1.6, 1.55, 1.5, 1.45, 1.45],
    PETROL,
    ENAMEL,
    18,
  );
  s.group([12.2, 12.4, 0], [0, 0, -0.5], () => {
    s.lathe(
      zero,
      [
        [-0.3, 1.5],
        [-0.2, 1.7],
        [1, 1.7],
        [1.5, 1.4],
        [1.6, 0.6],
        [1.6, 0.6],
        [1.3, 0.4],
        [1.2, 0],
      ],
      STEEL,
      POLISHED,
      20,
    );
    // The lever that opens it.
    bar(
      s,
      [
        [-1.4, 1, 0],
        [-2.4, 1.7, 0],
        [-3.5, 1.9, 0],
      ],
      1,
      0.3,
      BLACK,
      0.4,
    );
  });
  // Steel straps hold the grip over the lid. They start above the spout.
  for (const side of [-1, 1]) {
    bar(
      s,
      bend(
        [
          [side * 7.95, 9.9, 0],
          [side * 7.5, 10.7, 0],
          [side * 7.4, 12.5, 0],
          [side * 7.3, 16, 0],
          [side * 7, 19.2, 0],
          [side * 6.2, 21.4, 0],
          [side * 4.4, 22.2, 0],
        ],
        3,
      ),
      1.5,
      0.35,
      STEEL,
      POLISHED,
    );
    s.group([side * 7.95, 10.45, 0], [0, 0, side * -0.96], () =>
      s.cylinder(zero, 0.45, 0.5, STEEL, 0.15, POLISHED, 10),
    );
    s.group([side * 6.05, 22, 0], [0, 0, side * -1.87], () =>
      s.cylinder(zero, 1.12, 0.5, STEEL, 0.15, POLISHED, 16),
    );
  }
  const grip = Array.from({ length: 9 }, (_, i): Point => {
    const x = (i / 8 - 0.5) * 12;
    return [x, 23.1 - x * x * 0.03, 0];
  });
  s.tube(
    grip,
    grip.map(([x]) => 1.42 - 0.4 * (x / 6) ** 4),
    BEECH,
    GRAIN_X,
    16,
  );
}

/** A cordless electric kettle on its base, with its spout towards +X and its cord
 * towards -Z. It holds 1.7 litres. */
export function electricKettle(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 7.4],
      [0.3, 7.8],
      [1.2, 7.8],
      [1.7, 7.3],
      [1.7, 6.4],
    ],
    BLACK,
    0.4,
    30,
  );
  // How wide it is at a height, from its foot to its lid.
  const FOOT = 3.4,
    BRIM = 20.4;
  const wide = (y: number) => {
    const t = (y - FOOT) / (BRIM - FOOT);
    return 7.5 - 0.5 * t - 1.1 * t * t;
  };
  s.lathe(
    zero,
    [
      [1.7, 6.8],
      [2.1, 7.2],
      [FOOT, wide(FOOT) - 0.1],
    ],
    BLACK,
    0.4,
    30,
  );
  s.lathe(
    zero,
    [
      [FOOT, wide(FOOT) - 0.15],
      ...[FOOT + 0.15, 8, 14, BRIM - 0.2].map((y): [number, number] => [
        y,
        wide(y),
      ]),
      [BRIM, wide(BRIM) - 0.15],
      [BRIM, wide(BRIM) - 0.5],
    ],
    STEEL,
    BRUSHED,
    34,
  );
  s.lathe(
    zero,
    [
      [BRIM - 0.4, 5.4],
      [BRIM + 0.5, 5.35],
      [BRIM + 1.1, 4.9],
      [BRIM + 1.7, 3],
      [BRIM + 1.8, 1.5],
      [BRIM + 1.8, 1.5],
      [BRIM + 2.9, 1.7],
      [BRIM + 3.4, 1.3],
      [BRIM + 3.5, 0],
    ],
    BLACK,
    0.35,
    28,
  );
  // The spout is pressed out of the side. Inside it is the way for the water.
  const LIP = 13.4;
  const spout = (across: number, up: number): Point => {
    const y = LIP + (BRIM - LIP) * up,
      z = across * (1.6 + 1.7 * up);
    return [
      Math.sqrt(wide(y) ** 2 - z * z) -
        0.06 +
        3.4 * up ** 1.2 * (1 - Math.abs(across) ** 1.7),
      y,
      z,
    ];
  };
  sheet(s, 12, 4, (u, v) => spout(u * 2 - 1, v), STEEL, BRUSHED);
  const edge = Array.from({ length: 13 }, (_, i) => spout(1 - i / 6, 1));
  s.tube(edge, 0.16, STEEL, POLISHED, 5);
  const well = s.size;
  for (const [i, [x, y, z]] of edge.entries()) {
    const rim = Math.sqrt((wide(BRIM) - 0.15) ** 2 - z * z);
    s.vertex([x, y - 0.05, z], [0, 1, 0], SMOKED, 0.5);
    s.vertex([rim, y - 0.05, z], [0, 1, 0], SMOKED, 0.5);
    const k = well + i * 2;
    if (i) s.join(k - 2, k - 1, k + 1, k);
  }
  // The handle is wider than it's thick.
  const grip: Ring[] = [
    [-5.5, 19.1, 0],
    [-8.2, 19.8, 0],
    [-10.9, 18.4, 0],
    [-11.4, 13.6, 0],
    [-10.5, 8.4, 0],
    [-8.8, 5.6, 0],
    [-6.4, 4.8, 0],
  ];
  sheet(
    s,
    10,
    18,
    (u, v) => {
      const ahead = (k: 0 | 1) =>
        smooth(grip, v + 0.01, k) - smooth(grip, v - 0.01, k);
      const x = ahead(0),
        y = ahead(1),
        out = (0.85 * Math.cos(u * TAU)) / Math.hypot(x, y);
      return [
        smooth(grip, v, 0) + y * out,
        smooth(grip, v, 1) - x * out,
        1.35 * Math.sin(u * TAU),
      ];
    },
    BLACK,
    0.4,
  );
  // The switch lights up while the water is on its way to boil.
  box(s, [-8, 4.4, 0], [2.6, 1.8, 2.8], BLACK, 0.4, 0.4);
  s.group([-9.6, 4.3, 0], [0, 0, 0.25], () =>
    box(s, zero, [1.9, 0.6, 1.7], 0x62c6ff, 0.2, LIT),
  );

  // A narrow window shows how high the water is.
  const LEVEL = 13;
  const water: [number, number][] = [
      [5.6, 0.1],
      [5.9, 0.65],
      [6.6, 0.95],
      [LEVEL, 0.95],
    ],
    air: [number, number][] = [
      [LEVEL, 0.95],
      [16.2, 0.95],
      [16.9, 0.65],
      [17.2, 0.1],
    ];
  const on = (across: number, y: number, out: number): Point => [
    across,
    y,
    Math.sqrt(wide(y) ** 2 - across ** 2) + out,
  ];
  for (const [rows, paint] of [
    [water, 0x9dbac4],
    [air, 0x4a5255],
  ] as const) {
    const first = s.size;
    for (const [j, [y, half]] of rows.entries())
      for (const [i, side] of [1, 0, -1].entries()) {
        const p = on(side * half, y, 0.1);
        s.vertex(p, [p[0], 0.5, p[2]], paint, 0.06);
        const k = first + j * 3 + i;
        if (i && j) s.join(k - 4, k - 3, k, k - 1);
      }
  }
  const side = [...water, ...air.slice(1)];
  s.tube(
    [
      ...side.map(([y, half]) => on(half, y, 0.05)),
      ...[...side].reverse().map(([y, half]) => on(-half, y, 0.05)),
      on(0.1, 5.6, 0.05),
    ],
    0.2,
    BLACK,
    0.4,
    6,
  );
  for (const y of [8.4, 11.2, 14])
    box(s, on(-0.35, y, 0.12), [0.6, 0.14, 0.1], 0xf4f4f2, 0, 0.5);

  s.tube(
    [
      [0, 0.8, -7.2],
      [0, 0.7, -9.6],
    ],
    [0.6, 0.42],
    BLACK,
    0.5,
    8,
  );
  rod(
    s,
    [
      ...bend(
        [
          [0, 0.75, -8],
          [0, 0.6, -10],
          [0.7, 0.34, -12],
          [1.2, 0.34, -14],
          [0.8, 0.34, -16],
        ],
        3,
      ),
      [0.8, 0.34, -16.02],
    ],
    0.32,
    BLACK,
    0.5,
    6,
  );
}

/** A steel saucepan with its lid on and its handle towards +X. */
export function pan(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 9],
      [0.25, 9.35],
      [1.1, 9.4],
      [1.1, 9.4],
      [1.2, 9.7],
      [1.8, 10],
      [10, 10],
      [10.5, 10.25],
      [10.7, 10.5],
      [10.8, 10.3],
    ],
    STEEL,
    METAL + 0.2,
    44,
  );
  s.lathe(
    zero,
    [
      [10.7, 10.2],
      [11, 10.25],
      [11.1, 9.8],
      [11.9, 7.6],
      [12.6, 4.4],
      [12.9, 1.6],
      [12.9, 0],
    ],
    STEEL,
    METAL + 0.14,
    44,
  );
  s.lathe(
    [0, 12.8, 0],
    [
      [0, 1.3],
      [0.25, 0.85],
      [0.9, 0.7],
      [1.3, 1.2],
      [1.6, 1.8],
      [1.95, 2],
      [2.3, 1.9],
      [2.5, 1.5],
      [2.6, 0],
    ],
    BLACK,
    0.35,
    20,
  );
  const reach = bend(
    [
      [9.7, 7.8, 0],
      [11.4, 8, 0],
      [14, 9.6, 0],
      [20, 11, 0],
      [28.5, 11.4, 0],
    ],
    4,
  );
  bar(s, reach, 2.5, 1.1, STEEL, METAL + 0.2);
  // The eye that it hangs from.
  s.lathe(
    [29.3, 11.95, 0],
    [
      [0, 0.75],
      [-0.4, 0.9],
      [-0.5, 1.2],
      [-0.4, 1.5],
      [0, 1.65],
      [0.4, 1.5],
      [0.5, 1.2],
      [0.4, 0.9],
      [0, 0.75],
    ],
    STEEL,
    METAL + 0.2,
    18,
  );
  // A plate joins it to the pan, with rivets.
  box(s, [10.02, 8.2, 0], [0.56, 1.7, 4.4], STEEL, 0.1, METAL + 0.2);
  for (const z of [-1.7, 1.7]) s.ball([10.2, 8.2, z], 0.34, STEEL, POLISHED, 8);
}

/** A cast-iron pot with enamel on it, its handles on both sides along X. */
export function casserole(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 11.6],
      [0.35, 12.3],
      [1.4, 13.1],
      [3.2, 13.6],
      [11.6, 14],
      [12.3, 14.3],
      [12.6, 14.3],
      [12.7, 13.8],
    ],
    FLAME,
    ENAMEL,
    48,
  );
  // The bare iron edge between the pot and its lid.
  s.lathe(
    zero,
    [
      [12.6, 13.9],
      [12.95, 13.9],
    ],
    IRON,
    0.6,
    48,
  );
  s.lathe(
    zero,
    [
      [12.9, 13.7],
      [12.95, 14.3],
      [13.5, 14.35],
      [14, 13.9],
      [15.2, 12],
      [16.3, 9],
      [16.35, 8.6],
      [16.75, 8.2],
      [17.2, 5],
      [17.4, 2],
      [17.4, 0],
    ],
    FLAME,
    ENAMEL,
    48,
  );
  s.lathe(
    [0, 17.3, 0],
    [
      [0, 1.6],
      [0.25, 1.05],
      [0.9, 0.9],
      [1.4, 1.25],
      [1.9, 1.95],
      [2.3, 2.35],
      [2.65, 2.38],
      [2.95, 2.1],
      [3.15, 1.3],
      [3.2, 0],
    ],
    BRASS,
    METAL + 0.2,
    20,
  );
  for (const side of [-1, 1])
    s.tube(
      bend(
        [
          [side * 12.2, 9.8, -5.3],
          [side * 15.6, 10.5, -4.8],
          [side * 17.6, 10.8, -2.4],
          [side * 17.9, 10.8, 0],
          [side * 17.6, 10.8, 2.4],
          [side * 15.6, 10.5, 4.8],
          [side * 12.2, 9.8, 5.3],
        ],
        3,
      ),
      0.95,
      FLAME,
      ENAMEL,
      12,
    );
}

/** A frying pan with two eggs in it and its handle towards +X. */
export function fryingPan(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 10.6],
      [0.3, 11.1],
      [1.6, 12],
      [4.4, 13.7],
      [4.8, 14.1],
      [4.95, 14],
      [4.8, 13.7],
    ],
    0x3a3c3e,
    0.4,
    48,
  );
  s.lathe(
    zero,
    [
      [4.85, 13.8],
      [4.2, 13.2],
      [1.8, 11.6],
      [0.9, 10.7],
      [0.7, 10],
      [0.7, 0],
    ],
    0x222324,
    0.24,
    48,
  );
  const reach = bend(
    [
      [13.5, 3.4, 0],
      [15.8, 4.1, 0],
      [19, 5.6, 0],
    ],
    4,
  );
  bar(s, reach, 1.8, 0.8, STEEL, BRUSHED);
  // It's riveted to the slanting side.
  s.group([13.2, 3.35, 0], [0, 0, -0.55], () => {
    box(s, zero, [0.4, 2, 3.8], STEEL, 0.1, BRUSHED);
    for (const z of [-1.4, 1.4]) s.ball([0.15, 0, z], 0.34, STEEL, POLISHED, 8);
  });
  s.tube(
    bend(
      [
        [18.4, 5.8, 0],
        [18.6, 5.9, 0],
        [22, 6.9, 0],
        [28, 7.8, 0],
        [33.6, 8, 0],
        [34.4, 8, 0],
      ],
      2,
    ),
    [0.05, 1.15, 1.25, 1.3, 1.25, 1.2, 1.15, 1.2, 1.3, 1.1, 0.05],
    BLACK,
    0.5,
    14,
  );
  for (const [x, z, turn] of [
    [-4.6, 2.2, 0.3],
    [4.2, -2.6, 2.1],
  ] as const) {
    const blob = (
      nv: number,
      wide: number,
      low: number,
      top: number,
      paint: Paint,
    ) =>
      sheet(
        s,
        32,
        nv,
        (u, v) => {
          const a = u * TAU + turn;
          const r =
            5 +
            0.55 * Math.sin(a * 2) +
            0.4 * Math.sin(a * 3 + 1) +
            0.25 * Math.sin(a * 7);
          const near = 1 - v;
          return [
            x + Math.cos(u * TAU) * r * wide * near,
            low + top * Math.sqrt(1 - near ** 4),
            z + Math.sin(u * TAU) * r * wide * near,
          ];
        },
        paint,
        0.22,
      );
    // Its edge is crisp.
    blob(2, 1.05, 0.76, 0.08, 0xb9803f);
    blob(5, 1, 0.86, 0.4, 0xfaf7ee);
    s.lathe(
      [x + 0.4, 1.12, z - 0.3],
      [
        [0, 2.1],
        [0.5, 2],
        [0.95, 1.55],
        [1.2, 0.85],
        [1.28, 0],
      ],
      0xf0a015,
      0.12,
      22,
    );
  }
}

/** A toaster for two slices, 29 cm wide, with its lever on the right. */
export function toaster(s: Sculpt) {
  const mid = 9.2;
  loft(
    s,
    [
      [-11.6, 8.2, 8.2, mid],
      [11.6, 8.2, 8.2, mid],
    ],
    STEEL,
    METAL + 0.16,
    4.6,
    44,
  );
  for (const turn of [0, Math.PI])
    s.group(zero, [0, turn, 0], () =>
      loft(
        s,
        [
          [11.4, 8.1, 8.1, mid],
          [11.5, 8.5, 8.5, mid],
          [13.7, 8.4, 8.4, mid],
          [14.5, 7.5, 7.5, mid],
          [14.5, 0, 0, mid],
        ],
        CREAM,
        0.18,
        4.6,
        32,
      ),
    );
  for (const x of [-10, 10])
    for (const z of [-5.4, 5.4])
      s.cylinder([x, 0.7, z], 1.3, 1.4, BLACK, 0.2, 0.6, 12);
  const top = mid + 8.2;
  for (const z of [-3.2, 3.2]) {
    box(s, [0, top, z], [18, 0.7, 4.8], STEEL, 0.25, POLISHED);
    s.quad(
      [-8.2, top + 0.41, z - 1.6],
      [8.2, top + 0.41, z - 1.6],
      [8.2, top + 0.41, z + 1.6],
      [-8.2, top + 0.41, z + 1.6],
      [0, 1, 0],
      0x0b0a09,
      0.9,
    );
    s.group([z * 0.14, top - 1, z], zero, () => toast(s, z < 0 ? 5.6 : 5.2));
  }
  // The lever in its slot, and a dial.
  box(s, [-14.5, 11, 0], [0.3, 8, 1], BLACK, 0.1, 0.5);
  box(s, [-16, 13.2, 0], [2.6, 1.3, 4], BLACK, 0.5, 0.35);
  box(s, [-14.8, 13.2, 0], [1.4, 0.6, 0.7], STEEL, 0, BRUSHED);
  s.group([-14.4, 4.6, 0], [0, 0, Math.PI / 2], () => {
    s.cylinder([0, 0.6, 0], 1.7, 1.4, STEEL, 0.3, BRUSHED, 20);
    box(s, [-0.9, 1.34, 0], [1.2, 0.1, 0.25], BLACK, 0, 0.5);
  });
}

/** The part of a slice that sticks out of the toaster, `high` cm of it. */
function toast(s: Sculpt, high: number) {
  // Half of its outline, from the slot to the middle of its top.
  const side: [number, number][] = [
    [5, 0],
    [5, high - 2.9],
    [5.5, high - 2.2],
    [5.6, high - 1.3],
    [5.1, high - 0.45],
    [4.1, high - 0.05],
    [2.6, high],
    [0, high - 0.1],
  ];
  const outline = [
    ...side,
    ...side
      .slice(0, -1)
      .reverse()
      .map(([x, y]): [number, number] => [-x, y]),
  ];
  const thick = 0.7,
    crust = 0x8b5426;
  outline.forEach(([x, y], i) => {
    const [a, b] = outline[Math.max(0, i - 1)]!,
      [c, d] = outline[Math.min(outline.length - 1, i + 1)]!;
    const k = s.size;
    for (const z of [-thick, 0, thick])
      s.vertex(
        [z ? x * 0.985 : x, z ? y - 0.06 : y, z],
        [d - b, a - c, z],
        crust,
        0.8,
      );
    if (i) {
      s.join(k - 3, k - 2, k + 1, k);
      s.join(k - 2, k - 1, k + 2, k + 1);
    }
  });
  // Browned in the middle, and lighter next to the crust.
  for (const z of [-thick, thick])
    for (const [size, paint, out] of [
      [0.985, crust, 0],
      [0.9, 0xe0b06c, 0.05],
      [0.72, 0xc98f48, 0.1],
    ] as const) {
      const first = s.size;
      for (const [x, y] of [[0, 0] as const, ...outline])
        s.vertex(
          [x * size, y ? y - (1 - size) * 5 : 0, z + Math.sign(z) * out],
          [0, 0, z],
          paint,
          0.9,
        );
      for (let i = 1; i < outline.length; i++)
        s.join(first, first + i, first + i + 1, first + i + 1);
    }
}

/** A microwave, 48 by 28 by 36 cm, with its middle at 0, 0. */
export function microwave(hands: Hands) {
  const { s } = hands;
  const FRONT = 18,
    y = 14.5;
  box(s, [0, y, -1.4], [48, 27, 33.2], 0x4a4d50, 0.7, 0.4);
  for (const x of [-20, 20])
    for (const z of [-14, 12])
      s.cylinder([x, 0.6, z], 1.4, 1.2, BLACK, 0.1, 0.6, 12);
  // The door, and what little shows behind its window.
  glassDoor(hands, FRONT, [-10.6, 24, 1.2, 27.8], [-5.4, 18.8, 6, 23]);
  box(s, [6.7, y, 15.6], [26, 18, 0.4], 0x55585a, 0, 0.5);
  box(s, [6.7, y, 15.8], [23, 15.4, 0.3], 0x141312, 0, 0.7);
  s.cylinder([-8.2, y, FRONT + 2.6], 0.8, 18.4, STEEL, 0.2, BRUSHED, 14);
  for (const at of [7.4, 21.6])
    box(s, [-8.2, at, FRONT + 1], [1, 1, 2.4], STEEL, 0, BRUSHED);
  // The panel with its clock and buttons.
  box(s, [-17.45, y, FRONT - 1.4], [13, 26.6, 2.8], STEEL, 0.3, BRUSHED);
  box(s, [-17.45, 23.6, FRONT], [10.4, 4.4, 0.3], SMOKED, 0.1, 0.06);
  clock(s, [-17.45, 23.6, FRONT + 0.2], "10:10", 1.9);
  for (let i = 0; i < 9; i++)
    box(
      s,
      [
        -17.45 + ((i % 3) - 1) * 3.5,
        18.6 - Math.floor(i / 3) * 2.5,
        FRONT + 0.05,
      ],
      [2.9, 1.8, 0.4],
      0x3a3d40,
      0,
      0.4,
    );
  knob(s, [-17.45, 6.9, FRONT], 2.6, 0.7);
}

/** A moka pot for the hob, with its spout towards +X. */
export function coffee(s: Sculpt) {
  const shine = METAL + 0.24;
  facets(
    s,
    [
      [0, 0],
      [0, 4.7],
      [0.35, 5],
      [5.9, 4.3],
      [6.7, 3.6],
    ],
    ALUMINIUM,
    shine,
  );
  // The two halves are screwed together.
  s.lathe(
    zero,
    [
      [6.6, 3.6],
      [6.7, 3.95],
      [7.9, 3.95],
      [8, 3.5],
    ],
    ALUMINIUM,
    METAL + 0.34,
    32,
  );
  facets(
    s,
    [
      [7.9, 3.3],
      [8.5, 3.6],
      [16.6, 5],
      [17, 5],
    ],
    ALUMINIUM,
    shine,
  );
  facets(
    s,
    [
      [17, 4.9],
      [17, 5.2],
      [17.5, 5.2],
      [18.9, 1.6],
      [19, 0],
    ],
    ALUMINIUM,
    shine,
  );
  // The spout is folded out of the side, and the lid covers it.
  const tip: Point = [7.6, 17, 0],
    foot: Point = [4.05, 11.4, 0];
  for (const side of [-1, 1]) {
    const back: Point = [4.9, 17, side * 2];
    s.quad(foot, tip, back, back, [0.5, -0.3, side], ALUMINIUM, shine);
  }
  s.quad(
    [4.9, 17.45, 2],
    [4.9, 17.45, -2],
    [7.8, 17.3, -0.3],
    [7.8, 17.3, 0.3],
    [0.1, 1, 0],
    ALUMINIUM,
    shine,
  );
  for (const side of [-1, 1])
    s.quad(
      [4.9, 17, side * 2],
      [7.8, 17, side * 0.3],
      [7.8, 17.3, side * 0.3],
      [4.9, 17.45, side * 2],
      [0.4, 0, side],
      ALUMINIUM,
      shine,
    );
  s.quad(
    [7.8, 17, -0.3],
    [7.8, 17, 0.3],
    [7.8, 17.3, 0.3],
    [7.8, 17.3, -0.3],
    [1, 0, 0],
    ALUMINIUM,
    shine,
  );
  s.lathe(
    [0, 18.8, 0],
    [
      [0, 0.6],
      [0.5, 0.6],
      [0.9, 1.1],
      [1.9, 1.2],
      [2.3, 0.9],
      [2.4, 0],
    ],
    BLACK,
    0.35,
    16,
  );
  // The hinge and the handle.
  box(s, [-5.3, 17, 0], [1.2, 1, 2], ALUMINIUM, 0.2, shine);
  bar(
    s,
    [
      [-4.6, 15.1, 0],
      [-7.6, 15.3, 0],
      [-9.2, 14.2, 0],
      [-9.9, 9.6, 0],
      [-9.95, 7.4, 0],
    ],
    1.7,
    1.3,
    BLACK,
    0.35,
  );
  // The valve.
  s.group([0, 3.6, 4.5], [Math.PI / 2, 0, 0], () => {
    s.cylinder(zero, 0.65, 0.9, BRASS, 0.1, METAL + 0.25, 12);
    s.cylinder([0, 0.6, 0], 0.3, 0.6, BRASS, 0.1, METAL + 0.25, 8);
  });
}

/** A stand mixer, seen from its side, so its nose points along +X. */
export function mixer(s: Sculpt) {
  cast(
    s,
    [
      [0, 16.2, 10.2],
      [1.8, 16.8, 10.8],
      [3.2, 15.8, 9.8],
      [3.4, 0, 0],
    ],
    CREAM,
    0.14,
    3,
    32,
  );
  s.group([-10.4, 0, 0], zero, () =>
    cast(
      s,
      [
        [2.8, 5.6, 6.8],
        [6, 4.8, 5.4],
        [15, 4.3, 4.6],
        [24, 5.4, 5],
      ],
      CREAM,
      0.14,
      2.6,
      28,
    ),
  );
  // The head, with a steel band around it.
  const head: Ring[] = [
    [-17.6, 0, 0, 28],
    [-16.6, 4.2, 4, 28],
    [-10, 6.3, 5.9, 28],
    [0, 6.8, 6.2, 28],
    [8, 6, 5.6, 28.2],
    [13.6, 4.2, 4.1, 28.6],
    [14.4, 3.2, 3.2, 28.7],
  ];
  loft(s, head, CREAM, 0.14, 2.2, 32);
  for (const side of [-1, 1])
    rod(
      s,
      Array.from({ length: 15 }, (_, i): Point => {
        const v = 0.17 + (i / 14) * 0.66;
        return [
          smooth(head, v, 0),
          smooth(head, v, 3) - 1.2,
          side * smooth(head, v, 2) * 0.99,
        ];
      }),
      0.4,
      STEEL,
      POLISHED,
      6,
    );
  s.group([14, 28.7, 0], [0, 0, -Math.PI / 2], () => {
    s.lathe(
      zero,
      [
        [0, 3.4],
        [0.9, 3.3],
        [1.2, 2.9],
        [1.2, 2.9],
        [1, 2.6],
        [1.3, 0],
      ],
      STEEL,
      POLISHED,
      28,
    );
    s.cylinder([0, 1.6, 0], 0.7, 1, BLACK, 0.2, 0.4, 12);
  });
  // The lever for its speed.
  box(s, [-4, 26, 6.05], [6.4, 0.9, 0.5], BLACK, 0.2, 0.4);
  s.group([-5.4, 26, 6.4], [Math.PI / 2, 0, 0], () => {
    s.cylinder([0, 0.4, 0], 0.35, 1.6, STEEL, 0, POLISHED, 10);
    s.ball([0, 1.6, 0], 0.85, BLACK, 0.3, 14);
  });
  // What turns, and the beater on it.
  const X = 5.6;
  s.lathe(
    [X, 0, 0],
    [
      [19.6, 0],
      [19.6, 3.4],
      [20, 3.9],
      [23, 4.2],
    ],
    STEEL,
    POLISHED,
    28,
  );
  s.cylinder([X, 17.4, 0], 0.75, 5.4, STEEL, 0.1, POLISHED, 12);
  const beater = 0xe9e9e6;
  s.tube(
    bend(
      [
        [X, 15.6, 0],
        [X + 3.2, 14.6, 0],
        [X + 5.2, 11.6, 0],
        [X + 3.6, 7.6, 0],
        [X, 5.8, 0],
        [X - 3.6, 7.6, 0],
        [X - 5.2, 11.6, 0],
        [X - 3.2, 14.6, 0],
        [X, 15.6, 0],
      ],
      2,
    ),
    0.6,
    beater,
    0.3,
    8,
  );
  // The bowl, with batter in it.
  s.lathe(
    [X, 3.2, 0],
    [
      [0, 6],
      [0.8, 6],
      [1.2, 5],
      [1.8, 6],
      [2.5, 7.3],
      [3.5, 8.4],
      [5, 9.4],
      [7, 10.05],
      [9.8, 10.5],
      [13.6, 10.6],
      [13.9, 10.9],
      [14.1, 10.7],
      [13.9, 10.4],
      [13.4, 10.3],
      [9.6, 10.2],
      [7, 9.8],
    ],
    STEEL,
    METAL + 0.12,
    36,
  );
  s.lathe(
    [X, 3.2, 0],
    [
      [7.6, 10],
      [7.9, 8.6],
      [7.5, 6],
      [8.2, 3],
      [8.4, 0],
    ],
    0xf1dca6,
    0.45,
    28,
  );
  s.tube(
    bend(
      [
        [X + 2.6, 14.6, 10],
        [X + 3.4, 15, 12.6],
        [X + 3.7, 12.6, 14],
        [X + 3.5, 9.6, 13],
        [X + 2.5, 8.6, 9.2],
      ],
      4,
    ),
    0.6,
    STEEL,
    POLISHED,
    10,
  );
}

/** A blender with a smoothie in its jug and its handle towards +X. */
export function blender({ s, glass }: Hands) {
  cast(
    s,
    [
      [0, 8.6, 8.6],
      [0.6, 9, 9],
      [6.5, 8.4, 8.4],
      [11, 7, 7],
      [11.9, 6.3, 6.3],
      [11.9, 0, 0],
    ],
    STEEL,
    BRUSHED,
    2.8,
    28,
  );
  s.lathe(
    [0, 12, 0],
    [
      [-0.2, 5.9],
      [0.3, 6],
      [0.4, 5.6],
      [2.4, 5.4],
      [2.9, 5.7],
      [3.4, 5.6],
      [3.5, 4.8],
      [3.5, 0],
    ],
    BLACK,
    0.4,
    32,
  );
  knob(s, [0, 5.2, 8.5], 2.5, 0.8);
  for (const x of [-5, 5])
    s.group([x, 5.2, 8.2], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 0.8, 1, BLACK, 0.2, 0.35, 14),
    );
  // The jug has thick walls.
  const JUG = 15.2;
  glass.lathe(
    [0, JUG, 0],
    [
      [0, 4.9],
      [0.5, 5.2],
      [17.6, 7.3],
      [18.6, 7.6],
      [18.8, 7.4],
      [18.4, 7.1],
      [17.6, 7],
      [0.9, 4.9],
    ],
    0xeef4f3,
    0.05,
    36,
  );
  s.lathe(
    [0, JUG, 0],
    [
      [0.5, 0],
      [0.5, 4.6],
      [0.9, 4.8],
      [10.6, 6],
    ],
    0xa93a63,
    0.3,
    32,
  );
  // Froth on top.
  s.lathe(
    [0, JUG, 0],
    [
      [10.6, 6],
      [11.7, 6.15],
      [11.7, 6.15],
      [11.9, 5.2],
      [11.8, 0],
    ],
    0xd98aa4,
    0.6,
    32,
  );
  // Marks that say how full it is.
  for (let i = 0; i < 5; i++) {
    const y = 3.4 + i * 2.9,
      r = 5.24 + y * 0.123,
      turn = i % 2 ? 0.16 : 0.26;
    const at = (a: number, up: number): Point => [
      Math.sin(a) * r,
      JUG + y + up,
      Math.cos(a) * r,
    ];
    s.quad(
      at(-turn, 0),
      at(turn, 0),
      at(turn, 0.22),
      at(-turn, 0.22),
      [0, 0, 1],
      0xffffff,
      0.5,
    );
  }
  rod(
    s,
    [
      [7.1, 32.5, 0],
      ...bend(
        [
          [7.2, 32.5, 0],
          [9.6, 32.6, 0],
          [11.6, 31, 0],
          [11.4, 25.6, 0],
          [9.8, 20.4, 0],
          [8.4, 18.9, 0],
          [5.6, 18.7, 0],
        ],
        3,
      ),
      [5.5, 18.7, 0],
    ],
    1.05,
    BLACK,
    0.4,
    12,
  );
  s.lathe(
    [0, JUG + 18.4, 0],
    [
      [-0.6, 0],
      [-0.6, 6.9],
      [-0.6, 6.9],
      [0.2, 7],
      [0.3, 7.9],
      [1.5, 7.9],
      [2, 7.4],
      [2.2, 4],
      [2.2, 3.4],
      [2.2, 3.4],
      [3.7, 3.2],
      [4, 2.8],
      [4, 0],
    ],
    BLACK,
    0.4,
    36,
  );
}

/** Kitchen scales with a dial and a steel bowl. */
export function scales(s: Sculpt) {
  cast(
    s,
    [
      [0, 9.4, 6.6],
      [1, 9.8, 7],
      [2.6, 8.6, 6],
      [5, 5.6, 5],
    ],
    MINT,
    0.16,
    3,
    28,
  );
  const mid = 10.4;
  s.group([0, mid, 0], [Math.PI / 2, 0, 0], () => {
    s.lathe(
      zero,
      [
        [-5.4, 0],
        [-5.4, 7],
        [-4.8, 7.8],
        [-4, 8.1],
        [5, 8.1],
        [5.4, 7.9],
      ],
      MINT,
      0.16,
      40,
    );
    s.lathe(
      zero,
      [
        [5.2, 8],
        [6, 7.9],
        [6.3, 7.5],
        [6, 7.1],
        [5.6, 7],
      ],
      STEEL,
      POLISHED,
      40,
    );
    s.lathe(
      zero,
      [
        [5.6, 7.1],
        [5.61, 0],
      ],
      0xf8f5ec,
      0.3,
      40,
    );
  });
  const FACE = 5.66;
  for (let i = 0; i < 40; i++) {
    const long = i % 5 ? 0.6 : 1.3;
    s.group([0, mid, FACE], [0, 0, (i / 40) * TAU], () =>
      s.quad(
        [-0.09, 6.4 - long, 0],
        [0.09, 6.4 - long, 0],
        [0.09, 6.4, 0],
        [-0.09, 6.4, 0],
        [0, 0, 1],
        BLACK,
        0.6,
      ),
    );
  }
  // The bowl is empty, so the hand points straight up.
  s.quad(
    [-0.35, mid - 1.6, FACE + 0.2],
    [0.35, mid - 1.6, FACE + 0.2],
    [0.08, mid + 5.6, FACE + 0.2],
    [-0.08, mid + 5.6, FACE + 0.2],
    [0, 0, 1],
    0xc0341f,
    0.4,
  );
  s.group([0, mid, FACE], [Math.PI / 2, 0, 0], () =>
    s.cylinder([0, 0.2, 0], 0.7, 0.5, STEEL, 0.15, POLISHED, 16),
  );
  // The post, the plate and the bowl on it.
  s.cylinder([0, 19, 0], 1.6, 2.6, STEEL, 0.1, POLISHED, 16);
  s.cylinder([0, 20.4, 0], 5.4, 0.6, MINT, 0.2, 0.16, 28);
  s.lathe(
    [0, 20.6, 0],
    [
      [0, 0],
      [0, 5],
      [0.3, 6],
      [1.3, 7.8],
      [2.7, 9.4],
      [4.6, 10.8],
      [6.6, 11.6],
      [6.9, 12],
      [7.05, 11.8],
      [6.8, 11.4],
      [4.4, 10.4],
      [2, 8.2],
      [0.8, 5.8],
      [0.6, 4.4],
      [0.6, 0],
    ],
    STEEL,
    METAL + 0.14,
    44,
  );
}

import {
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import { leaf } from "../kit/household";
import { zero, box, sheet, bend } from "../kit/shapes";
import { CLOTH, LEAF, METAL, WICKER, WOOD } from "../kit/surface";

// The sink and what stands or hangs round it, in centimetres. Each thing stands
// at 0, 0, 0. If it belongs against a wall, the wall is at Z 0 and it faces +Z.

const STEEL = 0xc3c6c7;
const CHROME = 0xcfd2d4;
const POLISHED = METAL + 0.07;
const SATIN = METAL + 0.24;
const BLACK = 0x1b1b1c;
const HOLE = 0x141516;
const OAK = 0xc69d6d;
const WALNUT = 0x7d5637;
const BEECH = 0xd9b88a;
const CORK = 0xc49a68;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const CHINA = 0xf4f2ec;
const GLAZE = 0.1;
const CREAM = 0xeee8da;
const NAVY = 0x35496b;
const BLUE = 0x2b6f95;
const MUSTARD = 0xd9a441;
const CORAL = 0xc4573f;
const CLAY = 0xb96f4e;
const SOIL = 0x38291e;
const CLEAR = 0xf2f6f5;
/** How much of what's behind it clear glass hides. */
const THIN = 0.06;

/** A box's outline with round corners, or an oval if it has no `r`. `a` and `b`
 * are half its width and depth, and `x` and `z` are where its middle is. */
interface Outline {
  y: number;
  a: number;
  b: number;
  r?: number;
  x?: number;
  z?: number;
}

/** A point on an outline. `u` goes round it once, from X to Z. Each quarter has
 * `steps` in its corner and one for the straight line to the next. */
function along(
  { a, b, r, x = 0, z = 0 }: Outline,
  u: number,
  steps: number,
): [number, number] {
  if (r === undefined)
    return [x + a * Math.cos(u * TAU), z + b * Math.sin(u * TAU)];
  const at = (u - Math.floor(u)) * 4,
    quarter = Math.floor(at),
    t = (at - quarter) * (steps + 1);
  const corner = (n: number, share: number): [number, number] => {
    const right = n === 0 || n === 3 ? 1 : -1,
      ahead = n < 2 ? 1 : -1,
      turn = ((n + share) * Math.PI) / 2;
    return [
      x + right * (a - r) + Math.cos(turn) * r,
      z + ahead * (b - r) + Math.sin(turn) * r,
    ];
  };
  if (t <= steps) return corner(quarter, t / steps);
  const from = corner(quarter, 1),
    to = corner((quarter + 1) % 4, 0),
    k = t - steps;
  return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
}

/** A skin over outlines that go up the outside, over the rim and down the
 * inside. The same outline twice makes a sharp edge. It can cover a part of the
 * way round, from 0 to 1. */
function loft(
  s: Sculpt,
  outlines: Outline[],
  paint: Paint,
  finish: number,
  steps = 4,
  [first, last]: [number, number] = [0, 1],
) {
  const rows = outlines.length - 1;
  sheet(
    s,
    Math.round(4 * (steps + 1) * (last - first)),
    rows,
    (u, v) => {
      const i = Math.min(rows - 1, Math.floor(v * rows)),
        t = v * rows - i;
      const low = outlines[i]!,
        high = outlines[i + 1]!;
      const turn = first + (last - first) * u;
      const from = along(low, turn, steps),
        to = along(high, turn, steps);
      return [
        from[0] + (to[0] - from[0]) * t,
        low.y + (high.y - low.y) * t,
        from[1] + (to[1] - from[1]) * t,
      ];
    },
    paint,
    finish,
  );
}

/** Where a skin closes. */
const shut = (y: number): Outline => ({ y, a: 0.01, b: 0.01, r: 0.005 });
/** The outlines of something round, from its heights and radii. */
const circles = (rows: [number, number][]) =>
  rows.map(([y, r]): Outline => ({ y, a: r, b: r }));

/** A bottle or a jar of clear glass, which is filled up to one of its outlines,
 * if any. What else belongs to it is drawn in its own directions. */
function vessel(
  { s, glass }: Hands,
  at: Point,
  turn: number,
  skin: Outline[],
  steps: number,
  level: number,
  paint: Paint,
  finish: number,
  rest: () => void,
) {
  glass.group(at, [0, turn, 0], () => loft(glass, skin, CLEAR, THIN, steps));
  s.group(at, [0, turn, 0], () => {
    if (level) {
      const gap = 0.14;
      const inside = skin.slice(0, level + 1).map((row, i): Outline => ({
        ...row,
        y: i ? row.y : row.y + gap,
        a: row.a - gap,
        b: row.b - gap,
        ...(row.r === undefined ? {} : { r: row.r - gap }),
      }));
      const top = inside.at(-1)!;
      loft(s, [...inside, top, shut(top.y)], paint, finish, steps);
    }
    rest();
  });
}

/** The bowl of a spoon. It's open towards +Y, with its rim at Y 0. */
function scoop(
  s: Sculpt,
  a: number,
  b: number,
  deep: number,
  wall: number,
  paint: Paint,
  finish: number,
  steps = 3,
) {
  const at = (share: number, inside: number): Outline => {
    const turn = (share * Math.PI) / 2,
      out = Math.max(0.01, Math.sin(turn));
    return {
      y: (inside - deep) * Math.cos(turn),
      a: (a - inside) * out,
      b: (b - inside) * out,
    };
  };
  loft(
    s,
    [
      ...[0, 0.35, 0.65, 0.88, 1].map((share) => at(share, 0)),
      ...[1, 0.75, 0.4, 0].map((share) => at(share, wall)),
    ],
    paint,
    finish,
    steps,
  );
}

/** A side view, as [z, y] from the front over the top to the back, made `wide`
 * along X. Its edges are cut off a little. The same point twice makes a sharp
 * corner. */
function profile(
  s: Sculpt,
  points: [number, number][],
  wide: number,
  paint: Paint,
  finish: number,
  cut = 0.25,
) {
  const n = points.length;
  const middle = [0, 1].map(
    (k) => points.reduce((sum, p) => sum + p[k]!, 0) / n,
  ) as [number, number];
  const rows = [
    [-wide / 2, Infinity],
    [-wide / 2, cut],
    [cut - wide / 2, 0],
    [wide / 2 - cut, 0],
    [wide / 2, cut],
    [wide / 2, Infinity],
  ] as const;
  const at = (i: number, row: number): Point => {
    const [z, y] = points[((i % n) + n) % n]!,
      [x, inset] = rows[row]!;
    const to = [middle[0] - z, middle[1] - y] as const;
    const k = Math.min(1, inset / Math.hypot(...to));
    return [x, y + to[1] * k, z + to[0] * k];
  };
  const mix = (a: Point, b: Point, t: number) =>
    a.map((v, k) => v + (b[k]! - v) * t) as Point;
  sheet(
    s,
    n,
    rows.length - 1,
    (u, v) => {
      const i = Math.floor(u * n),
        j = Math.min(rows.length - 2, Math.floor(v * (rows.length - 1)));
      const across = v * (rows.length - 1) - j;
      return mix(
        mix(at(i, j), at(i + 1, j), u * n - i),
        mix(at(i, j + 1), at(i + 1, j + 1), u * n - i),
        across,
      );
    },
    paint,
    finish,
  );
}

/** Rounds the corners of a side view. */
function rounded(corners: [number, number][], r: number, steps = 3) {
  const n = corners.length;
  return corners.flatMap((p, i) => {
    const towards = (q: [number, number]): [number, number] => {
      const k = r / Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const from = towards(corners[(i + n - 1) % n]!),
      to = towards(corners[(i + 1) % n]!);
    return Array.from({ length: steps + 1 }, (_, j): [number, number] => {
      const t = j / steps,
        a = (1 - t) ** 2,
        b = 2 * t * (1 - t),
        c = t * t;
      return [
        a * from[0] + b * p[0] + c * to[0],
        a * from[1] + b * p[1] + c * to[1],
      ];
    });
  });
}

/** A label on the front of something round, over a share of the way round. */
function label(
  s: Sculpt,
  r: number,
  from: number,
  to: number,
  paint: Paint,
  share = 0.3,
) {
  sheet(
    s,
    Math.ceil(share * 26),
    1,
    (u, v) => {
      const a = Math.PI / 2 + (u - 0.5) * TAU * share;
      return [Math.cos(a) * r, from + (to - from) * v, Math.sin(a) * r];
    },
    paint,
    0.5,
  );
}

/** One long bowl in a rim that lies on the worktop at Y 0 and is 2 mm thick. The
 * worktop needs a hole that is a little smaller than the rim. */
export function sink(s: Sculpt, width = 128, depth = 66, deep = 25) {
  const top = 0.2,
    border = 2.6,
    lip = 0.7,
    lean = 1.2,
    round = 4.5,
    floor = 1.3 - deep;
  const ring = (y: number, inset: number, r: number): Outline => ({
    y,
    a: width / 2 - inset,
    b: depth / 2 - inset,
    r: r - inset,
  });
  const rim = (y: number, inset: number) => ring(y, inset, 4);
  const wall = (y: number, inset: number) =>
    ring(y, border + inset, border + 9);
  const quarter = (steps: number) =>
    Array.from({ length: steps }, (_, i) => ((i + 1) / steps) * (Math.PI / 2));
  loft(
    s,
    [
      rim(0, 0),
      rim(top / 2, 0),
      rim(top, top),
      rim(top, top),
      wall(top, 0),
      ...quarter(2).map((t) =>
        wall(top - lip * (1 - Math.cos(t)), lip * Math.sin(t)),
      ),
      wall(floor + round, lip + lean),
      ...quarter(4).map((t) =>
        wall(
          floor + round * (1 - Math.sin(t)),
          lip + lean + round * (1 - Math.cos(t)),
        ),
      ),
      // The floor falls towards the drain.
      { y: floor - 0.45, a: 12, b: 12, r: 11 },
      { y: floor - 0.8, a: 5.6, b: 5.6, r: 5.6 },
    ],
    STEEL,
    SATIN,
    7,
  );
  drain(s, -deep);
}

/** A drain with a strainer that lies below its ring. */
function drain(s: Sculpt, y: number) {
  s.lathe(
    [0, y, 0],
    [
      [0.45, 5.9],
      [0.62, 5.65],
      [0.64, 5.1],
      [0.5, 4.7],
      [0.12, 4.45],
      [0.05, 4.1],
      [0, 0],
    ],
    CHROME,
    POLISHED,
    30,
  );
  for (const [r, count] of [
    [1.5, 6],
    [2.7, 12],
    [3.7, 16],
  ] as const)
    for (let i = 0; i < count; i++)
      s.lathe(
        [
          Math.cos((i / count) * TAU) * r,
          y + 0.13,
          Math.sin((i / count) * TAU) * r,
        ],
        [
          [0, 0.3],
          [0, 0],
        ],
        HOLE,
        0.8,
        7,
      );
  s.lathe(
    [0, y, 0],
    [
      [0, 0.62],
      [0.3, 0.6],
      [0.42, 0.4],
      [0.42, 0],
    ],
    CHROME,
    POLISHED,
    14,
  );
}

/** A mixer tap, 38 cm high, that reaches 20 cm over the sink. */
export function mixer(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 2.95],
      [0.45, 2.95],
      [0.7, 2.7],
      [0.7, 2.35],
      [0.7, 2.35],
      [11, 2.35],
      [11.25, 2.1],
      [11.25, 1.75],
      [11.25, 1.75],
      [11.6, 1.75],
      [11.6, 2],
      [11.6, 2],
      [12.6, 2],
      [13, 1.7],
      [13.1, 1.2],
    ],
    CHROME,
    POLISHED,
    32,
  );
  const r = 1.25,
    bow = 9.8,
    middle = 38 - r - bow;
  s.tube(
    [
      [0, 12.8, 0],
      ...Array.from({ length: 19 }, (_, i): Point => {
        const a = (i / 18) * Math.PI;
        return [0, middle + Math.sin(a) * bow, bow * (1 - Math.cos(a))];
      }),
      [0, 23.6, bow * 2],
    ],
    r,
    CHROME,
    POLISHED,
    16,
  );
  s.lathe(
    [0, 0, bow * 2],
    [
      [20.4, 1.1],
      [20.3, 1.45],
      [20.5, 1.6],
      [23.6, 1.6],
      [23.9, 1.4],
      [23.9, 1.2],
    ],
    CHROME,
    POLISHED,
    24,
  );
  s.lathe(
    [0, 20.6, bow * 2],
    [
      [0, 0],
      [0, 1.15],
    ],
    HOLE,
    0.7,
    16,
  );
  // The lever turns on a barrel at the side.
  s.group([0, 6.6, 0], [0, 0, -Math.PI / 2], () =>
    s.lathe(
      zero,
      [
        [1.6, 1.85],
        [3.4, 1.85],
        [3.4, 1.7],
        [3.4, 1.7],
        [3.6, 1.7],
        [3.6, 1.85],
        [3.6, 1.85],
        [5.6, 1.85],
        [5.9, 1.6],
        [5.95, 0],
      ],
      CHROME,
      POLISHED,
      26,
    ),
  );
  s.tube(
    bend(
      [
        [4.8, 7.4, 0],
        [5.2, 9.4, 0],
        [6.6, 12.6, 0],
        [8.4, 16, 0],
      ],
      4,
    ),
    [0.62, 0.6, 0.58, 0.55, 0.52, 0.5, 0.49, 0.48, 0.48, 0.48, 0.49, 0.5, 0.52],
    CHROME,
    POLISHED,
    12,
  );
  s.ball([8.4, 16, 0], 0.52, CHROME, POLISHED, 12);
}

/** Glazed china, as heights and radii: from the middle of its foot to the edge,
 * and back in from there. */
function crockery(
  s: Sculpt,
  outside: [number, number][],
  inside: [number, number][],
  sides: number,
  paint: Paint,
  rim: Paint,
) {
  const edge = outside.at(-1)!,
    back = inside[0]!;
  s.lathe(zero, outside, paint, GLAZE, sides);
  s.lathe(
    zero,
    [
      edge,
      [Math.max(edge[0], back[0]) + 0.12, (edge[1] + back[1]) / 2 + 0.06],
      back,
    ],
    rim,
    GLAZE,
    sides,
  );
  s.lathe(zero, inside, paint, GLAZE, sides);
}

/** A plate that is `r` wide from its middle. */
function plate(s: Sculpt, r: number, paint: Paint, rim: Paint) {
  crockery(
    s,
    [
      [0.3, 0],
      [0.3, r * 0.52],
      [0, r * 0.55],
      [0, r * 0.59],
      [0.7, r * 0.66],
      [2.2, r],
    ],
    [
      [2.35, r * 0.95],
      [1.25, r * 0.7],
      [0.75, r * 0.6],
      [0.7, 0],
    ],
    r > 10 ? 28 : 24,
    paint,
    rim,
  );
}

/** A plate that faces +X and leans back on the arch behind it. The wires that
 * both stand on are at Y 0. */
function racked(
  s: Sculpt,
  at: Point,
  turn: number,
  wire: (path: Point[]) => void,
  r: number,
  paint: Paint,
  rim: Paint,
) {
  const lean = 0.16;
  s.group(at, [0, turn, 0], () => {
    wire([
      [-3.9, -0.24, -6],
      [-3.9, 6.36, -6],
      [-3.9, 7.16, -5.2],
      [-3.9, 7.16, 5.2],
      [-3.9, 6.36, 6],
      [-3.9, -0.24, 6],
    ]);
    s.group(
      [
        -Math.sin(lean) * r - Math.cos(lean) * 2.2,
        Math.cos(lean) * r - Math.sin(lean) * 2.2,
        0,
      ],
      [0, 0, lean - Math.PI / 2],
      () => plate(s, r, paint, rim),
    );
  });
}

function bowl(s: Sculpt, paint: Paint, rim: Paint) {
  crockery(
    s,
    [
      [0.4, 0],
      [0.4, 2.9],
      [0, 3.1],
      [0, 3.5],
      [0.9, 3.9],
      [2.4, 5.3],
      [4.6, 6.2],
      [6.8, 6.5],
    ],
    [
      [6.8, 6.2],
      [3, 5.2],
      [1, 3],
      [0.8, 0],
    ],
    24,
    paint,
    rim,
  );
}

function mug(s: Sculpt, paint: Paint) {
  s.lathe(
    zero,
    [
      [0.3, 0],
      [0.3, 2.7],
      [0, 2.9],
      [0, 3.3],
      [0.7, 3.9],
      [2, 4.1],
      [9.2, 4.1],
      [9.4, 3.95],
      [9.2, 3.8],
      [0.8, 3.5],
      [0.8, 0],
    ],
    paint,
    GLAZE,
    20,
  );
  s.tube(
    bend(
      [
        [3.9, 7.8, 0],
        [6, 7.9, 0],
        [6.9, 5.8, 0],
        [6.1, 3.2, 0],
        [3.9, 2.4, 0],
      ],
      2,
    ),
    0.55,
    paint,
    GLAZE,
    8,
  );
}

/** A glass that stands upside down. */
function upended(glass: Sculpt, at: Point) {
  glass.lathe(
    at,
    [
      [0, 3.3],
      [0.15, 3.5],
      [11.6, 2.9],
      [12, 2.6],
      [12, 0],
    ],
    CLEAR,
    0.09,
    18,
  );
  glass.lathe(
    at,
    [
      [0, 3.3],
      [10.6, 2.65],
      [10.6, 0],
    ],
    CLEAR,
    0.05,
    18,
  );
}

/** A rack with two shelves that stands on feet over a sink. A road runs through
 * it along X, so there is nothing below `clear` but its feet, at the ends of its
 * depth. The plates face -X, where the road comes from. */
export function rackOver(
  { s, glass }: Hands,
  width = 52,
  depth = 72,
  clear = 24,
) {
  const x = width / 2 - 1.4,
    z = depth / 2 - 1.4,
    low = clear + 0.6,
    high = low + 24,
    top = clear + 36.4;
  const bar = (r: number, sides: number) => (path: Point[]) =>
    s.tube(path, r, BLACK, 0.35, sides);
  const frame = bar(1, 10),
    rail = bar(0.6, 8),
    wire = bar(0.24, 5);
  // At each end, two legs and what joins them are one bent tube.
  const corner = 4;
  const bent = (middle: number, from: number, end: number) =>
    Array.from({ length: 5 }, (_, i): Point => {
      const a = from - (i / 4) * (Math.PI / 2);
      return [
        middle + Math.cos(a) * corner,
        top - corner + Math.sin(a) * corner,
        end,
      ];
    });
  for (const end of [-z, z]) {
    frame([
      [-x, 1.5, end],
      ...bent(corner - x, Math.PI, end),
      ...bent(x - corner, Math.PI / 2, end),
      [x, 1.5, end],
    ]);
    for (const y of [low, low + 14, high])
      rail([
        [-x, y, end],
        [x, y, end],
      ]);
    for (const side of [-x, x])
      s.lathe(
        [side, 0, end],
        [
          [0, 1.35],
          [1.7, 1.35],
          [2, 0.9],
        ],
        BLACK,
        0.8,
        10,
      );
  }
  frame([
    [x - corner, top, -z],
    [x - corner, top, z],
  ]);
  // The wires of a shelf lie on its rails and turn up at both ends, where a
  // longer one holds them together.
  const shelf = (from: number, y: number, lip: number, gap: number) => {
    const across = (at: number, up: number): Point[] => [
      [at, y + up, -z],
      [at, y + up, z],
    ];
    for (const side of [from, x]) {
      rail(across(side, 0));
      wire([
        [side, y, -z],
        [side, y + lip, 0.6 - z],
        [side, y + lip, z - 0.6],
        [side, y, z],
      ]);
    }
    for (const share of [0.25, 0.5, 0.75])
      wire(across(from + (x - from) * share, 0.36));
    for (let k = -30; k <= 30; k += gap)
      wire([
        [from, y + lip, k],
        [from, y + 0.84, k],
        [x, y + 0.84, k],
        [x, y + lip, k],
      ]);
    return y + 1.08;
  };
  const on = shelf(-x, low, 5, 3),
    over = shelf(3, high, 3, 6);

  for (const [i, paint] of [BLUE, CHINA, BLUE].entries())
    racked(s, [i * 4.2 - 20.5, on, -15], Math.PI, wire, 13, paint, NAVY);
  for (const [i, paint] of [MUSTARD, CHINA].entries())
    racked(s, [i * 4.2 - 20.5, on, 9], Math.PI, wire, 10, paint, NAVY);
  for (const [at, turn, paint] of [
    [[-18.4, 25], -0.5, CORAL],
    [[16, 0], 2.4, MUSTARD],
    [[11, 14], 0.7, BLUE],
  ] as const)
    s.group([at[0], on + 9.4, at[1]], [Math.PI, turn, 0], () => mug(s, paint));
  s.group([13, on + 6.9, -17], [Math.PI, 0, 0], () => bowl(s, CHINA, NAVY));
  // Each glass stands on two wires.
  for (const [i, k] of [-27, -15, -3, 9, 21].entries())
    upended(glass, [i % 2 ? 14.6 : 7.6, over, k]);

  // Forks and knives in a cup that hangs on the rail at one end.
  const cup = -7;
  s.group([cup, clear + 2.6, z - 4.6], zero, () => cutlery(s));
  for (const side of [-1.6, 1.6])
    s.tube(
      [
        [cup + side, low + 11, z - 1.2],
        [cup + side, low + 14, z - 1.2],
        [cup + side, low + 14.7, z - 0.7],
        [cup + side, low + 14.78, z],
        [cup + side, low + 14.6, z + 0.7],
        [cup + side, low + 13.2, z + 0.8],
      ],
      0.18,
      CHROME,
      POLISHED,
      5,
    );
  // A board on a hook over the top at the other end.
  const board = -10;
  s.group([board, top - 32.4, 1.6 - z], [Math.PI / 2, 0, 0], () =>
    plank(s, 21, 30, 1.8, 3, BEECH, { x: 0, z: 3, r: 1.2 }),
  );
  s.tube(
    [
      ...[3.5, 2.6, 1.7, 0.9, 0].map((a): Point => [
        board,
        top + Math.sin(a) * 1.2,
        Math.cos(a) * 1.2 - z,
      ]),
      [board, top - 3.9, 1.3 - z],
      [board, top - 4.4, 1.8 - z],
      [board, top - 4.4, 3.4 - z],
      [board, top - 3.7, 3.8 - z],
    ],
    0.2,
    CHROME,
    POLISHED,
    5,
  );
}

/** Knives, forks and spoons in a steel cup with holes. */
function cutlery(s: Sculpt) {
  const r = 3.7;
  s.lathe(
    zero,
    [
      [0, 0],
      [0, r],
      [0, r],
      [11.4, r],
      [11.6, r - 0.1],
      [11.4, r - 0.2],
      [1, r - 0.2],
    ],
    STEEL,
    SATIN,
    28,
  );
  for (let i = 0; i < 40; i++) {
    const row = i % 4,
      a = ((Math.floor(i / 4) + (row % 2) / 2) / 10) * TAU;
    s.group(
      [Math.cos(a) * r, 2.5 + row * 2, Math.sin(a) * r],
      [Math.PI / 2, Math.PI / 2 - a, 0],
      () =>
        s.lathe(
          zero,
          [
            [0.05, 0.42],
            [0.05, 0],
          ],
          HOLE,
          0.8,
          7,
        ),
    );
  }
  const rand = seedRandom(12);
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * TAU + 0.3,
      lean = 0.12 + rand() * 0.12,
      out = 2.6 - 11 * Math.tan(lean);
    s.group(
      [Math.sin(turn) * out, 0.4 - rand(), Math.cos(turn) * out],
      [lean, turn, 0],
      () => {
        s.tube(
          [
            [0, 1, 0],
            [0, 9, 0],
            [0, 14.5, 0],
          ],
          [0.55, 0.42, 0.3],
          CHROME,
          POLISHED,
          6,
        );
        s.group([0, 14, 0], [0, rand() * 1.5, 0], () =>
          [spoon, fork, blade][i % 3]!(s),
        );
      },
    );
  }
}

/** What's at the end of each, from its neck up. */
function spoon(s: Sculpt) {
  s.group([0, 2.9, 0], [Math.PI / 2, 0, 0], () =>
    scoop(s, 1.7, 2.6, 0.8, 0.12, CHROME, POLISHED, 2),
  );
}
function fork(s: Sculpt) {
  box(s, [0, 1.6, 0], [2, 2.4, 0.2], CHROME, 0, POLISHED);
  for (let i = 0; i < 4; i++)
    s.tube(
      [
        [(i - 1.5) * 0.6, 2.6, 0],
        [(i - 1.5) * 0.58, 4.8, 0.3],
        [(i - 1.5) * 0.56, 6.6, 0.1],
      ],
      [0.18, 0.16, 0.08],
      CHROME,
      POLISHED,
      5,
    );
}
function blade(s: Sculpt) {
  loft(
    s,
    [
      { y: 0, a: 0.4, b: 0.16, r: 0.05 },
      { y: 1, a: 0.85, b: 0.12, r: 0.05 },
      { y: 6, a: 0.95, b: 0.08, r: 0.05 },
      { y: 7.6, a: 0.6, b: 0.06, r: 0.05, x: 0.2 },
      { y: 8, a: 0.1, b: 0.05, r: 0.04, x: 0.3 },
    ],
    CHROME,
    POLISHED,
    1,
  );
}

/** Washing-up liquid, a sponge and a brush in its pot. */
export function washingUp(hands: Hands) {
  const { s } = hands;
  const skin: Outline[] = [
    { y: 0, a: 3.6, b: 2.2 },
    { y: 0.5, a: 4, b: 2.6 },
    { y: 5, a: 4.1, b: 2.7 },
    { y: 9, a: 3.7, b: 2.5 },
    { y: 13, a: 3.6, b: 2.4 },
    { y: 15.6, a: 3.7, b: 2.4 },
    { y: 17.8, a: 3.2, b: 2.2 },
    { y: 19.6, a: 2, b: 1.7 },
    { y: 20.6, a: 1.3, b: 1.3 },
  ];
  vessel(hands, [-8.5, 0, -1], 0.12, skin, 6, 5, 0x3fa33b, 0.12, () => {
    // The label goes round the front, with a lemon on it.
    const front = (rows: Outline[], out: number, paint: Paint) =>
      loft(
        s,
        rows.map((row) => ({ ...row, a: row.a + out, b: row.b + out })),
        paint,
        0.4,
        6,
        [2 / 28, 12 / 28],
      );
    front(skin.slice(2, 5), 0.08, 0xfbfaf4);
    front([skin[2]!, { y: 6.6, a: 3.94, b: 2.62 }], 0.15, 0x2e7d32);
    s.egg([0, 10, 2.53], [1.6, 1.2, 0.22], 0xf0c419, 0.4, 16);
    s.egg([1.25, 11.1, 2.41], [0.8, 0.34, 0.2], 0x2e7d32, 0.4, 10);
    s.cylinder([0, 21.5, 0], 1.7, 2.2, 0xf6f6f2, 0.3, 0.3, 24);
    s.lathe(
      [0, 22.6, 0],
      [
        [0, 1],
        [0.5, 0.7],
        [1.5, 0.6],
        [1.6, 0.45],
        [1.6, 0],
      ],
      0x2e7d32,
      0.3,
      14,
    );
  });
  s.group([0.6, 0, 4], [0, 0.35, 0], () => {
    box(s, [0, 1.35, 0], [11, 2.7, 7], 0xf2cf52, 0.5, CLOTH);
    box(s, [0, 3.05, 0], [10.9, 0.8, 6.9], 0x2f6b3c, 0.25, CLOTH);
    // Pores along the sides that can be seen.
    const rand = seedRandom(4);
    for (let i = 0; i < 15; i++) {
      const side = i % 2 ? 1 : -1,
        long = i < 10;
      const r = 0.16 + rand() * 0.24,
        along = (rand() - 0.5) * (long ? 9.6 : 5.6),
        y = 0.6 + rand() * 1.6;
      s.egg(
        long ? [along, y, side * 3.5] : [side * 5.5, y, along],
        long ? [r, r * 0.8, 0.09] : [0.09, r * 0.8, r],
        0xb98f22,
        CLOTH,
        6,
      );
    }
  });
  s.group([9, 0, -1.5], zero, () => {
    s.lathe(
      zero,
      [
        [0, 0],
        [0, 3.7],
        [0.5, 4.1],
        [8.6, 4.5],
        [9, 4.35],
        [8.7, 4.1],
        [1, 3.7],
        [0.9, 0],
      ],
      0xdfe5e2,
      0.16,
      32,
    );
    // The brush stands on its handle.
    s.group([-1.8, 1, -1.2], [0.1, 0.4, -0.24], () => {
      s.tube(
        [0, 6, 12, 17, 20].map((y): Point => [0, y, 0]),
        [0.75, 0.6, 0.55, 0.65, 0.8],
        BEECH,
        GRAIN_Y,
        12,
      );
      s.group([0, 21.6, 0.5], [1.25, 0, 0], () => {
        s.lathe(
          zero,
          [
            [-1, 0],
            [-1, 2],
            [-0.6, 2.8],
            [0.4, 2.9],
            [0.6, 2.7],
            [0.6, 0],
          ],
          BEECH,
          GRAIN_Y,
          24,
        );
        // Tufts of bristles, which spread towards their ends.
        for (const [count, r] of [
          [1, 0],
          [6, 0.8],
          [12, 1.55],
          [18, 2.25],
        ] as const)
          for (let i = 0; i < count; i++) {
            const turn = (i / count) * TAU;
            s.group(
              [Math.sin(turn) * r, 0.5, Math.cos(turn) * r],
              [r * 0.11, turn, 0],
              () =>
                s.lathe(
                  zero,
                  [
                    [0, 0.26],
                    [2.4, 0.42],
                    [2.4, 0.42],
                    [2.5, 0],
                  ],
                  0xf3efe2,
                  CLOTH,
                  7,
                ),
            );
          }
      });
    });
  });
}

/** Where a cloth's middle is, how far it hangs in front and behind, and how far
 * its folds stand out from the rail. */
interface Cloth {
  x: number;
  wide: number;
  front: number;
  back: number;
  slack: number;
  seed: number;
}

/** How far each band of a cloth reaches, as a share of the whole, and its color. */
type Bands = [number, Paint][];

/** How far a rail for towels is from the wall. */
const OUT = 4;

/** A cloth over a rail at Y 0, `OUT` from the wall. Along V, its first half hangs
 * in front, a quarter goes over the rail and the rest hangs behind it. Its bands
 * run up it, or else across it. `fine` is into how many steps it's divided. */
function hang(
  s: Sculpt,
  { x, wide, front, back, slack, seed }: Cloth,
  r: number,
  bands: Bands,
  across: boolean,
  fine: number,
) {
  const cloth = (u: number, v: number): Point => {
    const drop = v < 0.5 ? front * (1 - v * 2) : back * Math.max(0, v * 4 - 3);
    const loose = Math.min(1, drop / 26) ** 0.8;
    const wave =
      Math.sin(u * 10 + seed) * 0.8 + Math.sin(u * 23 + seed * 3) * 0.32;
    const over = Math.min(1, Math.max(0, v * 4 - 2)) * Math.PI;
    return [
      x + (0.5 - u) * wide * (0.97 + 0.03 * loose),
      Math.sin(over) * r - drop + Math.sin(u * 7 + seed) * 0.35 * loose,
      OUT + Math.cos(over) * r + (v < 0.5 ? 1 : -0.5) * loose * (wave + slack),
    ];
  };
  const steps = (share: number) => Math.ceil(share * fine - 0.01);
  let from = 0;
  for (const [to, paint] of bands) {
    const a = from,
      part = to - from;
    if (across)
      sheet(
        s,
        fine,
        steps(part),
        (u, v) => cloth(u, a + part * v),
        paint,
        CLOTH,
      );
    else
      sheet(
        s,
        steps(part),
        fine,
        (u, v) => cloth(a + part * u, v),
        paint,
        CLOTH,
      );
    from = to;
  }
}

/** Two tea towels, folded lengthwise, over a rail that is 50 cm long. */
export function teaTowels(s: Sculpt) {
  const r = 0.75;
  s.tube(
    [
      [-25, 0, OUT],
      [25, 0, OUT],
    ],
    r,
    CHROME,
    POLISHED,
    14,
  );
  for (const x of [-24.4, 24.4]) {
    s.group([x, 0, 0], [Math.PI / 2, 0, 0], () =>
      s.lathe(
        zero,
        [
          [0, 1.8],
          [0.5, 1.7],
          [0.6, 0.65],
          [0.6, 0.65],
          [OUT, 0.65],
        ],
        CHROME,
        POLISHED,
        20,
      ),
    );
    s.ball([x + Math.sign(x) * 0.6, 0, OUT], r, CHROME, POLISHED, 10);
  }
  const linen = 0xf3efe6,
    red = 0xb5473c;
  const up: Bands = [
    [0.06, linen],
    [0.09, NAVY],
    [0.12, linen],
    [0.2, NAVY],
    [0.23, linen],
    [0.26, NAVY],
    [0.74, linen],
    [0.77, NAVY],
    [0.8, linen],
    [0.88, NAVY],
    [0.91, linen],
    [0.94, NAVY],
    [1, linen],
  ];
  const hems: Bands = [
    [0.04, CREAM],
    [0.06, red],
    [0.08, CREAM],
    [0.14, red],
    [0.16, CREAM],
    [0.18, red],
    // The front, what's over the rail and the back.
    [0.5, CREAM],
    [0.75, CREAM],
    [1, CREAM],
  ];
  const left = { x: -11, wide: 21, front: 34, back: 29, slack: 0.9, seed: 1 },
    right = { x: 12, wide: 20, front: 30, back: 33, slack: 0.9, seed: 5 };
  hang(s, left, r + 0.45, up, false, 20);
  hang(s, right, r + 0.45, hems, true, 20);
  // The other half of each, behind it.
  hang(
    s,
    { ...left, x: -11.4, front: 33, slack: 0.3 },
    r + 0.25,
    [[1, linen]],
    false,
    12,
  );
  hang(
    s,
    { ...right, x: 12.4, front: 29, slack: 0.3 },
    r + 0.25,
    [[1, CREAM]],
    false,
    12,
  );
}

/** A handle with rivets, from where the blade enters it at Y 0. */
function grip(s: Sculpt, long: number, thick: number, wide: number) {
  box(s, [0, 0.2, 0], [thick * 0.9, 1.2, wide * 0.82], CHROME, 0, POLISHED);
  loft(
    s,
    [
      [0.7, 0.86, 0.8],
      [0.8, 1, 0.92],
      [long * 0.3, 1, 1],
      [long * 0.62, 0.94, 0.9],
      [long * 0.86, 1.04, 1.1],
      [long * 0.97, 0.96, 1.08],
      [long, 0.6, 0.8],
      [long, 0.02, 0.02],
    ].map(([y, a, b]) => ({
      y: y!,
      a: (thick / 2) * a!,
      b: (wide / 2) * b!,
      r: Math.min(a!, b!) * thick * 0.24,
    })),
    0x232324,
    0.42,
    2,
  );
  for (const y of [0.22, 0.5, 0.78])
    for (const side of [-1, 1])
      s.group(
        [side * (thick / 2 + 0.06), y * long, 0],
        [0, 0, (-side * Math.PI) / 2],
        () =>
          s.lathe(
            zero,
            [
              [0, 0.25],
              [0, 0],
            ],
            CHROME,
            POLISHED,
            8,
          ),
      );
}

/** A slanted block with five knives, a steel and four steak knives. */
export function knifeBlock(s: Sculpt) {
  const lean = 0.62,
    up = Math.cos(lean),
    ahead = Math.sin(lean);
  /** The upper end of its back, and how deep the block is along its top. */
  const back = 19.5,
    deep = 13.5,
    foot = -9;
  const tip: [number, number] = [foot + back * ahead, back * up];
  const nose: [number, number] = [tip[0] + deep * up, tip[1] - deep * ahead];
  profile(
    s,
    rounded([[nose[0] - (nose[1] / up) * ahead, 0], nose, tip, [foot, 0]], 0.7),
    12,
    WALNUT,
    GRAIN_Y,
    0.35,
  );
  // On its top, Y points out along the knives and Z down the slope.
  s.group([0, tip[1], tip[0]], [lean, 0, 0], () => {
    const slot = (x: number, z: number, wide: number) =>
      box(s, [x, 0, z], [0.45, 0.12, wide], HOLE, 0, 0.9);
    for (const [x, long, wide] of [
      [-3.9, 11.5, 2.6],
      [-1.3, 11, 2.4],
      [1.3, 11, 2.3],
    ] as const) {
      slot(x, 3, 4);
      s.group([x, 0.2, 2.8], zero, () => grip(s, long, 1.45, wide));
    }
    // The steel that sharpens them has a round handle.
    s.lathe(
      [4, 0, 2.6],
      [
        [0, 0.45],
        [0.6, 0.45],
        [0.6, 1.05],
        [1.2, 1.15],
        [5, 0.95],
        [9.4, 1.1],
        [10, 0.8],
        [10.1, 0],
      ],
      0x232324,
      0.42,
      16,
    );
    s.group([4, 10.7, 2.6], [Math.PI / 2, 0, 0], () =>
      s.ring(zero, 0.75, 0.16, CHROME, POLISHED, 16),
    );
    for (const [x, long] of [
      [-2.6, 9.6],
      [2.4, 9.2],
    ] as const) {
      slot(x, 7, 3);
      s.group([x, 0.2, 6.9], zero, () => grip(s, long, 1.3, 1.95));
    }
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 2.7;
      slot(x, 10.9, 2);
      s.group([x, 0.2, 10.8], zero, () => grip(s, 7.8, 1.05, 1.5));
    }
  });
}

/** A board, lying on Y 0 with its top towards -Z. It can have a hole, `z` from
 * that end, to hang it by. */
function plank(
  s: Sculpt,
  wide: number,
  long: number,
  thick: number,
  r: number,
  paint: Paint,
  hole?: { x: number; z: number; r: number },
) {
  const cut = 0.3;
  const ring = (y: number, inset: number): Outline => ({
    y,
    a: wide / 2 - inset,
    b: long / 2 - inset,
    r: r - inset,
  });
  const inner = (y: number, more: number): Outline =>
    hole
      ? {
          y,
          a: hole.r + more,
          b: hole.r + more,
          r: hole.r + more,
          x: hole.x,
          z: hole.z - long / 2,
        }
      : shut(y);
  // Round the outside, over the front, through the hole and over the back.
  s.group([0, 0, -long / 2], zero, () =>
    loft(
      s,
      [
        ring(0, cut),
        ring(cut, 0),
        ring(thick - cut, 0),
        ring(thick, cut),
        inner(thick, 0.2),
        inner(thick - 0.2, 0),
        inner(0.2, 0),
        inner(0, 0.2),
        ring(0, cut),
      ],
      paint,
      GRAIN_Y,
      5,
    ),
  );
}

/** Three chopping boards that lean on the wall, one on the other. */
export function boards(s: Sculpt) {
  const lean = 0.2;
  // Y points out of the boards and -Z up along them.
  s.group([0, 0, 45 * Math.sin(lean)], [Math.PI / 2 - lean, 0, 0], () => {
    const stood = (x: number, before: number, draw: () => void) =>
      s.group([x, before, before * Math.tan(lean)], zero, draw);
    stood(-3, 0, () => plank(s, 31, 45, 2.4, 3, OAK, { x: 0, z: 3, r: 1.2 }));
    stood(9, 2.45, () => {
      // The one for bread has a handle, a hair thinner than itself.
      plank(s, 18, 27, 1.8, 5, WALNUT);
      s.group([0, 0.06, -25.4], zero, () =>
        plank(s, 4.8, 12, 1.68, 2.3, WALNUT, { x: 0, z: 2.5, r: 0.9 }),
      );
    });
    stood(-9.2, 2.45, () =>
      plank(s, 17, 25, 1.5, 2.6, BEECH, { x: 0, z: 3, r: 1.1 }),
    );
  });
}

/** Wooden spoons, a whisk and spatulas in an earthenware jar. */
export function utensils(s: Sculpt) {
  const top = 16,
    neck = 5.7;
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 5.4],
      [0.5, 5.9],
      [4.6, 6.7],
    ],
    0xb58a63,
    0.8,
    32,
  );
  s.lathe(
    zero,
    [
      [4.6, 6.74],
      [4.8, 6.84],
      [8, 7],
      [12, 6.7],
      [14, 6.2],
      [15, 6.3],
      [15.8, 6.7],
      [top, 6.5],
      [15.8, 6.1],
      [14.4, neck],
      [0.9, 5.2],
      [0.9, 0],
    ],
    0xe9e1cf,
    0.14,
    32,
  );
  /** Stands in the jar and leans on its neck. The turn is where to, from Z to X,
   * and Z of what's drawn is turned by `spin` from there. `r` is how thick it is. */
  const stand = (
    turn: number,
    lean: number,
    spin: number,
    draw: () => void,
    r = 0.6,
  ) => {
    const out = neck - 0.1 - r - (top - 2.6) * Math.tan(lean);
    s.group(
      [Math.sin(turn) * out, 1, Math.cos(turn) * out],
      [lean, turn, 0],
      () => s.group(zero, [0, spin, 0], draw),
    );
  };
  const stick = (long: number, paint: Paint, r = 0.55) =>
    s.tube(
      [
        [0, 0, 0],
        [0, long, 0],
        [0, long + 0.4, 0],
      ],
      [r, r, 0.05],
      paint,
      GRAIN_Y,
      10,
    );
  for (const [turn, lean, spin, long, wide, paint] of [
    [0.5, 0.3, -0.2, 25, 2.9, BEECH],
    [2.5, 0.24, -2.2, 22, 2.5, OAK],
    [5.1, 0.33, 1.5, 21, 2.7, 0xb07f4e],
  ] as const)
    stand(turn, lean, spin, () => {
      stick(long, paint);
      s.group([0, long + wide * 1.25, 0], [Math.PI / 2, 0, 0], () =>
        scoop(s, wide, wide * 1.4, 1, 0.35, paint, GRAIN_Y, 4),
      );
    });
  // A flat one of wood and one of rubber.
  const flat = (
    rows: [number, number, number][],
    paint: Paint,
    finish: number,
  ) =>
    loft(
      s,
      rows.map(([y, a, b]) => ({ y: 19 + y, a, b, r: b * 0.9 })),
      paint,
      finish,
      3,
    );
  stand(3.7, 0.22, 2.3, () => {
    stick(20, OAK);
    flat(
      [
        [0, 0.5, 0.45],
        [3, 2, 0.4],
        [6, 2.9, 0.34],
        [12, 3.3, 0.24],
        [12.4, 3.1, 0.12],
        [12.4, 0.1, 0.01],
      ],
      OAK,
      GRAIN_Y,
    );
  });
  stand(1.6, 0.27, -1.3, () => {
    stick(20, BEECH, 0.6);
    flat(
      [
        [0, 0.8, 0.75],
        [1.6, 1.1, 0.8],
        [3.4, 2.5, 0.6],
        [8.5, 2.7, 0.4],
        [9.6, 2.2, 0.3],
        [10, 1.2, 0.15],
        [10, 0.1, 0.01],
      ],
      0xa63a30,
      0.5,
    );
  });
  stand(
    0,
    0.08,
    0,
    () => {
      s.tube(
        [0, 6, 13.4, 15, 15.6].map((y): Point => [0, y, 0]),
        [0.9, 0.95, 0.9, 0.75, 0.3],
        STEEL,
        SATIN,
        14,
      );
      for (let i = 0; i < 6; i++)
        s.group([0, 15, 0], [0, (i / 6) * Math.PI, 0], () =>
          s.tube(
            Array.from({ length: 13 }, (_, j): Point => {
              const a = (j / 12) * Math.PI;
              return [
                Math.cos(a) * (0.45 + 5 * Math.sin(a)),
                15.5 * Math.sin(a) ** 1.15,
                0,
              ];
            }),
            0.11,
            CHROME,
            POLISHED,
            5,
          ),
        );
    },
    1,
  );
}

/** A flat steel handle that hangs from the ring at its end, which is at 0, 0. */
function strap(s: Sculpt, long: number) {
  s.group(zero, [Math.PI / 2, 0, 0], () =>
    s.ring(zero, 0.75, 0.2, STEEL, SATIN, 12),
  );
  loft(
    s,
    [
      [long, 0.45, 0.2],
      [15, 0.5, 0.2],
      [11, 0.95, 0.2],
      [4, 1.15, 0.2],
      [1.4, 0.95, 0.18],
      [0.8, 0.4, 0.16],
    ].map(([y, a, b]) => ({ y: -y!, a: a!, b: b!, r: 0.14 })),
    STEEL,
    SATIN,
    1,
  );
}

/** A point of a square from -1 to 1, which is made round. */
const disc = (p: number, q: number) =>
  [p * Math.sqrt(1 - (q * q) / 2), q * Math.sqrt(1 - (p * p) / 2)] as const;

/** A thin steel plate with slots from its top to its bottom. `place` turns a
 * square from -1 to 1 into the plate, with P across it and Q up. */
function slotted(
  s: Sculpt,
  slots: number,
  reach: number,
  place: (p: number, q: number) => Point,
) {
  const count = slots * 2 + 1;
  const part = (p0: number, p1: number, q0: number, q1: number, rows: number) =>
    sheet(
      s,
      2,
      rows,
      (u, v) => place(p1 + (p0 - p1) * u, q0 + (q1 - q0) * v),
      STEEL,
      SATIN,
    );
  // The strips at the sides are wider than the others.
  const edge = (i: number) =>
    i === 0 ? -1 : i === count ? 1 : (((i - 1) / (count - 2)) * 2 - 1) * 0.72;
  for (let i = 0; i < count; i++) {
    const strip = [edge(i), edge(i + 1)] as const;
    part(...strip, -1, -reach, 3);
    if (i % 2 === 0) part(...strip, -reach, reach, 5);
    part(...strip, reach, 1, 3);
  }
}

/** A steel rail on the wall, 90 cm long, with its middle at Y 0. Five things to
 * cook with hang on hooks from it. */
export function utensilRail(s: Sculpt) {
  const out = 4.2,
    r = 0.7;
  s.tube(
    [
      [-45, 0, out],
      [45, 0, out],
    ],
    r,
    CHROME,
    POLISHED,
    14,
  );
  for (const side of [-1, 1]) {
    s.group([side * 45, 0, out], [0, 0, (-side * Math.PI) / 2], () =>
      s.lathe(
        zero,
        [
          [-0.6, 0.7],
          [-0.6, 0.95],
          [0.5, 0.95],
          [0.8, 0.7],
          [0.85, 0],
        ],
        CHROME,
        POLISHED,
        18,
      ),
    );
    s.group([side * 40, 0, 0], [Math.PI / 2, 0, 0], () =>
      s.lathe(
        zero,
        [
          [0, 2],
          [0.5, 1.9],
          [0.6, 0.7],
          [0.6, 0.7],
          [out, 0.6],
        ],
        CHROME,
        POLISHED,
        20,
      ),
    );
  }
  /** Where the hooks hold the rings, below the rail and in front of it. */
  const drop = 3.67,
    front = 6.1;
  const draw: ((s: Sculpt) => void)[] = [ladle, skimmer, slice, masher, sieve];
  for (const [i, tool] of draw.entries())
    s.group([(i - 2) * 16, 0, 0], zero, () => {
      const up = r + 0.18;
      s.tube(
        [
          ...[0, 0.25, 0.5, 0.75, 1].map((t): Point => {
            const a = (1 - t * 1.05) * Math.PI;
            return [0, Math.sin(a) * up, out + Math.cos(a) * up];
          }),
          [0, -2, out + 1],
          ...[0, 0.25, 0.5, 0.75, 1].map((t): Point => {
            const a = (1 + t) * Math.PI;
            return [0, -2.4 + Math.sin(a) * 0.9, front + Math.cos(a) * 0.9];
          }),
          [0, -1.5, front + 1.05],
        ],
        0.18,
        CHROME,
        POLISHED,
        6,
      );
      s.group([0, -drop, front], zero, () => tool(s));
    });
}

function ladle(s: Sculpt) {
  strap(s, 27.5);
  s.group([0, -26.6, 4.35], zero, () =>
    scoop(s, 4.5, 4.5, 3.6, 0.14, STEEL, SATIN, 5),
  );
}

function skimmer(s: Sculpt) {
  strap(s, 25);
  slotted(s, 4, 0.58, (p, q) => {
    const [x, y] = disc(p, q);
    return [x * 3.9, -29.4 + y * 5, (x * x + y * y - 1) * 1.1 + 0.1];
  });
}

function slice(s: Sculpt) {
  strap(s, 23.5);
  slotted(s, 4, 0.66, (p, q) => {
    const low = (1 - q) / 2;
    const shoulder = 1 - 0.6 * Math.max(0, 1 - low * 5) ** 2;
    return [
      p * (3.6 + 0.7 * low) * shoulder,
      -23 - low * 12 - 0.5 * low * p,
      1.5 * low ** 1.5,
    ];
  });
}

function masher(s: Sculpt) {
  strap(s, 17);
  for (const side of [-1, 1])
    s.tube(
      bend(
        [
          [side * 0.3, -15.6, 0],
          [side * 1.2, -18.4, 0],
          [side * 3.6, -21, 0],
          [side * 4.2, -24, 0],
          [side * 4.2, -26.6, 0],
        ],
        3,
      ),
      0.32,
      STEEL,
      SATIN,
      8,
    );
  // One rod, bent to and fro.
  const turns = 5,
    path: Point[] = [];
  for (let i = 0; i <= turns; i++) {
    const x = (i / turns - 0.5) * 8.4,
      side = i % 2 ? 1 : -1,
      reach = 3.6 * Math.sqrt(1 - (x / 6.2) ** 2);
    path.push([x, -26.7, -side * reach], [x, -26.7, side * reach]);
  }
  s.tube(bend(path, 3), 0.34, STEEL, SATIN, 7);
  for (const end of [path[0]!, path.at(-1)!])
    s.ball(end, 0.34, STEEL, SATIN, 7);
}

function sieve(s: Sculpt) {
  strap(s, 21.5);
  const r = 6.8;
  s.group([0, -21.3 - r, 0.1], [Math.PI / 2, 0, 0], () => {
    s.ring(zero, r, 0.34, STEEL, SATIN, 30);
    // Its mesh, seen from both sides.
    sheet(
      s,
      14,
      14,
      (u, v) => {
        const [x, z] = disc(u * 2 - 1, v * 2 - 1);
        const deep = Math.max(0, 1 - x * x - z * z) ** 0.55;
        return [x * r, deep * r * 0.82, z * r];
      },
      0xaeb2b4,
      WICKER,
      [24, 24],
    );
    // The ear that rests on a pan.
    s.tube(
      bend(
        [
          [-1.6, 0, r],
          [-1.1, 0, r + 1.7],
          [1.1, 0, r + 1.7],
          [1.6, 0, r],
        ],
        4,
      ),
      0.25,
      STEEL,
      SATIN,
      7,
    );
  });
}

/** A wooden rack with two shelves of spices, 45 cm wide. */
export function spices(hands: Hands) {
  const { s } = hands;
  const wide = 45,
    deep = 8.4;
  const cheek = rounded(
    [
      [deep, 0],
      [deep, 21],
      [deep - 4.4, 27.5],
      [0.1, 27.5],
      [0.1, 0],
    ],
    1.1,
  );
  for (const side of [-1, 1])
    s.group([(side * (wide - 1.4)) / 2, 0, 0], zero, () =>
      profile(s, cheek, 1.4, OAK, GRAIN_Y, 0.2),
    );
  for (const [i, y] of [2.2, 15.2].entries()) {
    const slat = (up: number, z: number, high: number, thick: number) =>
      box(s, [0, y + up, z], [wide - 2.6, high, thick], OAK, 0.15, GRAIN_X);
    slat(-0.6, deep / 2, 1.2, deep - 0.6);
    slat(1.5, deep - 0.6, 1.3, 0.8);
    box(s, [0, y + 8.6, 0.6], [wide - 2.6, 2.6, 0.8], OAK, 0, GRAIN_X);
    for (let k = 0; k < 6; k++) {
      const n = i * 6 + k;
      spice(hands, [(k - 2.5) * 7, y, 4], n * 0.7, SPICES[n]!);
    }
  }
}

/** Paprika, turmeric, pepper, oregano, cinnamon, salt and so on. */
const SPICES = [
  0xa8321c, 0xd99a1c, 0x2f2823, 0x6f7d3f, 0x8a4f28, 0xefeae0, 0xc2571d,
  0x4f6034, 0xb98b4a, 0x74291c, 0xcdb45c, 0x5b4030,
];

function spice(hands: Hands, at: Point, seed: number, paint: Paint) {
  const { s } = hands;
  const r = 2.45,
    high = 8;
  const skin = circles([
    [0, r - 0.05],
    [5.9 + Math.sin(seed * 5) * 0.8, r],
    [high - 0.6, r],
    [high, r - 0.35],
  ]);
  // Nobody turns all of them quite to the front.
  vessel(hands, at, Math.sin(seed * 9) * 0.25, skin, 3, 1, paint, CLOTH, () => {
    s.lathe(
      zero,
      [
        [high - 0.1, r - 0.4],
        [high - 0.1, r],
        [high + 1.3, r],
        [high + 1.5, r - 0.25],
        [high + 1.5, 0],
      ],
      BLACK,
      METAL + 0.4,
      16,
    );
    label(s, r + 0.1, 2.4, 5, CREAM);
    label(s, r + 0.17, 2.6, 3.2, paint);
  });
}

/** Storage jars with spaghetti, rice and coffee beans. */
export function jars(hands: Hands) {
  const { s } = hands;
  /** It's filled up to `full`, unless what's in it is drawn apart. */
  const jar = (
    x: number,
    r: number,
    high: number,
    full: number,
    paint: Paint,
    rest: () => void,
  ) => {
    const skin = circles([
      [0, r - 0.5],
      [0.5, r],
      ...(full ? [[full, r] as [number, number]] : []),
      [high - 2.4, r],
      [high - 1.2, r - 0.6],
      [high - 0.3, r - 0.6],
      [high, r - 0.75],
    ]);
    vessel(hands, [x, 0, 0], 0, skin, 6, full ? 2 : 0, paint, CLOTH, () => {
      // A cork lid, wider above the jar.
      s.lathe(
        [0, high, 0],
        [
          [-1.4, 0],
          [-1.4, r - 1.1],
          [-1.4, r - 1.1],
          [0.05, r - 0.9],
          [0.05, r - 0.9],
          [0.05, r - 0.4],
          [0.5, r - 0.2],
          [1.8, r - 0.2],
          [2.2, r - 0.5],
          [2.2, 0],
        ],
        CORK,
        CLOTH,
        24,
      );
      rest();
    });
  };
  const rand = seedRandom(21);
  jar(-12.5, 4.8, 30, 0, 0, () => {
    // Only the side of each that can be seen. The ends of the others are a disc.
    for (const [r, count] of [
      [4.6, 84],
      [4.3, 60],
      [3.4, 24],
    ] as const)
      for (let i = 0; i < count; i++) {
        const top = 23.4 + rand() * 1.8,
          half = 0.16 / r;
        sheet(
          s,
          2,
          1,
          (u, v) => {
            const a = (i / count) * TAU + (u * 2 - 1) * half,
              out = r - 0.14 * (u * 2 - 1) ** 2;
            return [
              Math.cos(a) * out,
              0.5 + (top - 0.5) * v,
              Math.sin(a) * out,
            ];
          },
          tint(0xe2b85a, 0.85 + rand() * 0.25),
          0.5,
        );
      }
    s.lathe(
      [0, 23, 0],
      [
        [0, 4.1],
        [0.2, 0],
      ],
      0xc79c48,
      CLOTH,
      20,
    );
  });
  jar(0, 5.4, 21, 13.8, 0xf1ecdd, () => {});
  jar(12.5, 5, 16, 0, 0, () => beans(s, 4.6, 9));
}

/** Coffee beans in a jar. Only the halves that can be seen are drawn, on
 * something dark. */
function beans(s: Sculpt, r: number, high: number) {
  s.lathe(
    zero,
    [
      [0.3, r - 0.1],
      [high, r - 0.1],
      [high, r - 0.1],
      [high + 0.1, 0],
    ],
    0x1f120a,
    CLOTH,
    24,
  );
  const rand = seedRandom(8);
  /** Faces +Y. It's lighter where it bulges, unless its groove is there. */
  const bean = () => {
    const spin = rand() * TAU,
      c = Math.cos(spin),
      d = Math.sin(spin),
      paint = tint(0x5a3820, 0.8 + rand() * 0.45);
    const first = s.size;
    s.vertex(
      [0, 0.3, 0],
      [0, 1, 0],
      tint(paint, rand() > 0.2 ? 1.2 : 0.4),
      0.5,
    );
    for (let i = 0; i <= 8; i++) {
      const x = Math.cos((i / 8) * TAU) * 0.66,
        z = Math.sin((i / 8) * TAU) * 0.46;
      const at: Point = [x * c - z * d, 0, x * d + z * c];
      s.vertex(at, [at[0], 0.7, at[2]], tint(paint, 0.55), 0.5);
      if (i && i % 2 === 0)
        s.join(first, first + i + 1, first + i, first + i - 1);
    }
  };
  const round = 26,
    rows = 9;
  for (let i = 0; i < round * rows; i++) {
    const row = Math.floor(i / round),
      a = ((i + row * 0.5 + rand() * 0.5) / round) * TAU,
      out = r - rand() * 0.1;
    s.group(
      [
        Math.cos(a) * out,
        0.7 + ((row + rand() * 0.5) / rows) * (high - 0.4),
        Math.sin(a) * out,
      ],
      [Math.PI / 2, Math.PI / 2 - a, 0],
      bean,
    );
  }
  for (let i = 0; i < 52; i++) {
    const a = i * 2.39996,
      out = Math.sqrt((i + 0.5) / 52) * (r - 0.2);
    s.group(
      [Math.cos(a) * out, high + 0.15 + rand() * 0.3, Math.sin(a) * out],
      [rand() * 0.6 - 0.3, 0, rand() * 0.6 - 0.3],
      bean,
    );
  }
}

/** Olive oil, vinegar and two mills on a small tray. */
export function oils(hands: Hands) {
  const { s } = hands;
  loft(
    s,
    [
      { y: 0, a: 13.6, b: 5.6, r: 1.6 },
      { y: 0.3, a: 14, b: 6, r: 2 },
      { y: 1.5, a: 14, b: 6, r: 2 },
      { y: 1.7, a: 13.8, b: 5.8, r: 1.8 },
      { y: 1.5, a: 13.5, b: 5.5, r: 1.5 },
      { y: 0.8, a: 13.3, b: 5.3, r: 1.3 },
      { y: 0.8, a: 13.3, b: 5.3, r: 1.3 },
      shut(0.8),
    ],
    WALNUT,
    GRAIN_X,
    4,
  );
  const on = 0.8;
  // Oil in a tall bottle with a pourer.
  const tall = circles([
    [0, 2.9],
    [0.4, 3.3],
    [16, 3.3],
    [17.6, 2.9],
    [19.4, 1.6],
    [21, 1.25],
    [24.4, 1.2],
    [24.5, 1.45],
    [25.2, 1.45],
    [25.3, 1.2],
  ]);
  vessel(hands, [-9.6, on, 0], 0, tall, 5, 3, 0xb39a1f, 0.08, () => {
    label(s, 3.4, 4, 12.5, CREAM, 0.42);
    label(s, 3.47, 4, 5.4, 0x5d6b2c, 0.42);
    // An olive with its leaf.
    s.group([0, 9.2, 3.34], [0, 0, 0.5], () => {
      s.egg(zero, [0.75, 1.05, 0.2], 0x5d6b2c, 0.5, 12);
      s.egg([0.9, 1.5, -0.03], [1.3, 0.4, 0.14], 0x7c8a44, 0.5, 10);
    });
    s.lathe(
      zero,
      [
        [24.4, 1.1],
        [26, 1.1],
        [26, 1.1],
        [26.3, 0.6],
        [26.4, 0.45],
      ],
      BLACK,
      0.5,
      18,
    );
    s.tube(
      bend(
        [
          [0, 26, 0],
          [0, 28.2, 0.1],
          [0, 30.2, 1.6],
        ],
        4,
      ),
      0.34,
      CHROME,
      POLISHED,
      10,
    );
  });
  // Vinegar in a square one with a cork.
  const square = (
    [
      [0, 2.4, 0.8],
      [0.4, 2.7, 1],
      [12.6, 2.7, 1],
      [14, 2.2, 1.4],
      [14.9, 1.3, 1.3],
      [18.4, 1.15, 1.15],
      [18.5, 1.4, 1.4],
      [19.2, 1.4, 1.4],
    ] as const
  ).map(([y, a, r]): Outline => ({ y, a, b: a, r }));
  vessel(hands, [-2.4, on, 0.2], 0.12, square, 4, 2, 0x35130d, 0.08, () => {
    box(s, [0, 6.6, 2.67], [4, 6, 0.2], CREAM, 0, 0.5);
    box(s, [0, 8.6, 2.71], [4.1, 1, 0.24], 0x7a2b2b, 0, 0.5);
    s.lathe(
      zero,
      [
        [17.6, 0],
        [17.6, 1],
        [17.6, 1],
        [19.2, 1.02],
        [19.2, 1.02],
        [19.2, 1.5],
        [19.6, 1.65],
        [20.9, 1.65],
        [21.2, 1.45],
        [21.2, 0],
      ],
      CORK,
      CLOTH,
      18,
    );
  });
  // Salt is pale and pepper is dark.
  for (const [x, z, paint] of [
    [4.2, -0.6, BEECH],
    [10, 0.8, 0x4a2d1c],
  ] as const)
    s.group([x, on, z], zero, () => {
      s.lathe(
        zero,
        [
          [0, 2.5],
          [0.4, 2.7],
          [2.2, 2.7],
          [3, 2.4],
          [4.4, 1.9],
          [6, 1.65],
          [7.6, 1.7],
          [9, 1.95],
          [10.8, 2.35],
          [11.3, 2.2],
        ],
        paint,
        GRAIN_Y,
        22,
      );
      s.cylinder([0, 11.4, 0], 2, 0.3, CHROME, 0, POLISHED, 20);
      s.lathe(
        zero,
        [
          [11.5, 2],
          [11.6, 2.25],
          [12.6, 2.5],
          [13.8, 2.4],
          [15, 1.8],
          [15.8, 0.9],
          [16, 0],
        ],
        paint,
        GRAIN_Y,
        22,
      );
      s.lathe(
        [0, 15.8, 0],
        [
          [0, 0.5],
          [0.5, 0.5],
          [0.7, 0.85],
          [1.2, 0.95],
          [1.6, 0.7],
          [1.75, 0],
        ],
        CHROME,
        POLISHED,
        14,
      );
    });
}

/** Basil, parsley and chives in clay pots, on a tray for the windowsill. */
export function herbs(s: Sculpt) {
  loft(
    s,
    [
      { y: 0, a: 29.4, b: 6.4, r: 1.4 },
      { y: 0.3, a: 30, b: 7, r: 2 },
      { y: 1.9, a: 30, b: 7, r: 2 },
      { y: 2.1, a: 29.8, b: 6.8, r: 1.8 },
      { y: 1.9, a: 29.5, b: 6.5, r: 1.5 },
      { y: 0.7, a: 29.3, b: 6.3, r: 1.3 },
      shut(0.7),
    ],
    0xb9bdbe,
    METAL + 0.42,
  );
  const rand = seedRandom(33);
  const soil = 9.6;
  for (const x of [-19.5, 0, 19.5]) {
    s.lathe(
      [x, 0.76, 0],
      [
        [0, 0],
        [0, 3.5],
        [0.3, 3.8],
        [7.3, 4.9],
        [7.3, 4.9],
        [7.3, 5.4],
        [7.6, 5.55],
        [10, 5.75],
        [10.3, 5.6],
        [10.1, 5.3],
        [8.8, 5.1],
      ],
      CLAY,
      0.82,
      26,
    );
    s.lathe(
      [x, soil, 0],
      [
        [0, 5.2],
        [0.3, 2.5],
        [0.4, 0],
      ],
      SOIL,
      CLOTH,
      20,
    );
  }
  // Basil: pairs of broad leaves up each stem, which hide most of it. One starts
  // a little above the other, or they'd flicker.
  s.group([-19.5, soil, 0], zero, () => {
    for (let i = 0; i < 8; i++) {
      const turn = i * 2.4,
        out = i ? 1.2 + (i % 3) * 0.9 : 0,
        high = 11 - out * 1.4 + rand() * 1.5;
      const c = Math.cos(turn),
        d = Math.sin(turn);
      const stem = (t: number): Point => [
        c * out * (0.7 + t * 0.55),
        high * t,
        d * out * (0.7 + t * 0.55),
      ];
      s.tube([stem(0), stem(1)], [0.24, 0.14], 0x7da24f, 0.5, 5);
      for (const [level, count, long, up] of [
        [0.35, 2, 3.6, 0.1],
        [0.65, 2, 4.4, 0.25],
        [0.88, 2, 4, 0.5],
        [1, 3, 2.8, 1],
      ] as const)
        for (let k = 0; k < count; k++) {
          const a = turn + level * 8 + ((k + rand() * 0.2) / count) * TAU;
          leaf(
            s,
            stem(level + k * 0.015),
            [Math.cos(a), up, Math.sin(a)],
            long * (0.85 + rand() * 0.25),
            long * 0.42,
            [0x4e8f34, 0x5da33e, 0x447f2e][Math.floor(rand() * 3)]!,
          );
        }
    }
  });
  // Parsley: thin stems, each with a crown of curly leaves.
  s.group([0, soil, 0], zero, () => {
    for (let i = 0; i < 30; i++) {
      const turn = i * 2.4,
        out = Math.sqrt(i / 30) * 5.4,
        high = 10.5 - out * 0.8 + rand() * 1.8;
      const top: Point = [Math.cos(turn) * out, high, Math.sin(turn) * out];
      s.tube(
        [
          [top[0] * 0.35, 0, top[2] * 0.35],
          [top[0] * 0.65, high * 0.6, top[2] * 0.65],
          top,
        ],
        0.12,
        0x6f9a45,
        0.5,
        5,
      );
      for (let k = 0; k < 6; k++)
        frill(
          s,
          top,
          (k / 5) * TAU + turn,
          k === 5 ? 1.2 : rand() * 0.8 - 0.1,
          1.7 + rand() * 0.6,
          [0x4b8a35, 0x3b752b, 0x559a3c][k % 3]!,
        );
    }
  });
  // Chives: a tuft of thin tubes that bend a little at their tips.
  s.group([19.5, soil, 0], zero, () => {
    for (let i = 0; i < 42; i++) {
      const turn = i * 2.4,
        from = Math.sqrt(i / 42) * 3,
        high = 11.5 + rand() * 6.5,
        fall = 0.4 + rand() * 4 * (i / 42 + 0.15);
      const c = Math.cos(turn),
        d = Math.sin(turn);
      s.tube(
        [0, 0.45, 0.8, 1].map((t): Point => {
          const reach = from + fall * t * t;
          return [c * reach, high * (t - 0.12 * t * t), d * reach];
        }),
        [0.18, 0.17, 0.13, 0.03],
        [0x5a9440, 0x6ba64c, 0x4c8437][i % 3]!,
        0.45,
        5,
      );
    }
  });
}

/** A leaf with a ragged edge, which is round and dished. It points where `turn`
 * says, from X to Z, and `rise` is how steeply. */
function frill(
  s: Sculpt,
  [x, y, z]: Point,
  turn: number,
  rise: number,
  size: number,
  paint: Paint,
) {
  const c = Math.cos(turn),
    d = Math.sin(turn),
    flat = Math.cos(rise),
    up = Math.sin(rise);
  const n: Point = [-c * up, flat, -d * up];
  const first = s.size;
  s.vertex([x, y, z], n, tint(paint, 0.7), LEAF, 0.5, 0);
  const points = 9;
  for (let i = 0; i < points; i++) {
    const a = (i / (points - 1) - 0.5) * 4,
      out = size * (i % 2 ? 0.62 : 1) * (0.75 + 0.25 * Math.cos(a));
    const ahead = (0.45 + 0.55 * Math.cos(a)) * out,
      side = Math.sin(a) * out * 0.8,
      lift = (i % 2 ? 0.12 : -0.14) * size;
    s.vertex(
      [
        x + c * ahead * flat - d * side + n[0] * lift,
        y + ahead * up + n[1] * lift,
        z + d * ahead * flat + c * side + n[2] * lift,
      ],
      [n[0] + c * 0.3, n[1], n[2] + d * 0.3],
      paint,
      LEAF,
      0.5 + side * 0.3,
      1,
    );
    if (i && i % 2 === 0)
      s.join(first, first + i - 1, first + i, first + i + 1);
  }
}

/** A loaf from its cut end at X 0 to its other end at `long`. With `slice` both
 * of its ends are cut. */
function loaf(s: Sculpt, long: number, slice: boolean) {
  const sides = 28;
  /** Y and Z at an angle that turns from Z to Y, for a slice of size `k`. */
  const at = (a: number, k: number): [number, number] => {
    const up = Math.sin(a);
    return [
      up > 0
        ? 3.4 + up ** 0.9 * 5.8 * k
        : 3.4 - 3.4 * Math.min(1, -up * 1.7) ** 0.8 * k ** 0.5,
      Math.cos(a) * 6 * k,
    ];
  };
  // It gets narrower towards the end that isn't cut.
  const size = (t: number) =>
    slice ? 1 : (1 - Math.max(0, (t - 0.2) / 0.8) ** 3.2) ** 0.5;
  sheet(
    s,
    sides,
    slice ? 1 : 12,
    (u, v) => {
      const t = 1 - (1 - v) ** 1.5;
      return [t * long, ...at(u * TAU, size(t))];
    },
    0xa9703a,
    CLOTH,
  );
  // Crumb inside a thin crust.
  for (const end of slice ? [0, long] : [0])
    for (const [from, to, paint] of [
      [1, 0.93, 0x965b2b],
      [0.93, 0.001, 0xecd7ab],
    ] as const)
      sheet(
        s,
        sides,
        1,
        (u, v) => [end, ...at((end ? u : -u) * TAU, from + (to - from) * v)],
        paint,
        CLOTH,
      );
  if (slice) return;
  // Where the baker cut it, the crust opened.
  for (const x of [4, 8.6, 13.2])
    s.tube(
      Array.from({ length: 9 }, (_, i): Point => {
        const a = Math.PI * (0.27 + (i / 8) * 0.46);
        const along = x - Math.cos(a) * 2.6;
        const [y, z] = at(a, size(along / long));
        return [along, y - 0.2, z];
      }),
      [0.1, 0.35, 0.5, 0.58, 0.6, 0.58, 0.5, 0.35, 0.1],
      0xe0b678,
      0.85,
      6,
    );
}

/** An oak bread bin with a roll top, and a loaf on a board next to it, towards
 * +X. */
export function breadBin(s: Sculpt) {
  const wide = 38,
    r = 13.6,
    axis: [number, number] = [10.4, 5];
  const side = r + 0.8,
    front = axis[0] + side,
    top = axis[1] + side;
  const arc = Array.from({ length: 9 }, (_, i): [number, number] => {
    const a = (i / 8) * (Math.PI / 2);
    return [axis[0] + Math.cos(a) * side, axis[1] + Math.sin(a) * side];
  });
  s.group([-20.5, 0, 0], zero, () => {
    for (const end of [-1, 1])
      s.group([end * (wide / 2 - 0.8), 0, 0], zero, () =>
        profile(
          s,
          [
            [front, 0],
            [front, 0],
            ...arc,
            [0.4, top],
            [0.4, top],
            [0.4, 0],
            [0.4, 0],
          ],
          1.6,
          OAK,
          GRAIN_Y,
          0.3,
        ),
      );
    // Slats that roll back along the sides.
    const slats = 11;
    sheet(
      s,
      1,
      slats * 4,
      (u, v) => {
        const a = v * (Math.PI / 2),
          out = r - 0.5 + 0.55 * Math.abs(Math.sin(v * slats * Math.PI)) ** 0.5;
        return [
          (0.5 - u) * (wide - 3),
          axis[1] + Math.sin(a) * out,
          axis[0] + Math.cos(a) * out,
        ];
      },
      0xcfa876,
      GRAIN_X,
    );
    box(
      s,
      [0, 2.4, axis[0] + r - 0.6],
      [wide - 3, 4.8, 1.6],
      OAK,
      0.2,
      GRAIN_X,
    );
    box(
      s,
      [0, axis[1] + r - 0.1, 5.4],
      [wide - 3, 1.2, 10.4],
      OAK,
      0.2,
      GRAIN_X,
    );
    s.group([0, 7.2, axis[0] + r + 0.1], [-0.16, 0, 0], () =>
      box(s, [0, 0, 0.6], [12, 1.5, 1.5], WALNUT, 0.45, GRAIN_X),
    );
  });
  s.group([20, 0, 14], [0, -0.06, 0], () => {
    s.group([0, 0, 11], zero, () =>
      plank(s, 37, 22, 2, 2.4, WALNUT, { x: -16, z: 11, r: 1 }),
    );
    s.group([-1.5, 2, -1], [0, 0.1, 0], () => {
      loaf(s, 18, false);
      // One slice leans on the loaf, and one lies in front of it.
      s.group([-3.85, 0.38, 0.2], [0, 0.05, -0.27], () => loaf(s, 1.4, true));
    });
    s.group([-6.4, 2, 1.6], [0, 0.5, Math.PI / 2], () => loaf(s, 1.4, true));
  });
}

/** Hand soap with a pump. */
export function soap(hands: Hands) {
  const { s } = hands;
  const skin = circles([
    [0, 3.1],
    [0.4, 3.5],
    [9.6, 3.5],
    [10.6, 3.5],
    [11.4, 3.2],
    [12.1, 2.4],
    [12.5, 1.6],
  ]);
  vessel(hands, zero, 0, skin, 6, 2, 0xd98f7f, 0.1, () => {
    label(s, 3.6, 2.6, 8.4, 0xfaf7f0, 0.4);
    label(s, 3.67, 2.6, 3.5, 0xb2604f, 0.4);
    s.egg([0, 6.2, 3.58], [0.9, 0.9, 0.12], 0xb2604f, 0.5, 14);
  });
  s.lathe(
    zero,
    [
      [12.3, 0],
      [12.3, 1.8],
      [12.3, 1.8],
      [13.8, 1.8],
      [14, 1.6],
      [14, 0.75],
      [14, 0.75],
      [14.8, 0.75],
      [14.8, 0.4],
      [14.8, 0.4],
      [16.4, 0.4],
    ],
    BLACK,
    0.4,
    20,
  );
  // The head, with a spout that bends down.
  s.lathe(
    zero,
    [
      [16.2, 0],
      [16.2, 0.95],
      [16.2, 0.95],
      [16.9, 1.15],
      [17.5, 1.05],
      [17.7, 0],
    ],
    BLACK,
    0.4,
    18,
  );
  s.tube(
    bend(
      [
        [0, 16.9, 0.4],
        [0, 17.1, 2.4],
        [0, 16.8, 4],
        [0, 16, 4.5],
      ],
      3,
    ),
    [0.55, 0.52, 0.5, 0.48, 0.46, 0.44, 0.42, 0.4, 0.38, 0.38],
    BLACK,
    0.4,
    10,
  );
}

/** Kitchen paper on a wooden holder. */
export function kitchenRoll(s: Sculpt) {
  s.lathe(
    zero,
    [
      [0, 0],
      [0, 7.6],
      [0.4, 8],
      [1.4, 8],
      [1.8, 7.6],
      [1.8, 0],
    ],
    OAK,
    GRAIN_X,
    36,
  );
  s.cylinder([0, 15.6, 0], 0.85, 28, OAK, 0, GRAIN_Y, 14);
  s.ball([0, 30.6, 0], 1.7, OAK, GRAIN_Y, 14);
  const low = 2,
    high = 25,
    r = 6,
    core = 2.2,
    white = 0xfbfaf6;
  s.lathe(
    zero,
    [
      [low, core],
      [low, r - 0.1],
      [low + 0.1, r],
      [high - 0.1, r],
      [high, r - 0.1],
      [high, core],
    ],
    white,
    0.95,
    44,
  );
  // The tube of cardboard in it.
  s.lathe(
    zero,
    [
      [high, core],
      [high + 0.15, core - 0.05],
      [high, core - 0.2],
      [low + 6, core - 0.2],
    ],
    0xb3946b,
    0.9,
    24,
  );
  // The loose end comes straight off the roll and curls a little.
  const loose = 6;
  sheet(
    s,
    14,
    1,
    (u, v) => {
      const d = u * 10 - loose,
        a = Math.PI / 2 + d / r,
        y = low + 0.1 + (high - low - 0.2) * v;
      return d > 0
        ? [Math.cos(a) * (r + 0.06), y, Math.sin(a) * (r + 0.06)]
        : [-d, y, r + 0.06 + d * d * 0.03];
    },
    white,
    0.95,
  );
}

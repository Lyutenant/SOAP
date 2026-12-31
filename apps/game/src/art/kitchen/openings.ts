import { TAU, tint, type Paint, type Point, type Sculpt } from "../sculpt";
import type { Hands } from "../kit/plan";
import { bend, box, sheet, zero } from "../kit/shapes";
import { CLOTH, METAL } from "../kit/surface";
import { microwave, oven } from "./cooker";
import {
  BOARD,
  cornice,
  doors,
  GRAIN_X,
  HONED,
  OAK,
  PAINT,
  PALE_STONE,
  PLINTH,
  profile,
  SATIN,
  SHADOW,
} from "./units";

// What the garden is seen through, and the tall unit with the ovens, in
// centimetres. The wall is at Z 0, and everything faces +Z. The wall behind a
// window or a door is open, and 21 thick.

const GRAPHITE = 0x3b3f42;
const POWDER = 0.42;
const RUBBER = 0x161718;
const TRIM = 0xf1efe9;
const EGGSHELL = 0.45;
const PLASTER = 0xe6e3db;
const STEEL = 0xc6c9cb;
const BRUSHED = METAL + 0.28;
const ALUMINIUM = 0xa9acae;
const IRON = 0x232425;
const LINEN = 0xe4dccb;
const FLAX = 0xd3c8b3;
const CLEAR = 0xeaf2f0;

const WALL = 21;
/** The front of the fixed frame, and of the leaves that close against it. */
const FRAME = -2.2;
const LEAF = -1.4;
const BACK = -8;
/** Frames stand a little deeper than the stone or the rail below them, because
 * surfaces in the same place flicker. */
const SUNK = 0.1;
/** How wide the bars of a leaf are. */
const STILE = 4.6;

/** Left, right, low and high. */
type Outline = [number, number, number, number];
/** How far in from the outline, and how far forward. */
type Step = [number, number];

/** A frame, mitred at its corners. Its steps go over the front from the outside
 * to the inside. The lower bar can be higher than the others by `foot`. */
function border(
  s: Sculpt,
  [left, right, low, high]: Outline,
  steps: Step[],
  foot: number,
  paint: Paint,
  finish: number,
) {
  const at = (corner: number, [inset, z]: Step): Point => [
    corner === 1 || corner === 2 ? right - inset : left + inset,
    corner > 1 ? high - inset : low + inset + (inset > 1 ? foot : 0),
    z,
  ];
  for (let side = 0; side < 4; side++) {
    const next = (side + 1) % 4;
    const [x, y] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][side] as [number, number];
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1]!,
        b = steps[i]!;
      const [inward, ahead] = [b[0] - a[0], b[1] - a[1]];
      s.quad(
        at(side, a),
        at(next, a),
        at(next, b),
        at(side, b),
        [x * ahead, y * ahead, inward],
        paint,
        finish,
      );
    }
  }
}

/** One leaf with its double glazing, and a bar across it at `bar`. */
function leaf(
  { s, glass }: Hands,
  outline: Outline,
  foot: number,
  bar: number,
) {
  const inner = -4;
  border(
    s,
    outline,
    [
      [0, BACK + 0.6],
      [0, LEAF - 0.3],
      [0.3, LEAF],
      // The bead that holds the glass.
      [STILE - 1.3, LEAF],
      [STILE - 1.3, LEAF - 0.35],
      [STILE - 0.5, LEAF - 0.35],
      [STILE, LEAF - 1],
      [STILE, BACK + 0.6],
    ],
    foot,
    GRAPHITE,
    POWDER,
  );
  border(
    s,
    outline,
    [
      [STILE, inner + 0.4],
      [STILE + 0.35, inner + 0.2],
      [STILE + 0.35, inner],
    ],
    foot,
    RUBBER,
    0.7,
  );
  // What keeps the two panes apart.
  border(
    s,
    outline,
    [
      [STILE, inner - 0.4],
      [STILE + 0.9, inner - 0.4],
      [STILE + 0.9, inner - 1.6],
    ],
    foot,
    ALUMINIUM,
    METAL + 0.4,
  );
  const [left, right, low, high] = outline;
  const [a, b, c, d] = [
    left + STILE,
    right - STILE,
    low + STILE + foot,
    high - STILE,
  ];
  box(
    s,
    [(a + b) / 2, bar, (LEAF - 0.5 + BACK + 1) / 2],
    [b - a + 0.4, 3, LEAF - BACK - 1.5],
    GRAPHITE,
    0.35,
    POWDER,
  );
  glass.quad(
    [a, c, inner],
    [b, c, inner],
    [b, d, inner],
    [a, d, inner],
    [0, 0, 1],
    CLEAR,
    0.02,
  );
}

/** A frame with equal leaves side by side, for an opening that reaches `half` to
 * both sides and up to `top`. Returns where one leaf ends and the next begins. */
function glazing(
  hands: Hands,
  [half, top]: [number, number],
  low: number,
  { count, foot, bar }: { count: number; foot: number; bar: number },
) {
  const { s } = hands;
  const deep = FRAME - BACK,
    z = (FRAME + BACK) / 2;
  const jamb = 6,
    high = top - 4.6;
  for (const side of [-1, 1])
    box(
      s,
      [side * (half - jamb / 2), (top - SUNK) / 2, z],
      [jamb, top + SUNK, deep],
      GRAPHITE,
      0,
      POWDER,
    );
  const between = (y0: number, y1: number) =>
    box(
      s,
      [0, (y0 + y1) / 2, z],
      [(half - jamb) * 2, y1 - y0, deep],
      GRAPHITE,
      0,
      POWDER,
    );
  between(-SUNK, low + 1);
  between(high - 1, top);
  const from = 4.5 - half,
    wide = (-from * 2) / count;
  const meet = Array.from(
    { length: count - 1 },
    (_, i) => from + (i + 1) * wide,
  );
  for (const x of meet)
    box(
      s,
      [x, (low + high) / 2, z],
      [4, high - low - 2, deep],
      GRAPHITE,
      0,
      POWDER,
    );
  for (let i = 0; i < count; i++) {
    const left = from + i * wide;
    leaf(hands, [left + 0.6, left + wide - 0.6, low, high], foot, bar);
  }
  // Covers the joint between the two leaves that close against each other.
  box(
    s,
    [0, (low + high) / 2, LEAF],
    [2.6, high - low - 0.8, 0.9],
    GRAPHITE,
    0.25,
    POWDER,
  );
  return meet;
}

/** Painted boards on the wall around an opening, and what one sees of the
 * opening through the glass: its sides, and stone that slopes away outside. */
function casing(s: Sculpt, half: number, top: number) {
  const wide = 7.4,
    thick = 1.4 - FRAME + 0.2,
    z = 1.4 - thick / 2;
  for (const side of [-1, 1]) {
    box(
      s,
      [side * (half - 1.4 + wide / 2), (top - 1.4 - SUNK) / 2, z],
      [wide, top - 1.4 + SUNK, thick],
      TRIM,
      0.3,
      EGGSHELL,
    );
    const x = side * (half - 0.2);
    s.quad(
      [x, 0, -WALL],
      [x, 0, BACK],
      [x, top, BACK],
      [x, top, -WALL],
      [-side, 0, 0],
      PLASTER,
      0.9,
    );
  }
  box(
    s,
    [0, top - 1.4 + wide / 2, z],
    [(half - 1.4 + wide) * 2, wide, thick],
    TRIM,
    0.3,
    EGGSHELL,
  );
  const x = half - 0.2,
    y = top - 0.2;
  s.quad(
    [-x, y, -WALL],
    [x, y, -WALL],
    [x, y, BACK],
    [-x, y, BACK],
    [0, -1, 0],
    PLASTER,
    0.9,
  );
  // No u and v, because stone that has them gets joints.
  s.quad(
    [-x, 0.2, -WALL],
    [x, 0.2, -WALL],
    [x, 1.2, BACK],
    [-x, 1.2, BACK],
    [0, 1, -0.08],
    PALE_STONE,
    HONED,
    0,
    0,
  );
}

/** A round lever that starts at 0 on its plate and points along +X. */
function lever(s: Sculpt, long: number) {
  const path = bend(
    [
      [0, 0, 0.5],
      [0, 0, 3.6],
      [0.9, 0, 4.8],
      [2.4, 0, 5.1],
      [long - 0.4, 0, 5.1],
    ],
    3,
  );
  path.push([long, 0, 5.1], [long + 0.01, 0, 5.1]);
  const last = path.length - 1;
  s.tube(
    path,
    path.map((_, i) => (i === last ? 0.01 : i === last - 1 ? 0.7 : 0.95)),
    STEEL,
    BRUSHED,
    12,
  );
  s.group([0, 0, 0.9], [Math.PI / 2, 0, 0], () =>
    s.cylinder(zero, 1.1, 0.8, STEEL, 0.15, BRUSHED, 18),
  );
}

/** A hinge on the joint at `x`. */
function hinge(s: Sculpt, x: number, y: number) {
  box(s, [x, y, LEAF + 0.15], [4.6, 6.4, 0.3], GRAPHITE, 0, POWDER);
  const r = 0.85;
  s.lathe(
    [x, y - 5, LEAF + 0.75],
    [
      [0, 0],
      [0.1, r],
      [3.2, r],
      [3.3, r - 0.2],
      [3.4, r],
      [6.6, r],
      [6.7, r - 0.2],
      [6.8, r],
      [9.9, r],
      [10, 0],
    ],
    GRAPHITE,
    POWDER,
    10,
  );
}

const POLE = { y: 222, z: 7, r: 1.2 };

/** A linen curtain between two places along X, pushed together on its rings. */
function curtain(s: Sculpt, from: number, to: number, seed: number) {
  const folds = 8,
    foot = 1,
    head = 218.2;
  // From +X to -X, so that it faces the room.
  const across = (u: number, down: number) => {
    const uneven =
      0.022 * Math.sin(u * 15 + seed) + 0.014 * Math.sin(u * 31 + seed * 2.3);
    const sway =
      down *
      0.016 *
      Math.sin(u * 9 + seed * 1.7 + down * 2.4) *
      Math.sin(u * Math.PI);
    // It's wider at the bottom, where no rings hold it.
    const middle = (from + to) / 2,
      half = ((to - from) / 2) * (0.9 + 0.08 * down);
    const inside = Math.min(1, 8 * u * (1 - u));
    return middle + half * (1 - 2 * (u + uneven * inside + sway));
  };
  const at = (u: number, y: number): Point => {
    const down = (head - y) / (head - foot);
    const loose = 1 - Math.exp(-down * 14);
    const turn = u * folds * TAU + down * 0.5 * Math.sin(u * 11 + seed);
    const deep =
      (1.15 + 0.8 * loose) *
      (0.86 + 0.14 * Math.sin(u * 23 + seed * 3 + down * 3.1));
    return [
      across(u, down) + loose * 0.5 * Math.sin(turn * 2),
      y -
        (1 - loose) * 0.3 * (1 - Math.cos(turn)) +
        down * 0.12 * Math.sin(u * 17 + seed),
      POLE.z + deep * Math.sin(turn),
    ];
  };
  /** From one height up to another. */
  const cloth = (low: number, high: number, rows: number, paint: Paint) =>
    sheet(
      s,
      folds * 10,
      rows,
      (u, v) => at(u, low + v * (high - low)),
      paint,
      CLOTH,
    );
  // The seams of the hems are darker.
  const seam = tint(LINEN, 0.78);
  cloth(foot, 10, 1, LINEN);
  cloth(10, 10.3, 1, seam);
  cloth(10.3, 180, 5, LINEN);
  cloth(180, head, 3, LINEN);

  const r = 2.1,
    y = POLE.y + POLE.r - r + 0.2;
  for (let i = 0; i <= folds; i++) {
    const [x, , z] = at(i / folds, head);
    s.group([x, y, POLE.z], [0, 0.18 * Math.sin(i * 2.1 + seed), 0], () =>
      s.tube(
        Array.from({ length: 11 }, (_, k): Point => {
          const a = (k / 10) * TAU;
          return [0, r * Math.cos(a), r * Math.sin(a)];
        }),
        0.2,
        IRON,
        METAL + 0.45,
        5,
      ),
    );
    box(s, [x, y - r - 0.5, z], [0.4, 1.3, 0.5], IRON, 0, METAL + 0.45);
  }
}

/** Four glazed leaves to the garden, 260 wide and 212 high, with curtains. */
export function gardenDoors(hands: Hands) {
  const { s } = hands;
  const half = 130,
    top = 212;
  // A rail of aluminium to step over.
  box(s, [0, 0.8, -4], [half * 2 - 0.2, 1.6, 9.4], ALUMINIUM, 0.5, BRUSHED);
  for (const z of [-1.5, -0.7, 0.1])
    box(s, [0, 1.6, z], [half * 2 - 6, 0.3, 0.3], ALUMINIUM, 0, BRUSHED);
  casing(s, half, top);
  const meet = glazing(hands, [half, top], 2.8, { count: 4, foot: 5, bar: 85 });
  for (const x of [meet[0]!, meet[2]!])
    for (const y of [24, 106, 190]) hinge(s, x, y);

  // A plate with a lever on both leaves, and a lock below the lever.
  for (const side of [-1, 1]) {
    const x = side * 2.55,
      y = 107;
    box(s, [x, y - 6.5, LEAF + 0.35], [2.3, 23, 0.9], STEEL, 0.35, BRUSHED);
    s.group([x, y, LEAF + 0.6], [0, 0, side < 0 ? Math.PI : 0], () =>
      lever(s, 12.5),
    );
    s.group([x, y - 9, LEAF + 0.8], [Math.PI / 2, 0, 0], () =>
      s.cylinder(zero, 0.85, 0.5, STEEL, 0.1, METAL + 0.12, 16),
    );
    box(s, [x, y - 10.2, LEAF + 0.8], [1, 2, 0.4], STEEL, 0.1, METAL + 0.12);
    box(s, [x, y - 9.1, LEAF + 1.05], [0.22, 0.9, 0.14], RUBBER, 0, 0.6);
  }

  const { y, z, r } = POLE;
  s.group([0, y, z], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, r, 312, IRON, 0, METAL + 0.45, 18),
  );
  for (const x of [-153.2, 0, 153.2]) {
    s.group([x, y, 0], [Math.PI / 2, 0, 0], () => {
      s.cylinder([0, 0.4, 0], 2.6, 0.8, IRON, 0.2, METAL + 0.45, 18);
      s.cylinder([0, z / 2, 0], 0.7, z, IRON, 0, METAL + 0.45, 10);
    });
    s.group([x, y, z], [0, 0, Math.PI / 2], () =>
      s.cylinder(zero, r + 0.4, 1.4, IRON, 0, METAL + 0.45, 16),
    );
  }
  for (const side of [-1, 1])
    s.ball([side * 157.8, y, z], 2.1, IRON, METAL + 0.45, 16);
  curtain(s, 114, 158, 1);
  curtain(s, -158, -114, 4);
}

/** Two casements, 150 wide and 95 high from the sill, whose top is at 0 and
 * which reaches `deep` into the room. */
export function kitchenWindow(hands: Hands, deep: number) {
  casements(hands, deep, 75, 95);
  roller(hands.s);
}

/** Two casements without a blind, `half` as wide as the opening. */
export function casements(
  hands: Hands,
  deep: number,
  half: number,
  top: number,
) {
  const { s } = hands;
  casing(s, half, top);
  glazing(hands, [half, top], 1.6, { count: 2, foot: 0, bar: 38 });
  profile(
    s,
    [-half - 11, half + 11],
    [
      [-5, 0, 0, 1],
      [deep - 0.6, 0, 0, 1],
      [deep, -0.6, 1, 0],
      [deep, -2.6, 1, 0],
      [deep - 0.6, -3.2, 0, -1],
      [-5, -3.2, 0, -1],
    ],
    [-5, -3.2],
    PALE_STONE,
    HONED,
  );
  for (const side of [-1, 1]) {
    for (const y of [16, top - 15]) hinge(s, side * (half - 4.5), y);
    const x = side * 2.55;
    box(s, [x, 48, LEAF + 0.35], [2.3, 7.4, 0.9], STEEL, 0.4, BRUSHED);
    s.group([x, 49, LEAF + 0.6], [0, 0, -Math.PI / 2], () => lever(s, 11.5));
  }
}

/** The blind, on brackets on the casing. The cloth comes off behind its roll. */
function roller(s: Sculpt) {
  const y = 97,
    z = 4.6,
    r = 2.7,
    low = 78;
  s.group([0, y, z], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, r, 154, FLAX, 0.1, CLOTH, 24),
  );
  sheet(
    s,
    24,
    4,
    (u, v) => [
      77 - u * 154,
      low + v * (y - low),
      z - r + 0.1 + 0.06 * Math.sin(u * 21) * (1 - v),
    ],
    FLAX,
    CLOTH,
  );
  box(s, [0, low, z - r + 0.1], [154, 2.4, 0.9], FLAX, 0.4, CLOTH);
  for (const side of [-1, 1])
    box(s, [side * 77.7, y, z - 0.2], [0.5, 6, 6.4], TRIM, 0.1, 0.4);
  const loop = 40;
  s.tube(
    [
      [78.6, y, z - 1.4],
      [78.6, loop + 1.4, z - 1.4],
      [78.6, loop + 0.4, z - 1],
      [78.6, loop, z],
      [78.6, loop + 0.4, z + 1],
      [78.6, loop + 1.4, z + 1.4],
      [78.6, y, z + 1.4],
    ],
    0.16,
    TRIM,
    0.35,
    6,
  );
  s.group([78.6, y, z], [0, 0, Math.PI / 2], () =>
    s.cylinder(zero, 1.7, 1.2, TRIM, 0.2, 0.4, 18),
  );
}

/** Ovens at the height of one's hands, in a unit 60 wide and 60 deep. */
export function ovenTower(hands: Hands, height = 214) {
  const { s } = hands;
  const half = 30,
    deep = 60,
    back = deep - BOARD,
    top = height - 4;
  // Where the oven, the microwave and the upper door begin.
  const [bay, niche, upper] = [72, 132, 170];
  /** A box between two heights, from the wall forward, or from `z0`. */
  const fill = (
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    [z0, z1]: [number, number],
    paint: Paint = PAINT,
    finish = SATIN,
    radius = 0,
  ) =>
    box(
      s,
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [x1 - x0, y1 - y0, z1 - z0],
      paint,
      radius,
      finish,
    );
  const body: [number, number] = [-29.4, 29.4];
  fill([-28.2, 28.2], [0, PLINTH + 0.1], [0, deep - 5], tint(PAINT, 0.8));
  fill(body, [PLINTH, bay], [0, back], SHADOW, 0.7);
  fill(body, [upper, top], [0, back], SHADOW, 0.7);

  // The sides, framed like the doors but thinner.
  const bar = 6.4,
    edge = back - 0.1;
  const rails: [number, number][] = [
    [0, PLINTH + bar],
    [bay - bar / 2, bay + bar / 2],
    [niche - bar / 2, niche + bar / 2],
    [top - bar, top],
  ];
  for (const side of [-1, 1]) {
    const x = side * 29.55;
    s.quad(
      [x, 0, 0],
      [x, 0, edge],
      [x, top, edge],
      [x, top, 0],
      [side, 0, 0],
      PAINT,
      SATIN,
    );
    const board = (y: [number, number], z: [number, number]) =>
      fill(side < 0 ? [-half, -29.5] : [29.5, half], y, z);
    board([0, top], [0, bar]);
    board([0, top], [edge - bar, edge]);
    rails.forEach((rail, i) => {
      board(rail, [bar, edge - bar]);
      const above = rails[i + 1];
      if (!above) return;
      // Panels are darker beside their frame, as in the doors.
      const wide = edge / 2 - bar;
      s.group([x, 0, edge / 2], [0, (side * Math.PI) / 2, 0], () => {
        for (const [from, to, light] of [
          [0, 0.6, 0.72],
          [0.6, 1.3, 0.88],
        ] as const)
          border(
            s,
            [-wide, wide, rail[1], above[0]],
            [
              [from, 0.06],
              [to, 0.06],
            ],
            0,
            tint(PAINT, light),
            SATIN,
          );
      });
    });
    // The panel's thickness beside the plinth.
    fill(
      side < 0 ? [-29.5, -28.2] : [28.2, 29.5],
      [0, PLINTH + 0.1],
      [0, edge],
    );
  }

  const at = (y: number): Point => [-half, y, back];
  doors(s, at(PLINTH), [half * 2, bay - PLINTH], "top");
  doors(s, at(upper), [half * 2, top - upper], "bottom");
  /** The glass of what stands in a bay has to move with it. */
  const put = (place: Point, draw: (hands: Hands) => void) =>
    s.group(place, zero, () =>
      hands.glass.group(place, zero, () => draw(hands)),
    );
  put([0, bay, BOARD], oven);

  // The niche. Its floor is oak, like the open shelves.
  const [floor, roof] = [niche + 2, upper - 2];
  const inner = 28.05;
  for (const side of [-1, 1]) {
    fill(
      side < 0 ? [-29.85, -inner] : [inner, 29.85],
      [niche + 0.15, upper - 0.15],
      [back, deep],
      PAINT,
      SATIN,
      0.15,
    );
    s.quad(
      [side * inner, floor, 0],
      [side * inner, floor, back],
      [side * inner, roof, back],
      [side * inner, roof, 0],
      [-side, 0, 0],
      PAINT,
      SATIN,
    );
  }
  fill([-inner, inner], [niche + 0.15, floor], [1, deep], OAK, GRAIN_X, 0.15);
  fill([-inner, inner], [roof, upper - 0.15], [1, deep], PAINT, SATIN, 0.15);
  fill([-inner, inner], [floor, roof], [0, 1]);
  put([0, floor, deep - 20], microwave);
  cornice(s, half * 2, height, deep);
}

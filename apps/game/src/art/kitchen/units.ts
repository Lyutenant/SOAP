import { seedRandom, tint, type Point, type Sculpt } from "../sculpt";
import { towel } from "../kit/household";
import type { Hands } from "../kit/plan";
import { zero, box } from "../kit/shapes";
import { METAL, STONE, WOOD } from "../kit/surface";

// The kitchen's cupboards and worktops, in centimetres. Each run stands on the
// floor with its back at Z 0 and faces +Z. Its panels at the ends come on top of
// the widths that it is given.

export const PAINT = 0x6f8580;
export const SATIN = 0.42;
/** What shows between two fronts. */
export const SHADOW = tint(PAINT, 0.28);
const BRASS = 0xb08d57;
const BRUSHED = METAL + 0.25;
export const PALE_STONE = 0xdedad0;
export const HONED = STONE + 0.2;
export const OAK = 0xc0915c;
export const GRAIN_X = WOOD + 0.1;
const GRAIN_Z = WOOD + 0.3;
const LINING = 0xe9e5da;
const CREAM = 0xf0ebdf;
const CLAY = 0xb9755a;
const NAVY = 0x3a4a63;
const FLAX = 0xcdbb9a;
const CLEAR = 0xf2f6f5;

export const PLINTH = 10;
const TOP = 4;
const GAP = 0.3;
/** Of a front, and of the panel at the end of a run. */
export const BOARD = 2;
/** The bar of a shaker frame. */
const FRAME = 6.4;
const OVEN = { width: 60, low: 14, high: 74 };
/** The board at each side of a cupboard that one can look into. */
const SIDE = 1.8;
/** How far the bay reaches into the island. */
const OVEN_DEEP = 60;

type Kind = "doors" | "drawers" | "sink" | "dishwasher";
export type Front = [width: number, kind: Kind];

/** How far in from the edge, how far out from the back, which way it faces
 * (sideways, forward) and how light it is. */
type Step = [number, number, number, number, number];

/** A shaker front that fills a width and a height from its lower left corner,
 * less the gap around it. Its back is at `z`. With `open` it's only a frame. */
function front(
  s: Sculpt,
  [left, low, z]: Point,
  [width, height]: [number, number],
  open = false,
) {
  const w = width / 2 - GAP / 2,
    h = height / 2 - GAP / 2;
  const f = Math.min(FRAME, height * 0.26);
  const steps: Step[] = [
    [0, 0, 1, 0, 1],
    [0, BOARD - 0.25, 1, 0, 1],
    [0.25, BOARD, 0, 1, 1],
    [f - 0.15, BOARD, 0, 1, 1],
    [f, BOARD - 0.15, -1, 0, 1],
    // The panel lies deeper, and it's darker in the corners.
    [f, open ? 0 : 1, -1, 0, 0.72],
    [f, 1, 0, 1, 0.8],
    [f + 1.2, 1, 0, 1, 1],
  ];
  const seen = open ? steps.slice(0, 6) : steps;
  const at = (side: number, [inset, out]: Step): Point => [
    left + width / 2 + (side === 1 || side === 2 ? 1 : -1) * (w - inset),
    low + height / 2 + (side === 2 || side === 3 ? 1 : -1) * (h - inset),
    z + out,
  ];
  for (let side = 0; side < 4; side++) {
    const [x, y] = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ][side] as [number, number];
    seen.forEach((step, i) => {
      const [, , away, ahead, light] = step;
      const k = s.size;
      for (const corner of [side, (side + 1) % 4])
        s.vertex(
          at(corner, step),
          [x * away, y * away, ahead],
          tint(PAINT, light),
          SATIN,
        );
      if (i && i !== 6) s.join(k - 2, k - 1, k + 1, k);
    });
  }
  if (open) return;
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => at(i, steps[7]!));
  s.quad(a!, b!, c!, d!, [0, 0, 1], PAINT, SATIN);
}

/** A slim bow handle, centred on a point of the front. */
function handle(
  s: Sculpt,
  at: Point,
  length: number,
  upright = false,
  reach = 3,
) {
  const r = 0.9,
    half = length / 2;
  s.group(at, [0, 0, upright ? Math.PI / 2 : 0], () => {
    const path: Point[] = [[-half, 0, 0]];
    for (const end of [-1, 1])
      for (let i = 0; i <= 3; i++) {
        const a = ((end < 0 ? i : 3 - i) / 6) * Math.PI;
        path.push([
          end * (half - r + r * Math.cos(a)),
          0,
          reach - r + r * Math.sin(a),
        ]);
      }
    path.push([half, 0, 0]);
    s.tube(path, 0.48, BRASS, BRUSHED, 10);
    for (const x of [-half, half])
      s.group([x, 0, 0.2], [Math.PI / 2, 0, 0], () =>
        s.cylinder(zero, 0.95, 0.4, BRASS, 0.15, BRUSHED, 14),
      );
  });
}

/** One door or two. The handles are where a hand comes from: near the top of low
 * doors, near the bottom of high ones. A single door opens at `side`. */
export function doors(
  s: Sculpt,
  [left, low, z]: Point,
  [width, height]: [number, number],
  grip: "top" | "bottom",
  side = 1,
  { pair = width > 60, open = false } = {},
) {
  const leaf = pair ? width / 2 : width;
  const y = grip === "top" ? low + height - 15 : low + 15;
  for (const i of pair ? [0, 1] : [0]) {
    const x = left + i * leaf;
    front(s, [x, low, z], [leaf, height], open);
    const right = pair ? i === 0 : side > 0;
    handle(
      s,
      [right ? x + leaf - FRAME / 2 : x + FRAME / 2, y, z + BOARD],
      15,
      true,
    );
  }
}

/** Three drawers, the top one for cutlery. */
function drawers(
  s: Sculpt,
  [left, low, z]: Point,
  [width, height]: [number, number],
) {
  const deep = (height - 16) / 2;
  for (const [y, h] of [
    [0, deep],
    [deep, deep],
    [deep * 2, 16],
  ] as const) {
    front(s, [left, low + y, z], [width, h]);
    handle(
      s,
      [
        left + width / 2,
        low + y + h - (h > 20 ? FRAME / 2 : h / 2),
        z + (h > 20 ? BOARD : 1),
      ],
      Math.min(22, width * 0.4),
      false,
      h > 20 ? 3 : 4,
    );
  }
}

/** A place on an outline: how far out from the wall, how high, and which way it
 * faces (out, up). */
type Place = [number, number, number, number];

/** Draws an outline between places along X. Its ends are filled from a corner.
 * `holes` is the place before which every other stretch along X is left open. */
export function profile(
  s: Sculpt,
  across: number[],
  outline: Place[],
  corner: [number, number],
  paint: number,
  finish: number,
  holes = 0,
) {
  const first = s.size,
    n = across.length;
  outline.forEach(([z, y, out, up], j) =>
    across.forEach((x, i) => {
      s.vertex([x, y, z], [0, up, out], paint, finish);
      const k = first + j * n + i;
      const hole = j === holes && i % 2 === 0;
      if (i && j && !hole) s.join(k - 1, k, k - n, k - n - 1);
    }),
  );
  for (const [x, side] of [
    [across[0]!, -1],
    [across.at(-1)!, 1],
  ] as const) {
    const k = s.size,
      last = outline.length;
    for (const [z, y] of [corner, ...outline])
      s.vertex([x, y, z], [side, 0, 0], paint, finish);
    for (let i = 1; i < last; i += 2)
      s.join(k, k + i, k + i + 1, k + Math.min(i + 2, last));
  }
}

/** A worktop with a soft front edge, its top at `y`. Holes are left open between
 * two places along it, 10 from the back and 10 from the front. */
function worktop(
  s: Sculpt,
  half: number,
  y: number,
  depth: number,
  holes: [number, number][],
) {
  const r = 0.8,
    under = y - TOP,
    near = depth - 10;
  const edge = [0, 1, 2, 3].map((i): Place => {
    const a = (i / 6) * Math.PI;
    const [up, out] = [Math.cos(a), Math.sin(a)];
    return [depth - r + r * out, y - r + r * up, out, up];
  });
  profile(
    s,
    [-half, ...holes.flat(), half],
    [
      [0, y, 0, 1],
      [10, y, 0, 1],
      [near, y, 0, 1],
      ...edge,
      [depth, under + 0.3, 1, 0],
      [depth - 0.3, under, 0, -1],
      [near, under, 0, -1],
    ],
    [0, under],
    PALE_STONE,
    HONED,
    2,
  );
  // No u and v, because stone that has them gets joints.
  const wall = (
    [x0, z0]: [number, number],
    [x1, z1]: [number, number],
    facing: Point,
  ) =>
    s.quad(
      [x0, under, z0],
      [x1, under, z1],
      [x1, y, z1],
      [x0, y, z0],
      facing,
      PALE_STONE,
      HONED,
      0,
      0,
    );
  for (const [a, b] of holes) {
    wall([a, 10], [b, 10], [0, 0, 1]);
    wall([b, near], [a, near], [0, 0, -1]);
    wall([a, near], [a, 10], [1, 0, 0]);
    wall([b, 10], [b, near], [-1, 0, 0]);
  }
}

/** Plates, or bowls if each one stands well above the one below. */
function plates(s: Sculpt, at: Point, r: number, count: number, rise = 1.1) {
  const lip = rise * 1.5,
    last = (count - 1) * rise;
  const stack = Array.from({ length: count }, (_, i): [number, number][] => [
    [i * rise, r * 0.56],
    [i * rise + lip * 0.3, r * 0.82],
    [i * rise + lip - 0.3, r * 0.985],
    [i * rise + lip, r],
    [i * rise + lip, r * 0.97],
  ]);
  s.lathe(
    at,
    [
      [0, 0],
      ...stack.flat(),
      [last + lip * 0.3 + 0.3, r * 0.76],
      [last + 0.4, r * 0.5],
      [last + 0.4, 0],
    ],
    CREAM,
    0.14,
    32,
  );
}

function mug(s: Sculpt, [x, y, z]: Point, turn: number, paint: number) {
  s.group([x, y, z], [0, turn, 0], () => {
    s.lathe(
      zero,
      [
        [0, 0],
        [0, 3.4],
        [0.5, 3.9],
        [9, 4],
        [9.2, 3.85],
        [9, 3.6],
        [1, 3.4],
        [1, 0],
      ],
      paint,
      0.16,
      24,
    );
    s.tube(
      Array.from({ length: 8 }, (_, i): Point => {
        const a = (i / 7 - 0.5) * Math.PI;
        return [3.7 + Math.cos(a) * 2.6, 4.7 + Math.sin(a) * 2.7, 0];
      }),
      0.55,
      paint,
      0.16,
      8,
    );
  });
}

/** The sides, the back and the top of a cupboard that one can look into. It
 * reaches from Z 0 to `depth`. */
function carcass(
  s: Sculpt,
  [left, low, depth]: Point,
  [width, height]: [number, number],
) {
  const board = (center: Point, size: Point) =>
    box(s, center, size, LINING, 0.15, SATIN);
  const x = left + width / 2,
    y = low + height / 2,
    inner = width - SIDE * 2;
  for (const at of [left + SIDE / 2, left + width - SIDE / 2])
    board([at, y, depth / 2], [SIDE, height, depth]);
  board([x, y, 0.6], [inner, height, 1.2]);
  board([x, low + height - SIDE / 2, depth / 2], [inner, SIDE, depth - 0.2]);
}

/** Low units along X, centred on 0, listed from -X to +X. The worktop reaches
 * `depth`, and the fronts end 2 before it. */
export function baseUnits(s: Sculpt, fronts: Front[], depth = 80) {
  const total = fronts.reduce((sum, [width]) => sum + width, 0);
  const height = 90,
    under = height - TOP,
    face = depth - 2,
    back = face - BOARD;
  const tall = under - PLINTH;
  box(
    s,
    [0, PLINTH / 2, (face - 5) / 2],
    [total, PLINTH, face - 5],
    tint(PAINT, 0.8),
    0,
    SATIN,
  );
  for (const side of [-1, 1])
    end(s, [(side * total) / 2, 0, face / 2], side, [face, under]);

  const holes: [number, number][] = [];
  let left = -total / 2;
  for (const [width, kind] of fronts) {
    const x = left + width / 2;
    const body = (low: number, high: number, from = 0) =>
      box(
        s,
        [x, (low + high) / 2, (from + back) / 2],
        [width, high - low, back - from],
        SHADOW,
        0,
        0.7,
      );
    const at: Point = [left, PLINTH, back],
      size: [number, number] = [width, tall];
    // A single door opens at the side of the middle of the run.
    const side = x > 0 ? -1 : 1;
    if (kind === "doors") {
      body(PLINTH, under);
      doors(s, at, size, "top", side);
    } else if (kind === "drawers") {
      body(PLINTH, under);
      drawers(s, at, size);
    } else if (kind === "sink") {
      // A rail behind the doors and one by the wall carry the worktop.
      body(PLINTH, 65);
      body(65, under, back - 2);
      box(s, [x, (65 + under) / 2, 1], [width, under - 65, 2], SHADOW, 0, 0.7);
      doors(s, at, size, "top", side);
      holes.push([left, left + width]);
    } else {
      body(PLINTH, under);
      front(s, at, size);
      const y = under - FRAME / 2;
      handle(s, [x, y, face], width - 14, false, 4.4);
      // Drawn at half its size, because it's thinner than a bath towel.
      const over: Point = [x + 8, y - 0.35, face + 4.4];
      s.group(over, zero, () => towel(s, 0, 0, 0, 54, 66, 34, FLAX, 3), 0.5);
    }
    left += width;
  }
  worktop(s, total / 2 + BOARD, height, depth, holes);
}

/** What's above and below an oven, whose bay stays empty. */
function bay(
  s: Sculpt,
  left: number,
  width: number,
  [rear, face]: [number, number],
  under: number,
) {
  box(
    s,
    [left + width / 2, (PLINTH + GAP + OVEN.low) / 2, (rear + face) / 2],
    [width - GAP, OVEN.low - PLINTH - GAP, face - rear],
    PAINT,
    0.2,
    SATIN,
  );
  front(s, [left, OVEN.high, face - BOARD], [width, under - OVEN.high]);
}

/** A panel at the end of a run, with the same frame as the fronts. `at` is on
 * the floor, in the middle of its inner side. */
function end(
  s: Sculpt,
  at: Point,
  side: number,
  [width, height]: [number, number],
) {
  const half = width / 2;
  s.group(at, [0, (side * Math.PI) / 2, 0], () => {
    front(s, [-half - GAP / 2, -GAP / 2, 0], [width + GAP, height + GAP]);
    // Its inner side shows beside the plinth.
    s.quad(
      [half, 0, 0],
      [-half, 0, 0],
      [-half, height, 0],
      [half, height, 0],
      [0, 0, -1],
      PAINT,
      SATIN,
    );
  });
}

/** Steps out over the top of tall and hanging units, up to `y`. */
export function cornice(s: Sculpt, width: number, y: number, depth: number) {
  box(
    s,
    [0, y - 3, depth / 2 + 0.3],
    [width + 1.2, 2.4, depth + 0.6],
    PAINT,
    0.3,
    SATIN,
  );
  box(
    s,
    [0, y - 1, depth / 2 + 0.9],
    [width + 3.6, 2, depth + 1.8],
    PAINT,
    0.6,
    SATIN,
    2,
  );
}

/** Units for the wall, centred on X 0 and listed from -X to +X, with their
 * underside at Y 0. The one in the middle has glass doors. */
export function wallUnits(hands: Hands, widths: number[], height = 70) {
  const { s } = hands;
  const total = widths.reduce((sum, width) => sum + width, 0);
  const face = 35,
    back = face - BOARD,
    floor = 2,
    top = height - 4;
  for (const side of [-1, 1])
    box(
      s,
      [side * (total / 2 + 1), top / 2, face / 2],
      [2, top, face],
      PAINT,
      0.2,
      SATIN,
    );
  cornice(s, total + 4, height, face);
  // The doors hang lower than the units. This is what one sees behind them.
  box(s, [0, 1.1, back - 0.6], [total, 1.8, 1.2], PAINT, 0, SATIN);
  let left = -total / 2;
  widths.forEach((width, i) => {
    const x = left + width / 2;
    const side = x > 0 ? -1 : 1;
    const glazed = i === Math.floor(widths.length / 2);
    if (glazed) china(hands, [left, floor + 1, back], [width, top - floor - 1]);
    else
      box(
        s,
        [x, (floor + 1 + top) / 2, back / 2],
        [width, top - floor - 1, back],
        SHADOW,
        0,
        0.7,
      );
    // The underside is higher than the doors, so that they hide its lamp.
    box(s, [x, floor + 0.5, back / 2], [width, 1, back], PAINT, 0, SATIN);
    s.cylinder([x, floor - 0.2, 20], 3.4, 0.4, 0xd9d6cc, 0.1, 0.3, 24);
    s.cylinder([x, floor - 0.35, 20], 2.7, 0.3, CREAM, 0.1, 0.5, 24);
    doors(s, [left, 0, back], [width, top], "bottom", side, { open: glazed });
    if (glazed) {
      const pair = width > 60,
        leaf = pair ? width / 2 : width;
      for (const from of pair ? [left, left + leaf] : [left]) {
        const [a, b] = [from + FRAME, from + leaf - FRAME],
          [c, d] = [FRAME, top - FRAME],
          z = back + 0.8;
        hands.glass.quad(
          [a, c, z],
          [b, c, z],
          [b, d, z],
          [a, d, z],
          [0, 0, 1],
          CLEAR,
          0.02,
        );
      }
    }
    left += width;
  });
}

/** The inside of the unit with glass doors: plates below, mugs above them and
 * glasses on top. */
function china(
  { s, glass }: Hands,
  [left, low, depth]: Point,
  [width, height]: [number, number],
) {
  const x = left + width / 2,
    inner = width - SIDE * 2;
  carcass(s, [left, low, depth], [width, height]);
  const gap = (height - 3) / 3;
  const floors = [0, 1, 2].map((i) => low + 1.2 + i * gap);
  box(s, [x, low + 0.6, depth / 2], [inner, 1.2, depth], LINING, 0, 0.5);
  // Where the two doors meet.
  if (width > 60)
    box(s, [x, low + height / 2, depth - 1], [3, height, 2], PAINT, 0, SATIN);
  for (const y of floors.slice(1))
    box(
      s,
      [x, y - 0.8, depth / 2 - 1],
      [inner, 1.6, depth - 2.4],
      OAK,
      0.2,
      GRAIN_X,
    );
  const step = 10.4;
  const count = Math.floor((inner - 2) / step);
  const along = (i: number) => x + (i - (count - 1) / 2) * step;

  const dishes = Math.max(1, Math.floor(inner / 25));
  for (let i = 0; i < dishes; i++) {
    const at = left + SIDE + (inner * (i + 0.5)) / dishes;
    if (i % 2) plates(s, [at, floors[0]!, 18], 8, 4, 2.8);
    else plates(s, [at, floors[0]!, 17], 12, 7);
  }
  for (let i = 0; i < count; i++) {
    const paint = [CREAM, CLAY, CREAM, NAVY, 0x9fb0a4][i % 5]!;
    mug(s, [along(i), floors[1]!, 23], 0.7 + (i % 3) * 0.3, paint);
    if (i % 3) mug(s, [along(i), floors[1]!, 11], 0.9, CREAM);
  }
  for (let i = 0; i < count; i++)
    for (const z of [12, 23]) {
      const stem = i >= count / 2;
      glass.lathe(
        [along(i), floors[2]!, z],
        stem
          ? [
              [0, 0],
              [0, 3.4],
              [0.3, 3.4],
              [0.9, 0.5],
              [7.4, 0.4],
              [7.9, 1.5],
              [9, 2.8],
              [10.6, 3.7],
              [12.6, 4],
              [14.6, 3.8],
              [16.6, 3.2],
            ]
          : [
              [0, 0],
              [0, 2.9],
              [10, 3.7],
              [10, 3.45],
              [1.2, 2.7],
              [1.2, 0],
            ],
        CLEAR,
        0.04,
        20,
      );
    }
}

/** A tall cupboard for food, `width` over all, with its fronts at `depth`. */
export function larder(s: Sculpt, width: number, height = 200, depth = 72) {
  const top = height - 4,
    back = depth - BOARD,
    inner = width - BOARD * 2,
    split = 92;
  box(
    s,
    [0, PLINTH / 2, (depth - 5) / 2],
    [inner, PLINTH, depth - 5],
    tint(PAINT, 0.8),
    0,
    SATIN,
  );
  box(
    s,
    [0, (PLINTH + top) / 2, back / 2],
    [inner, top - PLINTH, back],
    SHADOW,
    0,
    0.7,
  );
  for (const side of [-1, 1]) {
    end(s, [(side * inner) / 2, 0, depth / 2], side, [depth, split]);
    end(s, [(side * inner) / 2, split, depth / 2], side, [depth, top - split]);
  }
  const both = { pair: true };
  doors(s, [-inner / 2, PLINTH, back], [inner, split - PLINTH], "top", 1, both);
  doors(s, [-inner / 2, split, back], [inner, top - split], "bottom", 1, both);
  cornice(s, width, height, depth);
}

/** A curved bracket that holds up a worktop at `at`, reaching out along Z. */
function bracket(s: Sculpt, [x, y, z]: Point) {
  const reach = 24,
    drop = 27,
    n = 8;
  const curve = Array.from({ length: n + 1 }, (_, i): Place => {
    const a = ((i / n) * Math.PI) / 2;
    const [out, down] = [Math.sin(a), Math.cos(a)];
    return [
      z + reach - (reach - 3) * out,
      y - drop + (drop - 3) * down,
      out,
      -down,
    ];
  });
  profile(
    s,
    [x - 2.4, x + 2.4],
    [
      [z + reach, y, 1, 0],
      [z + reach, y - 3, 1, 0],
      ...curve,
      [z + 3, y - drop, 0, -1],
      [z, y - drop, 0, -1],
    ],
    [z, y],
    PAINT,
    SATIN,
  );
}

/** An island that runs along Z, centred on 0, 0. There is a bay for an oven in
 * its -X side, and people can sit at its +Z end. */
export function island(s: Sculpt, width: number, length: number, height = 90) {
  const under = height - TOP,
    tall = under - PLINTH,
    face = width / 2 - 3,
    back = face - BOARD;
  const low = -length / 2 + 3,
    high = length / 2 - 30;
  const from = -50,
    to = from + OVEN.width;
  /** A plain box between two heights and two places along X and Z. */
  const fill = (
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    [z0, z1]: [number, number],
    paint: Point = SHADOW,
  ) =>
    box(
      s,
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      [x1 - x0, y1 - y0, z1 - z0],
      paint,
      0,
      0.7,
    );
  fill(
    [5 - face, face - 5],
    [0, PLINTH],
    [low + 5, high - 5],
    tint(PAINT, 0.8),
  );
  fill([-back, back], [PLINTH, under], [low + BOARD, from]);
  fill([-back, back], [PLINTH, under], [to, high - BOARD]);
  fill([OVEN_DEEP - face, back], [PLINTH, under], [from, to]);

  /** Units of 40 to 75 between two places along a side. */
  const row = (a: number, b: number, kinds: ("doors" | "drawers")[]) => {
    const count = Math.max(1, Math.round((b - a) / 56)),
      step = (b - a) / count;
    for (let i = 0; i < count; i++) {
      const at: Point = [a + i * step, PLINTH, back];
      if (kinds[i % kinds.length] === "doors")
        doors(s, at, [step, tall], "top", i % 2 ? -1 : 1);
      else drawers(s, at, [step, tall]);
    }
  };
  s.group(zero, [0, -Math.PI / 2, 0], () => {
    row(low + BOARD, from, ["drawers"]);
    row(to, high - BOARD, ["doors", "drawers"]);
    bay(s, from, OVEN.width, [face - OVEN_DEEP, face], under);
  });
  s.group(zero, [0, Math.PI / 2, 0], () =>
    row(BOARD - high, -low - BOARD, ["doors", "drawers"]),
  );
  // Both ends have two panels.
  for (const [z, turn] of [
    [low + BOARD, Math.PI],
    [high - BOARD, 0],
  ] as const)
    s.group([0, 0, z], [0, turn, 0], () => {
      for (const x of [-face, 0]) front(s, [x, PLINTH, 0], [face, tall]);
    });
  for (const x of [-0.5, 0.5]) bracket(s, [x * face, under, high - 1]);

  // Oak staves, glued side by side. Each one has its own colour.
  const board = TOP - 0.06;
  box(
    s,
    [0, under + board / 2, 0],
    [width, board, length],
    OAK,
    0.8,
    GRAIN_Z,
    3,
  );
  const rand = seedRandom(4);
  const staves = Math.round(width / 7),
    parts = Math.round(length / 24);
  const wide = (width - 1.6) / staves,
    long = (length - 1.6) / parts;
  for (let i = 0; i < staves; i++) {
    let light = 0.9 + rand() * 0.18;
    for (let j = 0; j < parts; j++) {
      if (rand() < 0.3) light = 0.9 + rand() * 0.18;
      const x = 0.8 - width / 2 + i * wide,
        z = 0.8 - length / 2 + j * long,
        y = height;
      s.quad(
        [x, y, z + long],
        [x + wide, y, z + long],
        [x + wide, y, z],
        [x, y, z],
        [0, 1, 0],
        tint(OAK, light),
        GRAIN_Z,
      );
    }
  }
}

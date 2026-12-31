import {
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import { trailing } from "../kit/household";
import { bend, box, pairs, sheet, zero } from "../kit/shapes";
import { METAL, WOOD } from "../kit/surface";
import { profile } from "../kitchen/units";

// What an office is kept on and in: desks, tables, shelves, chests and what fills
// them, in centimetres. Each thing stands on the floor at 0, 0. If it belongs
// against a wall, the wall is at Z 0 and it faces +Z, with +X on its left.

const OAK = 0xc0915c;
const WALNUT = 0x7d5637;
const PINE = 0xdcc39a;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const GRAIN_Z = WOOD + 0.3;
const STEEL = 0x1d1e20;
const POWDER = 0.45;
const BRASS = 0xb8925a;
const BRUSHED = METAL + 0.25;
const CHROME = 0xcfd2d4;
const PETROL = 0x24434d;
const SATIN = 0.42;
const PAPER = 0xf4f0e6;
const CREAM = 0xeee6d5;
const CARD = 0x8d6f4c;
const CLAY = 0xb9684a;
const SAGE = 0x8a9378;
const INK = 0x2c3036;
/** What shows between two fronts. */
const SHADOW = 0x17130f;

const DESK = 73;
const PLINTH = 8;
const BOARD = 2.5;

/** The paint of a book and of what's printed on it. Those at the start are the
 * most common. */
const COVERS: [number, number][] = [
  [0xece7db, 0x4a4b4c],
  [0xded7c6, 0x8a4038],
  [0x2b2c2e, 0xd6cfbd],
  [0xd3cdbf, 0x3b4f63],
  [0xe8e4da, 0xa9694f],
  [0x85847f, 0xe6e1d4],
  [0xb3aea1, 0x3a3a3b],
  [0x34485a, 0xc4b283],
  [0xc7bda6, 0x4a4038],
  [0x3b3836, 0xb79a5e],
  [0x6a2f2b, 0xc9ad74],
  [0x535f4b, 0xddd4bd],
  [0x55595c, 0xc9b98f],
  [0x9d8a68, 0x33291f],
  [0xa35a40, 0xe6dac2],
  [0x71858c, 0xe9e5da],
  [0xb8974f, 0x3a2f1e],
  [0x34493f, 0xc4b283],
  [0x86795f, 0xe6dfcd],
  [0x4f3d31, 0xcdbb95],
  [0x848b74, 0x33363a],
  [0xb58f80, 0x5a3029],
];

type Random = () => number;
/** Two numbers that belong together: from and to, or a width and a height. */
type Spot = [number, number];
/** Left, right, low, high, and how far forward. */
type Loop = [number, number, number, number, number];

const between = ([a, b]: Spot) => (a + b) / 2;

/** A box, by where it starts and ends along X, Y and Z. */
function block(
  s: Sculpt,
  x: Spot,
  y: Spot,
  z: Spot,
  paint: Paint,
  finish: number,
  soft = 0,
) {
  const size: Point = [x[1] - x[0], y[1] - y[0], z[1] - z[0]];
  box(s, [between(x), between(y), between(z)], size, paint, soft, finish);
}

/** Something round that faces +Z. Its rings are pairs of how far forward they are
 * and how wide. */
function round(
  s: Sculpt,
  at: Point,
  rings: number[],
  paint: Paint,
  finish = BRUSHED,
  sides = 14,
) {
  s.group(at, [Math.PI / 2, 0, 0], () =>
    s.lathe(zero, pairs(rings), paint, finish, sides),
  );
}

const inset = ([l, r, b, t]: Loop, by: number, z: number): Loop => [
  l + by,
  r - by,
  b + by,
  t - by,
  z,
];

/** Rectangles that face +Z, each one joined to the next. The last is filled,
 * unless it's `open`. */
function relief(
  s: Sculpt,
  loops: Loop[],
  paint: Paint,
  finish: number,
  open = false,
) {
  const corners = loops.map(([l, r, b, t, z]): [Point, Point, Point, Point] => [
    [l, b, z],
    [r, b, z],
    [r, t, z],
    [l, t, z],
  ]);
  for (let side = 0; side < 4; side++) {
    const x = [0, 1, 0, -1][side]!,
      y = [-1, 0, 1, 0][side]!,
      next = (side + 1) % 4;
    for (let i = 1; i < loops.length; i++) {
      const from = corners[i - 1]!,
        to = corners[i]!;
      const [a, d] = [from[side]!, to[side]!];
      const out = (d[0] - a[0]) * x + (d[1] - a[1]) * y,
        ahead = d[2] - a[2];
      if (!out && !ahead) continue;
      const facing: Point = [x * ahead, y * ahead, -out];
      s.quad(a, from[next]!, to[next]!, d, facing, paint, finish);
    }
  }
  if (!open) s.quad(...corners.at(-1)!, [0, 0, 1], paint, finish);
}

/** A flat piece between two corners that are equally far along one axis. It faces
 * that way, or backwards if `side` is -1. */
function face(
  s: Sculpt,
  a: Point,
  b: Point,
  side: number,
  paint: Paint,
  finish: number,
) {
  const axis = a.findIndex((v, i) => v === b[i]);
  const corner = (k: number) =>
    a.map((v, i) => (i === (axis + k) % 3 ? b[i]! : v)) as Point;
  const n = a.map((_, i) => (i === axis ? side : 0)) as Point;
  s.quad(a, corner(1), b, corner(2), n, paint, finish);
}

/** The flat front of a drawer or a door, with soft edges. */
function front(
  s: Sculpt,
  at: Loop,
  thick: number,
  paint: Paint,
  finish: number,
) {
  const z = at[4] + thick;
  const loops = [at, inset(at, 0, z - 0.25), inset(at, 0.25, z)];
  relief(s, loops, paint, finish);
}

/** A flat patch that faces +Z, from its middle. */
function patch(
  s: Sculpt,
  [x, y, z]: Point,
  [w, h]: Spot,
  paint: Paint,
  finish = 0.7,
) {
  relief(s, [[x - w / 2, x + w / 2, y - h / 2, y + h / 2, z]], paint, finish);
}

/** A wooden top with soft edges. Boards run the long way, and they are cut into
 * pieces so that they catch the shadows of what stands on them. */
function top(
  s: Sculpt,
  [x0, x1]: Spot,
  [z0, z1]: Spot,
  y: number,
  thick: number,
  paint: Paint,
  board = 13,
) {
  const lengthways = x1 - x0 < z1 - z0,
    grain = lengthways ? GRAIN_Z : GRAIN_X,
    r = 0.7;
  const edge: Loop = [x0, x1, -z1, -z0, 0];
  /** How far in from the edge, and how far down from the top. */
  const steps: Spot[] = [
    [0.4, thick],
    [0, thick - 0.4],
    [0, r],
    [r * 0.3, r * 0.3],
    [r, 0],
  ];
  s.group([0, y, 0], [-Math.PI / 2, 0, 0], () =>
    relief(
      s,
      steps.map(([by, down]) => inset(edge, by, -down)),
      paint,
      grain,
      true,
    ),
  );
  s.group([0, y - thick, 0], [Math.PI / 2, 0, 0], () =>
    relief(s, [inset([x0, x1, z0, z1, 0], 0.4, 0)], paint, grain),
  );
  const [a0, a1, b0, b1] = (
    lengthways ? [z0, z1, x0, x1] : [x0, x1, z0, z1]
  ).map((v, i) => v + (i % 2 ? -r : r)) as [number, number, number, number];
  const boards = Math.max(1, Math.round((b1 - b0) / board)),
    pieces = Math.ceil((a1 - a0) / 15);
  const rand = seedRandom(Math.round(x1 * 7 + z1 * 3));
  for (let i = 0; i < boards; i++) {
    const tone = tint(paint, 0.94 + rand() * 0.12),
      first = s.size;
    for (let j = 0; j <= pieces; j++) {
      const a = a0 + ((a1 - a0) * j) / pieces;
      for (const n of [i, i + 1]) {
        const b = b0 + ((b1 - b0) * n) / boards;
        s.vertex(lengthways ? [b, y, a] : [a, y, b], [0, 1, 0], tone, grain);
      }
      const k = first + j * 2;
      if (j) s.join(k - 2, k, k + 1, k - 1);
    }
  }
}

/** A square steel bar between two points, cut level at both ends. */
function post(s: Sculpt, from: Point, to: Point) {
  const h = 2.5,
    c = 2;
  const ring = pairs([h, -c, h, c, c, h, -c, h, -h, c, -h, -c, -c, -h, c, -h]);
  ring.forEach(([x, z], i) => {
    const [u, w] = ring[(i + 1) % 8]!;
    s.quad(
      [from[0] + x, from[1], from[2] + z],
      [from[0] + u, from[1], from[2] + w],
      [to[0] + u, to[1], to[2] + w],
      [to[0] + x, to[1], to[2] + z],
      [w - z, 0, x - u],
      STEEL,
      POWDER,
    );
  });
}

/** A slim brass bow that is centred on a point of the front. */
function handle(s: Sculpt, [x, y, z]: Point, length: number) {
  const path = pairs([0, 0, 0, 1.9, 0.2, 2.4, 0.7, 2.6]);
  const half = (side: number) =>
    path.map(([by, out]): Point => [x + side * (length / 2 - by), y, z + out]);
  s.tube([...half(-1), ...half(1).reverse()], 0.5, BRASS, BRUSHED, 8);
}

function knob(s: Sculpt, at: Point) {
  round(s, at, [0, 0.6, 1, 0.55, 1.4, 1.3, 2, 1.15, 2.2, 0], BRASS);
}

/** A card in a metal frame, centred on a point of the front. */
function label(
  s: Sculpt,
  [x, y, z]: Point,
  [w, h]: Spot,
  metal: Paint = BRASS,
) {
  const edge: Loop = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z];
  const steps = pairs([0, 0, 0, 0.25, 0.4, 0.25, 0.4, 0.06]);
  const frame = steps.map(([by, out]) => inset(edge, by, z + out));
  relief(s, frame, metal, BRUSHED, true);
  patch(s, [x, y, z + 0.06], [w - 0.8, h - 0.8], PAPER);
  patch(s, [x + w * 0.06, y, z + 0.12], [w * 0.5, h * 0.14], INK);
}

/** What carries the end of a desk. A `bracket` is fixed to the wall, and `none`
 * is for an end that rests on the next desk. */
export type End = "drawers" | "legs" | "wall" | "bracket" | "none";

/** A desk with its back at Z 0. The ends are given from left to right, as one
 * sees them from the front. Between them there's only a rail at the back, which
 * reaches 14 below the top. */
export function desk(
  s: Sculpt,
  width: number,
  depth: number,
  ends: [End, End],
) {
  const under = DESK - 3.5,
    half = width / 2;
  top(s, [-half, half], [0, depth], DESK, 3.5, OAK);
  const rail: Spot = [-half + 3.5, half - 3.5];
  block(s, rail, [under - 14, under], [1.7, 3.5], OAK, GRAIN_X, 0.2);
  ends.forEach((end, i) => {
    const side = i ? -1 : 1;
    if (end === "drawers")
      s.group([side * (half - 22.5), 0, 3.6], zero, () =>
        drawerUnit(s, 42, under, depth - 6.7),
      );
    else if (end === "wall") {
      const panel: Point = [3.6, under, depth - 2];
      const at: Point = [side * (half - 2.3), under / 2, depth / 2];
      box(s, at, panel, OAK, 0.4, GRAIN_Y);
    } else if (end === "bracket") {
      const x = side * (half - 8),
        low = under - 34,
        out = depth * 0.7;
      box(s, [x, (low + under) / 2, 0.6], [6, 34, 1.2], STEEL, 0.2, POWDER);
      box(s, [x, under - 1, out / 2], [4, 2, out], STEEL, 0.2, POWDER);
      s.tube(
        [
          [x, low + 4, 1],
          [x, under - 2, out - 5],
        ],
        1.3,
        STEEL,
        POWDER,
        10,
      );
    } else if (end === "legs") {
      const x = side * (half - 5.5);
      for (const z of [6.5, depth - 6.5]) {
        post(s, [x, 0.8, z], [x, under, z]);
        box(s, [x, 0.4, z], [4.2, 0.8, 4.2], 0x0e0e0f, 0, 0.8);
      }
      const bar: Point = [4.9, 5, depth - 17];
      box(s, [x, under - 2.5, depth / 2], bar, STEEL, 0.5, POWDER);
    }
  });
}

/** Three drawers, from 3 above the floor up to `height`. */
function drawerUnit(s: Sculpt, width: number, height: number, depth: number) {
  const low = 3,
    half = width / 2,
    back = depth - 1.8,
    tall = height - low;
  block(s, [-half, half], [low, height], [0, back], OAK, GRAIN_Y, 0.2);
  for (const x of [-half + 5, half - 5])
    for (const z of [5, back - 5])
      box(s, [x, low / 2, z], [4, low, 4], STEEL, 0, POWDER);
  const middle: Point = [0, low + tall / 2, back + 0.05];
  patch(s, middle, [width - 0.6, tall - 0.6], SHADOW);
  let y = low;
  // The lowest one is for files that hang, and the top one for pencils.
  for (const [i, share] of [0.45, 0.32, 0.23].entries()) {
    const up = y + tall * share;
    const face: Loop = [-half, half, y + (i ? 0.2 : 0), up - 0.2, back];
    front(s, face, 1.8, tint(OAK, 0.96 + i * 0.04), GRAIN_X);
    handle(s, [0, i < 2 ? up - 5 : (y + up) / 2, depth], 16);
    y = up;
  }
}

/** A big work table along Z on two steel trestles. Nothing of it is lower than 66
 * but their legs, which stand near its ends. */
export function table(s: Sculpt, width: number, length: number) {
  const beam: Spot = [DESK - 7, DESK - 4],
    half = width / 2,
    out = length / 2 - 14.5;
  top(s, [-half, half], [-length / 2, length / 2], DESK, 4, OAK, 15);
  block(s, [-2.5, 2.5], beam, [2.5 - out, out - 2.5], STEEL, POWDER, 0.4);
  /** How far out a leg is. */
  const leg = (y: number) => width * (0.43 - 0.004 * y);
  for (const z of [-out, out]) {
    const reach = half * 0.86,
      tie = leg(24) - 2;
    block(s, [-reach, reach], beam, [z - 2.5, z + 2.5], STEEL, POWDER, 0.4);
    block(s, [-tie, tie], [22, 26], [z - 1.8, z + 1.8], STEEL, POWDER, 0.4);
    for (const side of [-1, 1]) {
      post(s, [side * leg(1), 1, z], [side * leg(beam[0]), beam[0], z]);
      box(s, [side * leg(0), 0.5, z], [9, 1, 7], STEEL, 0.2, POWDER);
    }
  }
}

interface Book {
  thick: number;
  tall: number;
  deep: number;
  cover: [Paint, Paint];
  /** How thick its cover is, and how far that sticks out over the pages. */
  board: number;
  sunk: number;
  pages: Paint;
  /** Which way its spine is printed. Above 4 it's plain. */
  print: number;
}

function anyBook(rand: Random, high: number, deep: number): Book {
  const tall = high * (0.74 + rand() * 0.26);
  const [paint, ink] = COVERS[Math.floor(rand() ** 1.4 * COVERS.length)]!,
    hard = rand() < 0.5;
  return {
    thick: 0.9 + rand() ** 1.9 * 3.8,
    tall,
    deep: Math.min(deep, tall * (0.66 + rand() * 0.12)),
    cover: [tint(paint, 0.94 + rand() * 0.1), ink],
    board: hard ? 0.26 : 0,
    sunk: hard ? 0.42 : 0,
    pages: [PAPER, CREAM, 0xe2d6bd][Math.floor(rand() * 3)]!,
    print: Math.floor(rand() * 5),
  };
}

/** Stands at Y 0 between X 0 and its thickness, with its spine towards +Z. Its
 * back is at Z 0, and nobody sees that unless it's loose. */
function volume(
  s: Sculpt,
  { thick, tall, deep, cover: [paint, ink], board, sunk, pages, print }: Book,
  loose = false,
) {
  const finish = board ? 0.55 : 0.34,
    near = deep - Math.min(0.6, thick * 0.2),
    back = sunk * 0.6;
  const outline: Point[] = [
    [0, near, -0.8],
    [thick * 0.22, deep, -0.25],
    [thick * 0.78, deep, 0.25],
    [thick, near, 0.8],
  ];
  const spine = (low: number, high: number, out: number, color: Paint) => {
    const first = s.size;
    outline.forEach(([x, z, side], i) => {
      for (const y of [low, high])
        s.vertex([x, y, z + out], [side, 0, 1], color, finish);
      const k = first + i * 2;
      if (i) s.join(k - 2, k, k + 1, k - 1);
    });
  };
  spine(0, tall, 0, paint);
  for (const [x, side] of pairs([0, -1, thick, 1]))
    face(s, [x, 0, 0], [x, tall, near], side, paint, finish);
  // The top, and for a loose one the bottom and the pages at its back.
  for (const up of loose ? [1, -1] : [1]) {
    const edge = up > 0 ? tall : 0,
      y = edge - up * sunk;
    face(s, [board, y, back], [thick - board, y, near], up, pages, 0.8);
    if (board)
      for (const x of [0, thick - board])
        face(s, [x, edge, 0], [x + board, edge, near], up, paint, finish);
    const [a, b, c, d] = outline.map(([x, z]): Point => [x, edge, z]);
    s.quad(a!, b!, c!, d!, [0, up, 0], paint, finish);
  }
  if (loose) {
    const last: Point = [thick - board, tall - sunk, back];
    face(s, [board, sunk, back], last, -1, pages, 0.9);
  }

  // Words that run down the spine, from too far away to read, and bands.
  const word = (from: number, to: number, share = 0.24) =>
    patch(
      s,
      [thick / 2, ((from + to) / 2) * tall, deep + 0.09],
      [Math.min(0.9, thick * share), (to - from) * tall],
      ink,
    );
  const band = (from: number, to: number) =>
    spine(from * tall, to * tall, 0.07, ink);
  if (print === 0) {
    word(0.4, 0.52);
    word(0.54, 0.72);
    word(0.8, 0.9, 0.16);
  } else if (print === 1) {
    band(0.84, 0.855);
    band(0.13, 0.145);
    word(0.48, 0.74);
  } else if (print === 2) {
    band(0.66, 0.84);
    word(0.06, 0.09, 0.4);
  } else if (print === 3) {
    word(0.62, 0.92);
    word(0.36, 0.58, 0.14);
    word(0.05, 0.08, 0.36);
  } else if (print === 4) {
    word(0.3, 0.6, 0.3);
    word(0.06, 0.09, 0.4);
  }
}

/** Books from `left` towards +X, over at most `length`. Their spines are near
 * `z`. One more leans on them at the end towards +X or, if it's -1, towards -X. */
function row(
  s: Sculpt,
  [left, y, z]: Point,
  length: number,
  [high, deep]: Spot,
  rand: Random,
  lean: -1 | 0 | 1,
  loose = false,
) {
  const tilt = 0.14 + rand() * 0.11;
  const tired = {
    ...anyBook(rand, high, deep),
    thick: 1.2 + rand() * 1.4,
  };
  const kept = lean ? tired.tall * Math.sin(tilt) + tired.thick + 0.4 : 0,
    from = lean < 0 ? left + kept : left,
    end = from + length - kept;
  const behind = (book: Book) => z - book.deep - rand() * 1.4;
  let x = from,
    support = 0;
  while (true) {
    const book = anyBook(rand, high, deep);
    // Some come in sets.
    const set = rand() < 0.06 ? 3 + Math.floor(rand() * 5) : 1;
    if (x + book.thick > end) break;
    for (let i = 0; i < set && x + book.thick <= end; i++) {
      s.group([x, y, behind(book)], zero, () => volume(s, book, loose));
      if (lean > 0 || !support) support = book.tall;
      x += book.thick + 0.06;
    }
  }
  if (!lean || !support) return;
  // It rests on its neighbour's edge, or with its own edge on its neighbour.
  const foot = Math.min(tired.tall * Math.sin(tilt), support * Math.tan(tilt));
  const at = lean > 0 ? x + foot : from - 0.06 - foot;
  s.group([at, y, behind(tired)], [0, 0, lean * tilt], () =>
    s.group([lean > 0 ? 0 : -tired.thick, 0, 0], zero, () =>
      volume(s, tired, loose),
    ),
  );
}

/** A row of books, 24 high at most, with one that leans. */
export function books(s: Sculpt, length: number, seed: number) {
  const high = 24;
  const deep = high * 0.72,
    at: Point = [-length / 2, 0, deep + 1.4];
  row(s, at, length, [high, deep], seedRandom(seed * 7919), 1, true);
}

/** Books that lie on each other, large ones first. */
export function bookPile(s: Sculpt, count: number, seed: number) {
  pile(s, count, seedRandom(seed * 7919));
}

function pile(s: Sculpt, count: number, rand: Random) {
  let y = 0;
  for (let i = 0; i < count; i++) {
    const book = anyBook(rand, 29 * (1 - (i / count) * 0.3), 24);
    const { tall, deep, cover } = book;
    book.thick = Math.min(3.6, book.thick + 0.5);
    const at: Point = [(rand() - 0.5) * 2, y, (rand() - 0.5) * 1.6];
    y += book.thick + 0.02;
    s.group(at, [0, (rand() - 0.5) * 0.3, 0], () => {
      s.group([tall / 2, 0, -deep / 2], [0, 0, Math.PI / 2], () =>
        volume(s, book, true),
      );
      if (i < count - 1) return;
      // What's on the front of the top one.
      s.group([0, book.thick + 0.05, 0], [-Math.PI / 2, 0, 0], () => {
        patch(s, zero, [tall * 0.7, deep * 0.62], cover[1]);
        patch(s, [0, 0, 0.05], [tall * 0.62, deep * 0.5], cover[0]);
      });
    });
  }
}

const FILE = 7.9;
const FILES = [0x33363a, 0x9b3a30, 0x55595e, 0x2f4a63, 0x7d8b6a, 0xc9a14a];

/** Lever-arch files, which are open at the top, and box files, which aren't. */
function files(s: Sculpt, count: number, rand: Random, loose = false) {
  const x = FILE / 2;
  let paint = 0;
  for (let i = 0; i < count; i++) {
    if (i % 3 === 0) paint = FILES[Math.floor(rand() * FILES.length)]!;
    const closed = rand() < 0.35,
      deep = closed ? 26 : 28.5,
      tall = closed ? 33 : 31.8;
    const file: Book = {
      thick: FILE - 0.12,
      tall,
      deep,
      cover: [paint, INK],
      board: closed ? 0 : 0.3,
      sunk: closed ? 0 : 1.2,
      pages: closed ? paint : PAPER,
      print: 5,
    };
    s.group([(i - count / 2) * FILE, 0, 29.5 - deep - rand()], zero, () => {
      volume(s, file, loose);
      patch(s, [x, tall * 0.66, deep + 0.06], [5.2, closed ? 7 : 13], PAPER);
      patch(s, [x, tall * 0.72, deep + 0.12], [3.4, 1], paint);
      patch(s, [x, tall * 0.66, deep + 0.12], [2.6, 0.5], INK);
      // The hole that a finger pulls it out by.
      const hole: Point = [x, tall * 0.24, deep + 0.02];
      round(s, hole, [0, 1.5, 0.25, 1.2, 0.1, 0.9], CHROME, BRUSHED, 12);
      round(s, hole, [0.08, 0.95, 0.08, 0], 0x0d0d0e, 0.8, 12);
    });
  }
}

/** Files in a row with their backs at Z 0. */
export function boxFiles(s: Sculpt, count: number) {
  files(s, count, seedRandom(count * 7919), true);
}

const HOLDER = 9.3;

/** Cardboard files full of magazines, which are lower at the front. */
function magazineFiles(s: Sculpt, count: number, rand: Random) {
  const paint = [CARD, PAPER, 0x3b3f44][Math.floor(rand() * 3)]!,
    w = HOLDER - 0.3,
    low = 11;
  const side = pairs([0, 0, 25, 0, 25, low, 9, 30, 0, 30]);
  const file = () => {
    for (const [x, out] of pairs([0, -1, w, 1])) {
      const k = s.size;
      for (const [z, y] of side) s.vertex([x, y, z], [out, 0, 0], paint, 0.75);
      s.join(k, k + 1, k + 2, k + 3);
      s.join(k, k + 3, k + 4, k + 4);
    }
    face(s, [0, 0, 25], [w, low, 25], 1, paint, 0.75);
    patch(s, [w / 2, low / 2 + 1, 25.06], [5.4, 4.4], PAPER);
    patch(s, [w / 2, low / 2 + 1.6, 25.12], [3.8, 0.6], INK);
    let x = 0.4;
    while (x < w - 1.6) {
      const thick = 0.7 + rand() * 0.9;
      const magazine: Book = {
        thick,
        tall: 27.5 + rand() * 2,
        deep: 21.5,
        cover: COVERS[Math.floor(rand() * COVERS.length)]!,
        board: 0,
        sunk: 0,
        pages: PAPER,
        print: 3,
      };
      s.group([x, 0.1, 1 + rand() * 0.8], zero, () => volume(s, magazine));
      x += thick + 0.05;
    }
  };
  for (let i = 0; i < count; i++)
    s.group([(i - count / 2) * HOLDER, 0, -rand()], zero, file);
}

/** Sheets of A4 that nobody has straightened. */
export function paperStack(s: Sculpt, high: number) {
  const rand = seedRandom(Math.round(high * 100) + 77);
  const layers = Math.max(3, Math.round(high / 0.42)),
    thick = high / layers;
  for (let i = 0; i < layers; i++) {
    // Now and then a bundle sticks out.
    const loose = i && rand() < 0.22 ? 2.2 : 0.5;
    const any = () => (rand() - 0.5) * loose;
    const white = [PAPER, 0xfbfaf6, PAPER, CREAM, 0xfbfaf6][i % 5]!,
      paint = i < layers - 1 && rand() < 0.07 ? 0xb4c2c6 : white;
    s.group([any(), thick * i, any() * 1.4], [0, any() * 0.09, 0], () =>
      box(s, [0, thick / 2, 0], [21, thick - 0.03, 29.7], paint, 0, 0.88),
    );
  }
  // A plan and some lines of text.
  s.group([0, high + 0.04, 0], [-Math.PI / 2, 0, 0], () => {
    const line = (x: number, y: number, w: number, h: number) =>
      patch(s, [x, y, 0], [w, h], 0x6b7078);
    for (const y of [2, 11]) line(0, y, 14, 0.2);
    for (const x of [-7, 1.5, 7]) line(x, 6.5, 0.2, 9);
    for (let k = 0; k < 6; k++)
      line(1.6 + (k % 3) * 0.6, -2 - k * 1.5, 13.6 - (k % 3) * 1.2, 0.3);
  });
}

/** A steel cabinet, 46 wide and 62 deep. Each drawer is 33 high, on a plinth of
 * 5. */
export function filingCabinet(s: Sculpt, drawers: number, paint: number) {
  const height = 5 + drawers * 33,
    back = 59.8;
  block(s, [-22.3, 22.3], [0, 5.2], [0.5, 57.5], tint(paint, 0.3), 0.6);
  block(s, [-23, 23], [5, height], [0, back], paint, SATIN, 0.5);
  const gaps: Spot = [43.6, height - 7.4];
  patch(s, [0, height / 2 + 2.5, back + 0.06], gaps, tint(paint, 0.16));
  for (let i = 0; i < drawers; i++) {
    const low = 5 + i * 33;
    const face: Loop = [-21.6, 21.6, low + 0.7, low + 32.5, back],
      hollow: Loop = [-8, 8, low + 17, low + 22.5, 62];
    relief(
      s,
      [
        face,
        inset(face, 0, 61.6),
        inset(face, 0.4, 62),
        hollow,
        inset(hollow, 0.3, 61.7),
        inset(hollow, 0.3, 60.1),
      ],
      paint,
      SATIN,
    );
    // The lip that one pulls at, over the upper half of the hollow.
    box(s, [0, low + 21.4, 61.6], [15.9, 2.4, 1], CHROME, 0.3, BRUSHED);
    label(s, [0, low + 27, 62], [8.4, 4], CHROME);
  }
  const y = height - 5.4;
  round(s, [-17, y, 62], [0, 1, 0.3, 1, 0.4, 0.85, 0.4, 0], CHROME);
  patch(s, [-17, y, 62.46], [0.25, 1], SHADOW);
}

/** A chest with shallow drawers for drawings, 58 wide and deep and 90 high. */
export function planChest(s: Sculpt) {
  const half = 29,
    base = 9,
    lid = 87,
    inner = half - 5,
    back = 54.6,
    rise: Spot = [base, lid];
  top(s, [-half, half], [0, 2 * half], lid + 3, 3, OAK);
  const foot = half - 1.5,
    wall = half - 1.2;
  block(s, [-foot, foot], [0, base], [0, 55], tint(OAK, 0.82), GRAIN_X, 0.5);
  block(s, [-wall, wall], rise, [0, back], OAK, GRAIN_Y, 0.3);
  patch(s, [0, between(rise), back + 0.05], [inner * 2, lid - base], SHADOW);
  for (const x of [-wall, wall - 3.8])
    block(s, [x, x + 3.8], rise, [back, back + 1.8], OAK, GRAIN_Y, 0.3);
  const count = 10,
    tall = (lid - base) / count;
  const rand = seedRandom(9);
  for (let i = 0; i < count; i++) {
    const low = base + i * tall,
      y = low + tall / 2,
      side = inner - 0.3;
    const face: Loop = [-side, side, low + 0.25, low + tall - 0.25, back];
    front(s, face, 2, tint(OAK, 0.95 + rand() * 0.12), GRAIN_X);
    for (const x of [-0.56, 0.56]) knob(s, [x * inner, y, back + 2]);
    label(s, [0, y, back + 2], [7, 3.4]);
  }
}

/** A walnut sideboard. Its doors slide behind each other, under one row of
 * drawers. */
export function sideboard(
  s: Sculpt,
  width: number,
  height: number,
  depth: number,
) {
  const legs = 15,
    board = 2.4,
    half = width / 2,
    inner = half - board,
    floor = legs + board,
    lid = height - board,
    shelf = lid - 15;
  top(s, [-half, half], [0, depth], height, board, WALNUT, depth);
  const plank = (x: Spot, y: Spot, z: Spot, grain: number) =>
    block(s, x, y, z, WALNUT, grain, 0.4);
  plank([-half, half], [legs, floor], [0, depth], GRAIN_X);
  plank([-half, -inner], [floor, lid], [0, depth], GRAIN_Y);
  plank([inner, half], [floor, lid], [0, depth], GRAIN_Y);
  plank([-inner, inner], [shelf - 1.6, shelf], [depth - 6, depth], GRAIN_X);
  plank([-inner, inner], [floor, lid], [0, 1], GRAIN_X);
  block(s, [-inner, inner], [floor, lid], [1, depth - 5], SHADOW, 0.8);
  for (const x of [-half + 13, half - 13])
    for (const z of [7, depth - 7]) {
      const at = (y: number): Point => {
        const down = 1 - y / legs;
        return [
          x + Math.sign(x) * 3.4 * down,
          y,
          z + (z > depth / 2 ? 2.4 : 0) * down,
        ];
      };
      s.tube([at(legs + 0.6), at(3)], [2.1, 1.35], WALNUT, GRAIN_Y, 14);
      s.tube([at(3), at(0.3)], [1.4, 1.15], BRASS, BRUSHED, 14);
    }
  const count = Math.max(2, Math.round((inner * 2) / 48)),
    wide = (inner * 2) / count;
  for (let i = 0; i < count; i++) {
    const left = -inner + i * wide,
      right = left + wide;
    const face: Loop = [left + 0.2, right - 0.2, shelf + 0.2, lid - 0.2, 0];
    s.group([0, 0, depth - 5], zero, () =>
      front(s, face, 3.6, tint(WALNUT, 0.97 + (i % 2) * 0.09), GRAIN_X),
    );
    for (const x of wide > 40 ? [0.28, 0.72] : [0.5])
      knob(s, [left + wide * x, between([shelf, lid]), depth - 1.4]);
  }
  // Three doors of slats, the middle one on the track behind.
  const door = (inner * 2 + 6) / 3;
  for (const i of [0, 1, 2]) {
    const left = -inner + i * (door - 3),
      z = depth - (i === 1 ? 4.6 : 2.8);
    // The others cover 3 of the middle one's edges.
    const edge = i === 1 ? 7 : 4;
    slats(s, [left, left + door, floor + 0.2, shelf - 1.8, z], edge);
    // Where a finger goes.
    const x = left + (i ? edge - 2 : door - 2);
    const dish = [0, 1.6, 0.3, 1.45, 0.3, 1.25, 0.06, 1, 0.06, 0];
    round(s, [x, between([floor, shelf]), z + 0.9], dish, BRASS);
  }
}

/** A door of upright slats between two plain edges. */
function slats(s: Sculpt, [left, right, low, high, z]: Loop, edge: number) {
  const from = left + edge,
    to = right - edge,
    count = Math.round((to - from) / 2.7),
    wide = (to - from) / count;
  const across = [left, 0, left, 0.9, from - 0.3, 0.9];
  for (let i = 0; i < count; i++) {
    const x = from + i * wide;
    across.push(x, 0.1, x + 0.35, 0.9, x + wide - 0.35, 0.9);
  }
  across.push(to, 0.1, to + 0.3, 0.9, right, 0.9, right, 0);
  const points = pairs(across);
  for (const [i, [x1, b]] of points.entries()) {
    const [x0, a] = points[Math.max(0, i - 1)]!;
    if (!i) continue;
    s.quad(
      [x0, low, z + a],
      [x1, low, z + b],
      [x1, high, z + b],
      [x0, high, z + a],
      [a - b, 0, x1 - x0],
      WALNUT,
      GRAIN_Y,
    );
  }
}

/** A thing for a shelf: how wide and how high it is, and how to draw it with its
 * middle at 0, 0. */
type Thing = [number, number, (hands: Hands) => void];

const THINGS: Thing[] = [
  [19, 25, ({ s }) => globe(s)],
  [24, 22, ({ s }) => photo(s, 21, 20)],
  [26, 20, ({ s }) => model(s)],
  [24, 16, ({ s }) => trailing(s, 5.6, 9, CLAY)],
  [18, 31, (hands) => grasses(hands)],
  [18, 26, ({ s }) => photo(s, 15, 21)],
  [18, 13, ({ s }) => rolls(s)],
  [20, 13, ({ s }) => bowl(s)],
  [
    33,
    6,
    ({ s }) => s.group(zero, [0, Math.PI / 2, 0], () => paperStack(s, 5)),
  ],
];

function globe(s: Sculpt) {
  const r = 7;
  const foot = [0, 0, 0, 5.6, 0, 5.6, 0.8, 5.8, 1.6, 4.6, 2, 1.2, 4.6, 0.7];
  s.lathe(zero, pairs([...foot, 6, 0.9, 6.6, 0]), WALNUT, 0.4, 20);
  s.group([0, 14.4, 0], [0, 0.5, 0.41], () => {
    s.ball(zero, r, 0x9fbcc0, 0.25, 22);
    for (const [turn, high, wide, tall, paint] of [
      [0.2, 0.75, 0.62, 0.4, 0xc9b98a],
      [0.5, -0.1, 0.4, 0.55, 0xa9ad78],
      [1.55, 0.5, 0.55, 0.42, 0xd2b27c],
      [2.1, -0.5, 0.36, 0.25, 0xc08a5a],
      [3.7, 0.65, 0.6, 0.38, 0xa9ad78],
      [4.2, -0.35, 0.36, 0.52, 0xc9b98a],
      [5.4, 0.1, 0.3, 0.22, 0xd2b27c],
    ] as const)
      land(s, r + 0.16, [turn, high], [wide, tall], paint);
    // Half a ring from pole to pole.
    const ring = Array.from({ length: 13 }, (_, i): Point => {
      const a = (i / 12 - 0.5) * Math.PI;
      return [-Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8), 0];
    });
    s.tube(ring, 0.32, BRASS, BRUSHED, 6);
    for (const y of [-r - 0.4, r + 0.4])
      s.cylinder([0, y, 0], 0.4, 1.4, BRASS, 0, BRUSHED, 8);
  });
}

/** A ragged patch on a ball: where it is, as angles, and how far it reaches. */
function land(
  s: Sculpt,
  r: number,
  [turn, high]: Spot,
  [wide, tall]: Spot,
  paint: Paint,
) {
  const coast = (u: number, v: number): Point => {
    const a = u * TAU,
      ragged = 1 + 0.22 * Math.sin(a * 3 + turn) + 0.12 * Math.sin(a * 5),
      out = (1 - v) * ragged;
    const b = high + Math.sin(a) * tall * out,
      c = turn + (Math.cos(a) * wide * out) / Math.max(0.4, Math.cos(b));
    const flat = Math.cos(b) * r;
    return [Math.cos(c) * flat, Math.sin(b) * r, Math.sin(c) * flat];
  };
  sheet(s, 14, 2, coast, paint, 0.4);
}

/** A framed photo of a tower that somebody designed. It leans on its stand. */
function photo(s: Sculpt, width: number, height: number) {
  const edge: Loop = [-width / 2, width / 2, 0, height, 0],
    steps = pairs([0, 0, 0, 1.3, 0.2, 1.5, 1, 1.5, 1, 0.9]);
  s.group([0, 0, -1], [-0.17, 0, 0], () => {
    relief(
      s,
      steps.map(([by, z]) => inset(edge, by, z)),
      width > height ? 0x1e1e1f : WALNUT,
      0.4,
    );
    patch(s, [0, height / 2, 0.95], [width - 2, height - 2], PAPER, 0.3);
    // In shares of the picture, each layer a little nearer than the last.
    const part = (layer: number, x: Spot, y: Spot, paint: Paint) => {
      const [l, r] = x.map((v) => v * (width - 6)) as Spot,
        [b, t] = y.map((v) => 3 + v * (height - 6)) as Spot;
      relief(s, [[l, r, b, t, 0.95 + layer * 0.06]], paint, 0.3);
    };
    part(1, [-0.5, 0.5], [0, 1], 0xb9bdbd);
    part(2, [-0.5, 0.5], [0, 0.2], 0x6d7070);
    for (const [left, right, high, paint] of [
      [0.12, 0.38, 0.5, 0x8d9190],
      [-0.4, -0.06, 0.84, 0x3e4244],
    ] as const) {
      part(3, [left, right], [0, high], paint);
      for (let y = high / 7; y < high * 0.9; y += high / 7)
        part(4, [left + 0.03, right - 0.03], [y, y + high * 0.05], 0xd9dbd8);
    }
  });
  s.group([0, 0, -7], [0.3, 0, 0], () =>
    box(s, [0, height * 0.35, 0], [5, height * 0.7, 0.4], 0x2a2a2b, 0, 0.7),
  );
}

/** What two architects have on a shelf: some houses at a small scale. */
function model(s: Sculpt) {
  const ground = 1.4,
    white = 0xf1eee6;
  block(s, [-12, 12], [0, ground], [-8.5, 8.5], WALNUT, GRAIN_X, 0.2);
  for (const [x, z, w, d, high, peak, paint, finish] of [
    [5.4, 0.6, 9, 7, 5, 3.4, PINE, GRAIN_X],
    [-1.6, -1.6, 5, 9, 9.4, 0, white, 0.8],
    [-6.4, 0.8, 4.6, 6, 14, 0, PINE, GRAIN_Y],
    [4.6, 5.8, 6, 3, 2.4, 1.6, white, 0.8],
  ] as const) {
    // Round a gable: up the front, over the ridge and down the back.
    const eaves = ground + high,
      ridge = eaves + peak,
      near = z + d / 2,
      far = z - d / 2;
    const slope = [peak, d / 2] as const;
    profile(
      s,
      [x - w / 2, x + w / 2],
      [
        [near, ground, 1, 0],
        [near, eaves, 1, 0],
        [near, eaves, ...slope],
        [z, ridge, ...slope],
        [z, ridge, -peak, d / 2],
        [far, eaves, -peak, d / 2],
        [far, eaves, -1, 0],
        [far, ground, -1, 0],
      ],
      [z, ground],
      paint,
      finish,
    );
  }
  for (const [x, z, r] of [
    [-3.4, 6, 1.5],
    [-8.6, 6.4, 1.2],
    [10, -5.4, 1.6],
    [9.8, 5.8, 1.2],
  ] as const) {
    s.cylinder([x, 2.4, z], 0.2, 2, OAK, 0, 0.7, 7);
    s.ball([x, 3.2 + r, z], r, SAGE, 0.85, 9);
  }
}

/** Dried grasses in a bottle of green glass. */
function grasses({ s, glass }: Hands) {
  const bottle = [0, 0, 0, 5, 0.8, 6, 6, 6.2, 9, 4.6, 11, 2.2, 15, 1.7];
  const lip = [15.4, 2.1, 15.8, 1.8];
  glass.lathe(zero, pairs([...bottle, ...lip]), 0x9fb8a4, 0.05, 20);
  const rand = seedRandom(21);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      out = 1.5 + rand() * 6,
      high = 23 + rand() * 5.5;
    const at = (r: number, y: number): Point => [
      Math.cos(a) * r,
      y,
      Math.sin(a) * r,
    ];
    const middle = at(out * 0.6, 14.5 + (high - 14.5) * 0.6),
      tip = at(out, high);
    const stem = bend([at(-3, 0.8), at(0.6, 14.5), middle, tip], 2);
    s.tube(stem, 0.13, 0xb79a62, 0.8, 5);
    s.egg(tip, [0.65, 2.2, 0.65], 0xc9ae78, 0.9, 8);
  }
}

/** Drawings that are rolled up, with their ends towards +Z. */
function rolls(s: Sculpt) {
  for (const [x, y, r, long, paint] of [
    [-5.6, 2.6, 2.6, 28, PAPER],
    [0.1, 3, 3, 26, 0x5d7f9e],
    [5.6, 2.4, 2.4, 27, 0xe2ddcd],
    [-3.4, 7.1, 2.4, 26, CREAM],
    [3.8, 6.6, 2.2, 28, PAPER],
  ] as const) {
    const end = [long, r, long, r, long, r - 0.5, long, r - 0.5];
    const hollow = [long - 9, r - 0.6, long - 9, 0];
    round(s, [x, y, -long / 2], [0, r, ...end, ...hollow], paint, 0.8, 20);
  }
}

function bowl(s: Sculpt) {
  // Repeated numbers make a sharp edge.
  const foot = [0, 0, 0, 3.6, 0, 3.6, 0.9, 3.7],
    outside = [1.2, 4.4, 2.4, 6, 4.2, 7.6, 6.4, 8.8];
  const rim = [8.5, 9.4, 8.8, 9.2, 8.5, 8.9];
  const inside = [6.4, 8.3, 4.3, 7, 2.6, 5, 1.7, 2.6, 1.5, 0];
  const rings = pairs([...foot, ...outside, ...rim, ...inside]);
  s.lathe(zero, rings, SAGE, 0.2, 28);
}

/** What lies on a shelf from -X to +X. Books take up the rest. */
type Part = "books" | "pile" | "files" | "magazines" | "thing";
const LAYOUTS: Part[][] = [
  ["books"],
  ["books", "thing"],
  ["books", "pile"],
  ["books"],
  ["thing", "books"],
  ["books", "thing", "books"],
  ["pile", "books"],
];

/** Fills one shelf between two sides, up to `clear` above it. */
function stock(
  hands: Hands,
  [left, right]: Spot,
  y: number,
  [clear, depth]: Spot,
  rand: Random,
  next: () => Thing,
) {
  const { s, glass } = hands;
  const middle = depth / 2 + 0.6,
    count = 3 + Math.floor(rand() * 3);
  /** How wide it is, how far forward it is, and how to draw it round X 0. */
  const place = (part: Part): [number, number, () => void] => {
    if (part === "pile") return [32, middle, () => pile(s, count, rand)];
    if (part === "files")
      return [count * FILE + 1, depth - 30.7, () => files(s, count, rand)];
    if (part === "magazines")
      return [
        count * HOLDER,
        depth - 27.5,
        () => magazineFiles(s, count, rand),
      ];
    if (part === "books") return [0, 0, () => undefined];
    let thing = next();
    while (thing[1] > clear) thing = next();
    const [wide, , draw] = thing;
    return [wide, middle, () => draw(hands)];
  };
  // Files need a high shelf, so that's where they are likely.
  let layout = LAYOUTS[Math.floor(rand() * LAYOUTS.length)]!;
  if (clear > 34 && rand() < 0.35) layout = ["files", "books"];
  else if (clear > 31 && rand() < 0.25) layout = ["books", "magazines"];
  const parts = layout.map(place);
  const taken = parts.reduce((sum, [wide]) => sum + wide, 0),
    rows = parts.filter(([wide]) => !wide).length,
    share = (right - left - taken) / rows;
  let x = left + 0.2;
  for (const [i, [wide, z, draw]] of parts.entries()) {
    const spot: Point = [x + wide / 2, y, z];
    s.group(spot, zero, () => glass.group(spot, zero, draw));
    if (!wide) {
      const at: Point = [x, y, depth - 1.2 - rand() * 3];
      const size: Spot = [Math.min(clear - 2.5, 24 + rand() * 9), depth - 5];
      // Rows stand against a side of the case, and lean at their other end.
      const lean = parts.length === 1 ? (rand() < 0.5 ? 0 : 1) : i ? -1 : 1;
      row(s, at, share - 0.4, size, rand, lean);
    }
    x += wide || share;
  }
}

/** A wall of shelves full of books, with its back at Z 0. The bays are given from
 * -X to +X, and they are at least 31 deep. The flat board on top sticks out 1.5
 * at the front and at the ends. */
export function bookcase(
  hands: Hands,
  bays: number[],
  height: number,
  depth: number,
  seed: number,
) {
  const { s } = hands;
  const rand = seedRandom(seed * 7919);
  const half = bays.reduce((sum, bay) => sum + bay, 0) / 2,
    lid = height - BOARD,
    foot = half - 0.2,
    eaves = half + 1.5,
    pieces = Math.round(half / 8);
  const dark = tint(PETROL, 0.7);
  block(s, [-foot, foot], [0, PLINTH], [0, depth - 1.6], dark, SATIN);
  // In pieces, so that it catches the shadows of what is above it.
  const across = Array.from(
    { length: pieces + 1 },
    (_, i) => eaves * ((2 * i) / pieces - 1),
  );
  shelfBoard(s, across, lid, depth + 1.5);
  // The things on the shelves come in an order of their own.
  let turn = Math.floor(rand() * THINGS.length);
  const next = () => THINGS[turn++ % THINGS.length]!;
  // Where the upright boards are. Those at the ends stay within the width.
  let x = -half;
  const boards = [x + BOARD / 2];
  for (const bay of bays) boards.push((x += bay));
  boards[bays.length]! -= BOARD / 2;
  for (const at of boards) {
    const side: Spot = [at - BOARD / 2, at + BOARD / 2];
    block(s, side, [PLINTH, lid], [0, depth], PETROL, SATIN, 0.3);
  }
  bays.forEach((_, i) => {
    const inside: Spot = [boards[i]! + BOARD / 2, boards[i + 1]! - BOARD / 2];
    let low = PLINTH;
    if ((i + seed) % 3) {
      cupboard(s, inside, low, depth);
      low += 45;
    }
    // The lower shelves are higher, for files and large books.
    const tall = lid - low,
      count = Math.round(tall / 33);
    const shares = Array.from(
      { length: count },
      (_, k) => 1.16 - (0.3 * k) / count + (rand() - 0.5) * 0.2,
    );
    const all = shares.reduce((sum, share) => sum + share, 0);
    for (const share of shares) {
      const clear = (tall * share) / all - BOARD;
      shelf(s, inside, low, clear, depth);
      low += BOARD;
      stock(hands, inside, low, [clear, depth], rand, next);
      low += clear;
    }
  });
}

/** A shelf whose underside is at `y`, with the back and the sides above it. Those
 * are pieces of their own, so that they are dark at the back. */
function shelf(
  s: Sculpt,
  [left, right]: Spot,
  y: number,
  clear: number,
  depth: number,
) {
  const near = depth - 0.6,
    low = y + BOARD,
    high = low + clear;
  const across = [0, 1, 2, 3].map((i) => left + ((right - left) * i) / 3);
  shelfBoard(s, across, y, near);
  face(s, [left, low, 0.8], [right, high, 0.8], 1, PETROL, SATIN);
  for (const [x, side] of pairs([left + 0.06, 1, right - 0.06, -1]))
    face(s, [x, low, 0.8], [x, high, near], side, PETROL, SATIN);
}

/** A painted board from the wall to `near`, with a soft front edge. It has joints
 * at the places `across`. */
function shelfBoard(s: Sculpt, across: number[], low: number, near: number) {
  const high = low + BOARD,
    r = 0.3;
  profile(
    s,
    across,
    [
      [0, high, 0, 1],
      [near / 2, high, 0, 1],
      [near - r, high, 0, 1],
      [near, high - r, 1, 0],
      [near, low + r, 1, 0],
      [near - r, low, 0, -1],
      [0, low, 0, -1],
    ],
    [0, low],
    PETROL,
    SATIN,
  );
}

/** Two panelled doors, 45 high. */
function cupboard(s: Sculpt, [left, right]: Spot, low: number, depth: number) {
  const middle = (left + right) / 2,
    back = depth - 2.6;
  const steps = pairs([0, 0, 0, 1.8, 0.2, 2, 5.6, 2, 6, 1.2, 7, 1]);
  relief(s, [[left, right, low, low + 45, back]], SHADOW, 0.8);
  for (const [l, r, grip] of [
    [left + 0.2, middle - 0.15, middle - 3],
    [middle + 0.15, right - 0.2, middle + 3],
  ] as const) {
    const edge: Loop = [l, r, low + 0.3, low + 44.8, 0];
    relief(
      s,
      steps.map(([by, out]) => inset(edge, by, back + out)),
      PETROL,
      SATIN,
    );
    knob(s, [grip, low + 36, back + 2]);
  }
}

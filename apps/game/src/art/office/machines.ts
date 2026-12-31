import {
  seedRandom,
  TAU,
  tint,
  type Paint,
  type Point,
  type Sculpt,
} from "../sculpt";
import type { Hands } from "../kit/plan";
import { socket } from "../kit/household";
import {
  bend,
  box,
  cast,
  every,
  fours,
  pairs,
  pool,
  sheet,
  smooth,
  triples,
  zero,
  type Ring,
} from "../kit/shapes";
import { CLOTH, GLOW, METAL, WOOD } from "../kit/surface";

// Everything in the office that has a plug, in centimetres. Each thing stands on
// 0, 0 and shows its front to +Z. Whoever looks at a front has +X on their left.

const SHELL = 0.42;
const OFF_WHITE = 0xe6e3da;
const WARM_GREY = 0xb3aea3;
const DARK = 0x46474a;
const GAP = 0x25262a;
const BLACK = 0x1b1b1c;
const GLASSY = 0.06;
const PAPER = 0xf8f6ef;
const PRINT = 0x6d6e73;
const ALUMINIUM = 0xc3c6c9;
const SATIN = METAL + 0.34;
const CHROME = 0xcfd2d4;
const POLISHED = METAL + 0.12;
const BRASS = 0xb8925a;
const BRUSHED = METAL + 0.26;
const WALNUT = 0x7d5637;
const GRAIN_X = WOOD + 0.1;
const GRAIN_Y = WOOD + 0.2;
const PETROL = 0x24434d;
const CLAY = 0xb9653f;
const SAGE = 0x8d9c84;
const GREEN = 0x3fae4a;
/** A screen that's on. Any brighter, and it would look like a lamp. */
const SCREEN = GLOW + 0.035;
const LED = GLOW + 0.12;

type Spot = [number, number];
/** From and to along X, then low and high. */
type Area = [number, number, number, number];

// Turns for what is drawn facing +Z, and for what lies along X.
const TO_LEFT: Point = [0, Math.PI / 2, 0];
const TO_RIGHT: Point = [0, -Math.PI / 2, 0];
const TO_BACK: Point = [0, Math.PI, 0];
const TO_TOP: Point = [-Math.PI / 2, 0, 0];
const ACROSS: Point = [0, 0, Math.PI / 2];

const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const minus = (a: Point, b: Point) => a.map((v, k) => v - b[k]!) as Point;
const unit = (a: Point) => a.map((v) => v / Math.hypot(...a)) as Point;

const inset = ([a, b, c, d]: Area, by: number): Area => [
  a + by,
  b - by,
  c + by,
  d - by,
];
const corners = ([a, b, c, d]: Area, z: number) =>
  triples([a, c, z, b, c, z, b, d, z, a, d, z]) as [Point, Point, Point, Point];
function face(s: Sculpt, area: Area, z: number, paint: Paint, finish = SHELL) {
  s.quad(...corners(area, z), [0, 0, 1], paint, finish);
}
/** Four flat sides between each area and the next. The numbers say how far
 * forward they are. */
function sides(
  s: Sculpt,
  paint: Paint,
  finish: number,
  ...steps: [Area, number][]
) {
  for (let i = 1; i < steps.length; i++) {
    const near = corners(...steps[i - 1]!),
      far = corners(...steps[i]!);
    near.forEach((a, k) => {
      const next = (k + 1) % 4;
      const [b, c, d] = [near[next]!, far[next]!, far[k]!];
      s.quad(a, b, c, d, cross(minus(b, a), minus(d, a)), paint, finish);
    });
  }
}
/** A panel that faces +Z, its front at `z`. */
function plate(
  s: Sculpt,
  area: Area,
  z: number,
  thick: number,
  paint: Paint,
  finish = SHELL,
  edge = 0.3,
) {
  const front = inset(area, edge);
  sides(s, paint, finish, [area, z - thick], [area, z - edge], [front, z]);
  face(s, front, z, paint, finish);
}
/** A panel with a hole in it, `deep` enough for a hand or a sheet of paper. */
function pocket(
  s: Sculpt,
  area: Area,
  hole: Area,
  [z, thick, deep]: Point,
  paint: Paint = OFF_WHITE,
  inside: Paint = GAP,
) {
  const front = inset(area, 0.3);
  sides(
    s,
    paint,
    SHELL,
    [area, z - thick],
    [area, z - 0.3],
    [front, z],
    [hole, z],
  );
  sides(s, inside, 0.6, [hole, z], [hole, z - deep]);
  face(s, hole, z - deep, inside, 0.6);
}
/** Slots to let warm air out, one above the other and about `pitch` apart. */
function slots(
  s: Sculpt,
  [a, b, c, d]: Area,
  pitch: number,
  z: number,
  paint: Paint = GAP,
) {
  const step = (d - c) / Math.round((d - c) / pitch);
  for (let y = c; y < d - 0.01; y += step)
    face(s, [a, b, y + step * 0.2, y + step * 0.75], z + 0.08, paint, 0.7);
}
function lathe(
  s: Sculpt,
  at: Point,
  paint: Paint,
  finish: number,
  around: number,
  profile: number[],
) {
  s.lathe(at, pairs(profile), paint, finish, around);
}
/** What a lathe makes, with its axis along Z. */
function round(
  s: Sculpt,
  at: Point,
  paint: Paint,
  finish: number,
  around: number,
  profile: number[],
) {
  s.group(at, [Math.PI / 2, 0, 0], () =>
    lathe(s, zero, paint, finish, around, profile),
  );
}
/** A short round bar along X. */
function pin(
  s: Sculpt,
  at: Point,
  radius: number,
  long: number,
  paint: Paint,
  finish: number,
  around = 16,
) {
  const bevel = long > 0.5 ? long * 0.1 : 0;
  s.group(at, ACROSS, () =>
    s.cylinder(zero, radius, long, paint, bevel, finish, around),
  );
}
/** Fills in a flat shape without dents, whose corners were just added. */
function fill(s: Sculpt, count: number) {
  const first = s.size - count;
  for (let i = 1; i < count - 1; i += 2)
    s.join(first, first + i, first + i + 1, first + Math.min(i + 2, count - 1));
}
/** Four feet, at `x` and `z` from the middle. */
function feet(s: Sculpt, x: number, z: number, radius: number, high: number) {
  for (const a of [-x, x])
    for (const b of [-z, z])
      s.cylinder([a, high / 2, b], radius, high, BLACK, 0, 0.6, 10);
}
/** Runs along X with the same outline all the way. The outline is in Z and Y,
 * goes round from the front to the top, and has no dents. */
function extrude(
  s: Sculpt,
  [from, to]: Spot,
  paint: Paint,
  finish: number,
  list: number[],
) {
  const outline = pairs(list);
  outline.forEach(([z, y], i) => {
    const [k, h] = outline[(i + 1) % outline.length]!;
    const [a, b, c, d] = triples([from, y, z, to, y, z, to, h, k, from, h, k]);
    s.quad(a!, b!, c!, d!, [0, z - k, h - y], paint, finish);
  });
  for (const x of [from, to]) {
    for (const [z, y] of outline)
      s.vertex([x, y, z], [x === from ? -1 : 1, 0, 0], paint, finish);
    fill(s, outline.length);
  }
}
/** It lies on the floor where its path would dip below that. */
function cable(s: Sculpt, paint: Paint, r: number, path: number[]) {
  const way = bend(triples(path));
  for (const p of way) p[1] = Math.max(r, p[1]);
  s.tube(way, r, paint, 0.5, 6);
}
/** A wire wound round a path, as in a spring or the cord of a telephone. */
function coil(
  s: Sculpt,
  path: Point[],
  r: number,
  turns: number,
  wire: number,
  paint: Paint,
  finish: number,
) {
  const steps = turns * 7,
    last = path.length - 1;
  let side: Point = [1, 0.01, 0];
  const wound = Array.from({ length: steps + 1 }, (_, i) => {
    const at = (i / steps) * last,
      k = Math.min(last - 1, Math.floor(at)),
      a = (i / 7) * TAU;
    const from = path[k]!,
      way = minus(path[k + 1]!, from);
    const up = unit(cross(way, side));
    side = unit(cross(up, way));
    return from.map(
      (v, n) =>
        v +
        way[n]! * (at - k) +
        (side[n]! * Math.cos(a) + up[n]! * Math.sin(a)) * r,
    ) as Point;
  });
  s.tube(wound, wire, paint, finish, 5);
}

/** Draws flat pictures that face +Z, with their middle at 0, 0. X runs to the
 * right for who looks at them, and a higher layer covers a lower one. Layers
 * that are any closer to each other flicker from far away. */
function pen(s: Sculpt, finish: number) {
  const area = (layer: number, paint: Paint, path: number[] | Spot[]) => {
    const outline = pairs(path.flat());
    for (const [x, y] of outline)
      s.vertex([-x, y, (layer + 1) * 0.05], [0, 0, 1], paint, finish);
    fill(s, outline.length);
  };
  const line = (
    layer: number,
    paint: Paint,
    wide: number,
    path: number[] | Spot[],
  ) => {
    const way = pairs(path.flat());
    for (let i = 1; i < way.length; i++) {
      const [a, b] = way[i - 1]!,
        [c, d] = way[i]!;
      const k = wide / 2 / Math.hypot(c - a, d - b),
        x = (c - a) * k,
        y = (d - b) * k;
      // A little longer than it has to be, so corners are closed.
      area(layer, paint, [
        [a - x + y, b - y - x],
        [c + x + y, d + y - x],
        [c + x - y, d + y + x],
        [a - x - y, b - y + x],
      ]);
    }
  };
  const rect = (
    layer: number,
    x: number,
    y: number,
    w: number,
    h: number,
    paint: Paint,
  ) => area(layer, paint, frame(x, y, w, h));
  return { area, line, rect };
}
const frame = (x: number, y: number, w: number, h: number) => {
  const [a, b, c, d] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2];
  return pairs([a, c, b, c, b, d, a, d]);
};
const closed = (path: Spot[]) => [...path, path[0]!];
const arc = (x: number, y: number, r: number, from = 0, to = 1, steps = 16) =>
  Array.from({ length: steps + 1 }, (_, i): Spot => {
    const a = (from + ((to - from) * i) / steps) * TAU;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** A printed A4 sheet that lies flat, its top away from who stands at +Z. */
function page(s: Sculpt, seed: number) {
  s.group(zero, TO_TOP, () => {
    plate(s, [-10.5, 10.5, -14.85, 14.85], 0.05, 0.05, PAPER, 0.85, 0);
    const { rect } = pen(s, 0.85);
    const rand = seedRandom(seed);
    rect(1, -3, 11.6, 9, 1, PETROL);
    for (let i = 0; i < 6; i++) {
      const long = 15 - (i % 3 === 2 ? 4 + rand() * 6 : rand());
      rect(1, long / 2 - 7.5, 9 - i * 1.1, long, 0.4, PRINT);
    }
    for (let i = 0; i < 5; i++) {
      const high = 2 + rand() * 6;
      rect(1, i * 3 - 6, high / 2 - 7, 2, high, i % 2 ? CLAY : PETROL);
    }
    rect(1, 0, -7.1, 15.4, 0.2, PRINT);
    for (let i = 0; i < 4; i++) rect(1, 0, -8.6 - i * 1.1, 15, 0.4, PRINT);
  });
}

/** An office copier that stands free. It's 64 wide and 70 deep. The tray on its
 * +X side reaches out to X 54, at a height of 60. Its top is flat. */
export function copier({ s }: Hands) {
  const height = 105;
  // The floor of the recess where prints come out, and the scanner over it.
  const SHELF = height - 33,
    SCAN = height - 16;
  const panel = (area: Area, z: number, thick = 0.8, paint = OFF_WHITE) =>
    plate(s, area, z, thick, paint);
  // Its base, and its dark insides that show between the panels. They leave room
  // for the handles, and for the recess.
  const dark = ([a, b, c, d]: Area, back: number, front: number) =>
    box(
      s,
      [(a + b) / 2, (c + d) / 2, (back + front) / 2],
      [b - a, d - c, front - back],
      GAP,
      0,
      0.7,
    );
  dark([-31.4, 31.4, 6.6, 10], -31.4, 29.4);
  dark([-28.4, 28.4, 10, SHELF], -28.4, 29.4);
  dark([-31.4, 31.4, SHELF - 2, SHELF], -31.4, 29.4);
  dark([-28.4, 28.4, SHELF, SCAN], -28.4, -14);
  dark([14, 28.4, SHELF, SCAN], -14, 25.4);
  dark([-31.4, 31.4, SCAN + 0.1, height - 1], -34.4, 25.4);
  // The column beside the recess reaches further forward than the scanner.
  box(s, [22.6, height - 24.8, 27.4], [17, 16.4, 4.2], WARM_GREY, 0, SHELL);
  box(s, [0, height - 2, -4.5], [64, 4, 61], OFF_WHITE, 0.7, SHELL);
  for (const x of [-25, 25])
    for (const z of [-24, 23]) {
      box(s, [x, 5.6, z], [5, 2, 5], DARK, 0.3, 0.5);
      for (const side of [-1.3, 1.3])
        pin(s, [x + side, 2.6, z - 1], 2.6, 1.6, BLACK, 0.6);
    }

  // Four drawers for paper, with a window that shows the size.
  const LOW = 10.4,
    DOOR = SHELF - 17.6,
    step = (DOOR - LOW) / 4;
  panel([-31.4, 31.4, 6.6, LOW - 0.4], 30.6, 1.2, DARK);
  [PETROL, SAGE, CLAY, WARM_GREY].forEach((paint, i) => {
    const y = LOW + step * i,
      top = y + step;
    pocket(
      s,
      [-31.8, 31.8, y, top - 0.5],
      [-9, 9, top - 5, top - 1.6],
      [32, 2.6, 2.4],
    );
    face(s, [-8.6, 8.6, top - 2.3, top - 1.6], 31.7, WARM_GREY);
    plate(s, [-28.4, -24, y + 2, y + 6], 32.1, 0.2, PAPER, 0.3, 0.05);
    face(s, [-28, -24.4, y + 4.4, y + 5.4], 32.16, paint);
    face(s, [-28, -25.6, y + 2.8, y + 3.4], 32.16, PRINT);
  });
  // The door to the toner, and the switch beside it.
  pocket(
    s,
    [-31.8, 13.6, DOOR, SHELF - 0.4],
    [-13, -5, SHELF - 4.4, SHELF - 1.8],
    [31.4, 2, 1.6],
  );
  panel([14.1, 31.8, DOOR, SCAN - 0.1], 30.4, 1, WARM_GREY);
  panel([18, 28, DOOR + 3, DOOR + 10], 30.7, 0.4);
  panel([21, 25, DOOR + 5, DOOR + 8], 31, 0.4, DARK);
  face(s, [22.6, 23.4, DOOR + 6, DOOR + 7], 31.06, GREEN, LED);

  // The recess: a sloping tray with prints on it, under the slot they came from.
  plate(s, [-31.6, 14, SHELF, SCAN], -13.4, 0.6, WARM_GREY, SHELL, 0);
  for (let x = -29.6; x < 12; x += 5)
    face(s, [x, x + 0.8, SHELF + 6, SCAN - 1], -13.34, 0x9b968c);
  s.group(zero, TO_RIGHT, () =>
    pocket(
      s,
      [-13.4, 29.6, SHELF, SCAN],
      [-9, 15, SCAN - 6, SCAN - 4],
      [-13.4, 0.6, 1],
      WARM_GREY,
    ),
  );
  s.group([-9, SHELF + 3, 7], [0, 0, -0.1], () => {
    box(s, [0, -0.4, 0], [45, 0.8, 40], DARK, 0.3, 0.5);
    box(s, [-14, -2.4, 0], [10, 4, 34], DARK, 0, 0.5);
    for (const z of [-15, -9, 9, 15])
      box(s, [0, 0.1, z], [44, 0.4, 0.5], DARK, 0, 0.5);
    [0.03, -0.04, 0.02, -0.09].forEach((turn, i) =>
      s.group(
        [6.8 - i * 0.7, 0.36 + i * 0.2, i * 0.5 - 2],
        [0, Math.PI / 2 + turn, 0],
        () => page(s, 11 + i),
      ),
    );
  });
  box(s, [-9.1, SHELF + 0.7, 29.1], [45.4, 1.8, 3], OFF_WHITE, 0.3, SHELL);

  // The control panel leans back from the front edge, and stays below the top.
  s.group([0, height, 0], zero, () => {
    const front = [
      25, -15.8, 33.4, -15.4, 35, -13.8, 35, -13, 27, -5, 26, -4.8, 25, -4.8,
    ];
    extrude(s, [-29, 19], WARM_GREY, SHELL, front);
  });
  s.group([-5, height - 9, 31], [-Math.PI / 4, 0, 0], () => controls(s));
  for (const side of [
    [-31.8, -29.4],
    [19.4, 31.8],
  ] as const)
    panel([...side, SCAN, height - 4.4], 26.2);

  // The right side. Its slots mustn't stick out further than the top.
  const SIDE = 31.9,
    HANDLE: Area = [-9, 9, 32, 36];
  s.group(zero, TO_RIGHT, () => {
    pocket(s, [-31.7, 29.2, LOW, 39.6], HANDLE, [SIDE, 0.8, 3]);
    panel([-31.7, -8.3, 40, SHELF - 0.4], SIDE);
    panel([-7.9, 29.2, 40, SHELF - 0.4], SIDE);
    slots(s, [-28, -12, 44, SHELF - 6], 2, SIDE);
    panel([-31.7, -13.6, SHELF, SCAN - 0.4], SIDE, 0.8, WARM_GREY);
    panel([-34.8, 25.9, SCAN, height - 4.4], SIDE);
    slots(s, [-31, -17, SCAN + 2.4, SCAN + 9], 1.7, SIDE);
  });
  // The left side, with the way that the paper takes behind a door.
  s.group(zero, TO_LEFT, () => {
    pocket(s, [-29.2, 31.7, LOW, 39.6], HANDLE, [SIDE, 0.8, 3]);
    pocket(
      s,
      [-22.2, 14, 40, SCAN - 0.4],
      [-20.6, 12.4, 47, 53],
      [32.4, 1.2, 2.4],
    );
    panel([-7, 0, SCAN - 7, SCAN - 3.6], 33.2, 1, DARK);
    panel([-29.2, -22.6, 40, SCAN - 0.4], SIDE, 0.8, WARM_GREY);
    panel([14.4, 31.7, 40, SCAN - 0.4], SIDE);
    slots(s, [17.4, 28.6, SHELF - 12, SHELF + 12], 2, SIDE);
    panel([-25.9, 34.8, SCAN, height - 4.4], SIDE);
  });
  // The side tray, with a stack of paper that ends in the slot.
  s.group([32.4, 48, 4], [0, 0, 0.42], () => {
    box(s, [10.4, 0, 0], [20.8, 1, 32], WARM_GREY, 0.4, SHELL);
    box(s, [11.6, 1, 0], [23, 0.9, 29.7], PAPER, 0.05, 0.85);
    s.group([12.2, 1.5, 0.3], [0, 0.03, 0], () =>
      box(s, zero, [23, 0.06, 29.7], PAPER, 0, 0.85),
    );
    for (const z of [-15.4, 15.4])
      box(s, [9, 1.3, z], [7, 1.8, 0.8], 0x3f7f9d, 0.2, 0.4);
  });

  // The back: the fan, a label, sockets, and the cable to one in the floor.
  s.group(zero, TO_BACK, () => {
    pocket(
      s,
      [-31.7, 31.7, LOW, 39.6],
      [13, 23, 17, 27],
      [32, 0.8, 1.8],
      OFF_WHITE,
      DARK,
    );
    panel([-31.7, 0, 40, SCAN - 0.4], 32);
    pocket(
      s,
      [0.4, 31.7, 40, SCAN - 0.4],
      [7, 25, 48, 55],
      [32, 0.8, 1],
      OFF_WHITE,
      DARK,
    );
    panel([-31.7, 31.7, SCAN, height - 4.4], 35);
    slots(s, [-27, -4, 58, SCAN - 5], 2, 32);
    slots(s, [-26, 0, 15, 26], 1.8, 32);
    for (const x of [-29.8, 29.8])
      for (const y of [12.4, 37.6, 42, SCAN - 2.4])
        round(s, [x, y, 32], 0x8f8c85, 0.4, 8, [0, 0.6, 0.2, 0.5, 0.2, 0]);
    for (const x of [9.4, 12.2])
      face(s, [x - 0.9, x + 0.9, 50.4, 52.6], 31.1, BLACK, 0.3);
    for (const x of [15.6, 18, 20.4])
      face(s, [x - 0.4, x + 0.4, 50, 53], 31.1, ALUMINIUM, SATIN);
    plate(s, [8, 24, SCAN - 14, SCAN - 5], 32.05, 0.05, PAPER, 0.5, 0);
    face(s, [8.8, 12.2, SCAN - 13, SCAN - 6], 32.1, 0xe6b422);
    slots(s, [13.4, 22.6, SCAN - 13.4, SCAN - 5.6], 1.6, 32.05, PRINT);
    box(s, [18, 22, 32], [3.4, 2.6, 3.2], BLACK, 0.4, 0.5);
  });
  const lead = [
    -18, 22, -33, -18, 21, -34.3, -18, 12, -34.4, -18, 3, -33.8, -16, 0.5, -29,
    -6, 0.5, -24, 6, 0.5, -26, 9, 0.5, -18, 0, 0.5, -12, -8, 0.8, -10,
  ];
  cable(s, BLACK, 0.32, lead);
  s.cylinder([-10, 0.3, -10], 6, 0.6, CHROME, 0.2, BRUSHED, 24);
  s.cylinder([-10, 1.6, -10], 2, 2.4, BLACK, 0.4, 0.5, 14);
}
/** The copier's touch screen, its keys, and the green button that starts it. */
function controls(s: Sculpt) {
  plate(s, [-3, 22.6, -5, 5], 0.4, 0.4, BLACK, GLASSY, 0.15);
  s.group([9.8, 0, 0.4], zero, () => {
    const { rect } = pen(s, SCREEN);
    rect(1, 0, 0, 23.4, 8.4, 0xdfe7ea);
    rect(2, 0, 3.5, 23.4, 1.4, 0x2f6f9f);
    rect(3, -8, 3.5, 5, 0.5, PAPER);
    for (let i = 0; i < 8; i++) {
      const paint = [0x3b8ac4, 0x4fa36a, 0xe0953a, 0x7d8a94][(i * 3) % 4]!;
      const x = (i % 4) * 4.2 - 9.2,
        y = 1 - Math.floor(i / 4) * 3.4;
      rect(2, x, y, 3.6, 2.8, paint);
      rect(3, x, y + 0.3, 1.5, 1.1, PAPER);
      rect(3, x, y - 0.9, 2.4, 0.3, PAPER);
    }
    rect(2, 8.9, -0.7, 4.4, 6.2, PAPER);
    for (let i = 0; i < 4; i++) rect(3, 8.9, 1.5 - i * 1.4, 3.2, 0.5, PRINT);
  });
  for (let i = 0; i < 12; i++) {
    const at: Point = [-6.6 - (i % 3) * 2.3, 3.6 - Math.floor(i / 3) * 2.4, 0];
    s.group(at, zero, () => button(s, 0.9, 0.8, 0.4, OFF_WHITE));
  }
  const start = [0, 2.5, 0.3, 2.5, 0.4, 2.1, 0.4, 1.9, 0.9, 1.8, 1, 1.5, 1, 0];
  round(s, [-18.4, -1.8, 0], GREEN, 0.3, 24, start);
  for (const [x, paint] of [
    [-15.8, 0xd9a028],
    [-20.4, CLAY],
  ] as const)
    round(s, [x, 3.2, 0], paint, 0.3, 14, [0, 1, 0.5, 0.9, 0.6, 0.7, 0.6, 0]);
}
/** A square key with something printed on it. */
function button(s: Sculpt, a: number, b: number, high: number, paint: Paint) {
  plate(s, [-a, a, -b, b], high, high, paint, 0.35, 0.2);
  face(s, [-0.2, 0.2, -0.35, 0.35], high + 0.05, PRINT);
}

/** A printer that makes photos, 45 by 38 and 24 high. Its paper stands up to 43,
 * and the tray in front reaches out to Z 31. */
export function printer({ s }: Hands) {
  feet(s, 18, 14, 1.4, 1);
  box(s, [0, 8, -2.6], [45, 14, 32.8], WARM_GREY, 0.8, SHELL, 2);
  pocket(
    s,
    [-22.5, 22.5, 1, 15],
    [-15.4, 15.4, 3.6, 12],
    [19, 6, 5],
    WARM_GREY,
  );
  // The upper half, a lid that lifts off for new ink.
  const lid = [
    -10, 15.5, 18.4, 15.5, 18.6, 16.4, 12.4, 22.6, 10.6, 23.7, 9, 24, -7, 24,
    -9, 23.4, -10, 22,
  ];
  extrude(s, [-22, 22], OFF_WHITE, 0.36, lid);
  box(s, [0, 15.2, 0], [44, 0.6, 37], GAP, 0, 0.6);
  // Its screen and buttons, on the slope.
  s.group([0, 19.5, 15.5], [-Math.PI / 4, 0, 0], () => {
    plate(s, [-8, 8, -3.4, 3.4], 0.3, 0.3, BLACK, GLASSY, 0.1);
    s.group([0, 0, 0.3], zero, () => {
      const { rect } = pen(s, SCREEN);
      rect(1, -2.4, 0, 9, 5.4, 0xdfe7ea);
      rect(2, -4.6, 0.4, 3.4, 3, 0x3b8ac4);
      rect(2, -0.4, 0.4, 3.4, 3, 0xe0953a);
      rect(2, -2.4, -2, 7.6, 0.5, PRINT);
      for (const y of [-1.7, 0, 1.7]) rect(1, 5, y, 2, 0.8, 0x7fa8bb);
    });
    const knob = [0, 1.5, 0.4, 1.4, 0.5, 1.1, 0.5, 0];
    round(s, [-14, 0, 0], ALUMINIUM, SATIN, 20, knob);
    face(s, [-14.3, -13.7, -0.3, 0.3], 0.56, 0x9fe3ff, LED);
  });
  // The tray, with a photo that just came out.
  s.group([0, 4.6, 19], [-0.09, 0, 0], () => {
    box(s, [0, 0, 4.6], [28, 0.7, 14], DARK, 0.3, 0.4);
    box(s, [0, -0.4, 9.6], [16, 0.6, 5], DARK, 0.3, 0.4);
    s.group([1, 0.5, 5], [0, 0.05, 0], () => photo(s));
  });
  for (const way of [TO_LEFT, TO_RIGHT])
    s.group(zero, way, () => slots(s, [-6, 6, 4, 9], 1, 22.5, 0x807c74));
  s.group(zero, TO_BACK, () => {
    slots(s, [-16, 4, 5, 11], 1, 19, 0x807c74);
    plate(s, [11, 17, 4, 8], 19.2, 0.4, DARK, 0.5, 0.1);
    for (const x of [13, 15]) face(s, [x - 0.3, x + 0.3, 5, 7], 19.26, BLACK);
  });
  // Paper stands in the feed at the back, and leans on its rest.
  box(s, [0, 19, -13.4], [36, 9, 7], OFF_WHITE, 1, 0.36);
  box(s, [0, 23.4, -13], [31, 0.4, 4], GAP, 0, 0.7);
  s.group([0, 22, -12.6], [-0.2, 0, 0], () => {
    box(s, [0, 8, -1.2], [24, 20, 0.6], DARK, 0.3, 0.4);
    for (let i = 0; i < 4; i++)
      box(
        s,
        [0.15 * (i % 2), 10.4 + i * 0.15, i * 0.12 - 0.7],
        [21, 21, 0.08],
        PAPER,
        0,
        0.85,
      );
    for (const x of [-11.4, 11.4])
      box(s, [x, 3, -0.4], [1, 6, 1.4], WARM_GREY, 0.2, 0.4);
  });
}
/** A photo of a lake, 15 by 10 cm, lying flat. */
function photo(s: Sculpt) {
  s.group(zero, TO_TOP, () => {
    plate(s, [-7.5, 7.5, -5, 5], 0.05, 0.05, PAPER, 0.12, 0);
    const { area, rect } = pen(s, 0.12);
    rect(2, 0, 2.4, 14.2, 4.2, 0x9cc4dc);
    area(
      3,
      0x5f7f86,
      [
        -7.1, 0.3, 7.1, 0.3, 7.1, 1.4, 4, 3.2, 1.6, 1.8, -2, 3.7, -5, 1.7, -7.1,
        2.3,
      ],
    );
    area(4, PAPER, [-3, 3.17, -1.1, 3.17, -2, 3.7]);
    rect(3, 0, -1.45, 14.2, 3.5, 0x3f7f98);
    area(4, 0x67803f, [-7.1, -4.5, 7.1, -4.5, 7.1, -2.2, 2, -3.2, -7.1, -2.6]);
    area(5, 0x2f5a34, [-6.3, -3.4, -3.1, -3.4, -4.7, 2.8]);
    area(5, 0xc0563a, [3, -3, 5.4, -3, 5.4, -1.6, 4.2, -0.6, 3, -1.6]);
  });
}

type Picture = "plan" | "model";
/** The part of a monitor that lights up. */
const WIDE = 59.2,
  HIGH = 33.4;

/** 61 wide and 52 high. The middle of its foot is at 0, 0. */
export function monitor({ s }: Hands, picture: Picture) {
  box(s, [0, 0.5, 0], [24, 1, 19], ALUMINIUM, 0.4, SATIN);
  const neck = [-8, 0.8, -4.2, 30, -4.2, 38, -5.2, 38, -9.2, 0.8];
  extrude(s, [-4, 4], ALUMINIUM, SATIN, neck);
  s.group([0, 34, 0], zero, () => {
    plate(s, [-30.5, 30.5, -18, 18], 2, 1.4, BLACK, GLASSY, 0.15);
    s.group([0, 0.4, 2], zero, () => ({ plan, model })[picture](s));
    s.group(zero, TO_BACK, () => {
      const hull: Area = [-30.5, 30.5, -18, 18];
      const hump: Area = [-15, 15, -10, 9];
      sides(
        s,
        OFF_WHITE,
        0.36,
        [hull, -0.6],
        [inset(hull, 0.5), 0.2],
        [hump, 3.4],
      );
      plate(s, hump, 3.9, 0.5, OFF_WHITE, 0.36, 0.5);
      slots(s, [-12, 12, 5, 7.6], 0.9, 3.9);
      // The joint, and what is plugged in under it.
      const joint = [0, 4.6, 0.6, 4.4, 0.7, 4, 1, 4];
      round(s, [0, -1, 3.8], ALUMINIUM, SATIN, 28, joint);
      plate(s, [-10, 10, -8.4, -6.4], 4, 0.2, DARK, 0.5, 0.05);
      for (const x of [-7, 7])
        box(s, [x, -7.4, 4.8], [2.4, 1.2, 2], BLACK, 0.2, 0.5);
    });
  });
  // Both cables go down behind the foot, through a clip.
  const lead = [
    7, 26.6, -5.8, 7, 25.6, -6.8, 3.5, 17, -9, 0.8, 9.4, -9.2, 0.7, 4, -9.8,
    1.4, 0.9, -8.8,
  ];
  cable(s, BLACK, 0.28, lead);
  const other = lead.map((v, i) => (i % 3 ? v : -v));
  cable(s, OFF_WHITE, 0.28, other);
  box(s, [0, 9.4, -9], [2.6, 1.4, 1.4], DARK, 0.3, 0.5);
}

/** The plan of a house on a drawing program's dark blue. */
function plan(s: Sculpt) {
  const { line, rect } = pen(s, SCREEN);
  const BLUE = 0x17386b,
    BAR = 0x0d2144,
    WHITE = 0xf2f6fb,
    THIN = 0xb9cbe4;
  rect(0, 0, 0, WIDE, HIGH, BLUE);
  for (let x = -24; x <= 28; x += 2)
    line(1, 0x274d85, 0.08, [x, -16.6, x, 14.2]);
  for (let y = -16; y <= 14; y += 2) line(1, 0x274d85, 0.08, [-26, y, 29.4, y]);
  rect(2, 0, 15.5, WIDE, 2.4, BAR);
  rect(2, -28, -1.2, 3.2, 31, BAR);
  for (let i = 0; i < 9; i++)
    rect(3, -28, 12 - i * 2.6, 1.3, 1.3, i === 2 ? 0xe0a13c : 0x5f7fb0);
  for (let i = 0; i < 6; i++) rect(3, -26 + i * 4.4, 15.5, 2.8, 0.6, 0x5f7fb0);
  // Outer walls, then the thinner ones between the rooms, with gaps for doors.
  line(
    3,
    WHITE,
    0.55,
    [-6, -11, -16, -11, -16, 10, 18, 10, 18, -11, -2.4, -11],
  );
  for (const wall of [
    [-16, 0, -9, 0],
    [-5.4, 0, -1, 0, -1, 10],
    [-1, 0, 2.4, 0],
    [6, 0, 18, 0],
    [6, 0, 6, -3],
    [6, -6.6, 6, -11],
    [10, 0, 10, 3.4],
    [10, 7, 10, 10],
  ])
    line(3, WHITE, 0.36, wall);
  for (const [x, y, w, h] of fours([
    -12, 10, 5, 0, 4, 10, 6, 0, 14, 10, 3, 0, -16, -6, 0, 5, 18, -5, 0, 6, 2,
    -11, 6, 0, 12, -11, 6, 0, 18, 5, 0, 4,
  ]))
    line(4, BLUE, 0.2, [x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
  // Doors that stand open, and the way they swing.
  for (const [x, y, r, from] of fours([
    -9, 0, 3.6, 0, 2.4, 0, 3.6, 0, 6, -3, 3.6, 0.5, 10, 3.4, 3.6, 0.25, -6, -11,
    3.6, 0,
  ])) {
    const swing = arc(x, y, r, from, from + 0.25, 8);
    line(4, THIN, 0.12, swing);
    line(5, WHITE, 0.16, [[x, y], from === 0.5 ? swing[0]! : swing.at(-1)!]);
  }
  const outline = (x: number, y: number, w: number, h: number) =>
    line(4, THIN, 0.13, closed(frame(x, y, w, h)));
  // A bed, wardrobes, a sofa, a table with chairs, a kitchen and a bath.
  for (const [x, y, w, h] of fours([
    -12, 6.6, 5.6, 6, -13.4, 8.6, 2.2, 1.4, -10.6, 8.6, 2.2, 1.4, -3, 6, 2.6, 7,
    -13.6, -6.4, 3.2, 7.6, -14.6, -6.4, 1.2, 7.6, -9.8, -6.4, 2, 3.6, 16.6,
    -5.6, 2, 10, 16.6, -3, 1.4, 1.8, 16.6, -7.6, 1.4, 2.4, 14.4, 5, 6, 2.8, 13,
    1.4, 1.8, 1.8, 3.6, 7.8, 8.2, 3,
  ]))
    outline(x, y, w, h);
  line(4, THIN, 0.13, arc(-2, -4.4, 2.2));
  for (let i = 0; i < 5; i++)
    line(4, THIN, 0.12, arc(...arc(-2, -4.4, 3)[i * 3 + 1]!, 0.7, 0, 1, 8));
  for (let i = 0; i < 9; i++)
    line(4, THIN, 0.1, [6.8 + i * 0.7, -10.6, 6.8 + i * 0.7, -7.6]);
  // Measures along two sides, and the corner with the title.
  for (const [a, b, c, d] of fours([-16, -13.6, 18, -13.6, -19, -11, -19, 10]))
    line(4, 0xe0a13c, 0.1, [a, b, c, d]);
  for (const x of [-16, -6, 6, 18])
    line(4, 0xe0a13c, 0.14, [x - 0.4, -14, x + 0.4, -13.2]);
  for (const y of [-11, 0, 10])
    line(4, 0xe0a13c, 0.14, [-19.4, y - 0.4, -18.6, y + 0.4]);
  outline(24.6, -13, 8, 5.6);
  for (let i = 0; i < 4; i++) rect(4, 24, -11.4 - i * 1.1, 5.4, 0.35, THIN);
}

/** A small modern house, seen from above one corner. */
function model(s: Sculpt) {
  const { area, line, rect } = pen(s, SCREEN);
  rect(0, 0, 0, WIDE, HIGH, 0xb9c6cd);
  rect(1, 0, 8.85, WIDE, 15.7, 0xccd8dd);
  // X runs to the right and towards us, Z to the left and towards us.
  const at = (x: number, y: number, z: number): Spot => [
    (x - z) * 1.12 - 5,
    y * 1.25 - (x + z) * 0.5 - 1.6,
  ];
  const right = (layer: number, x: number, [a, b, c, d]: Area, paint: Paint) =>
    area(layer, paint, [at(x, c, b), at(x, c, a), at(x, d, a), at(x, d, b)]);
  const left = (layer: number, z: number, [a, b, c, d]: Area, paint: Paint) =>
    area(layer, paint, [at(a, c, z), at(b, c, z), at(b, d, z), at(a, d, z)]);
  const flat = (layer: number, y: number, [a, b, c, d]: Area, paint: Paint) =>
    area(layer, paint, [at(a, y, d), at(b, y, d), at(b, y, c), at(a, y, c)]);
  const block = (
    layer: number,
    across: Spot,
    up: Spot,
    along: Spot,
    paint: Paint,
  ) => {
    left(layer, along[1], [...across, ...up], tint(paint, 0.98));
    right(layer, across[1], [...along, ...up], tint(paint, 0.62));
    flat(layer, up[1], [...across, ...along], tint(paint, 1.08));
  };
  block(2, [-10, 10], [-0.8, 0], [-9, 9], 0x86a368);
  flat(3, 0, [-9, 9.4, 4.6, 8.4], 0xb9b4a8);
  flat(4, 0, [0.4, 8.4, 5.6, 7.8], 0x4aa3bd);
  // Its shadow falls away from the sun.
  flat(4, 0, [5, 9, -5, 3], 0x5d7a48);
  const WHITE = 0xe9e6df,
    PANE = 0x34566a,
    OAK = 0xc08f5a;
  block(5, [-7, 5], [0, 3], [-5, 3], WHITE);
  left(6, 3, [-3.6, 4.4, 0.2, 2.6], PANE);
  for (const x of [-1, 1.7]) left(7, 3, [x, x + 0.16, 0.2, 2.6], WHITE);
  left(6, 3, [-6.2, -4.6, 0, 2.5], 0x6b4a30);
  right(6, 5, [-3.6, 0.6, 0.8, 2.5], 0x243c4a);
  block(7, [-7.4, 5.5], [3, 3.4], [-5.4, 3.6], 0xf2efe8);
  // The floor above it, clad in wood.
  block(8, [-7, 0.6], [3.4, 6.2], [-5, 4.6], OAK);
  left(9, 4.6, [-6, -0.6, 4, 5.8], PANE);
  left(10, 4.6, [-3.4, -3.2, 4, 5.8], OAK);
  for (let i = 0; i < 9; i++)
    right(9, 0.6, [i - 4.4, i - 4.3, 3.4, 6.2], 0x5b4128);
  block(10, [-7.4, 1], [6.2, 6.6], [-5.4, 5], 0xf2efe8);
  // A tree in front of its corner.
  const [x, y] = at(8.4, 0, -3.4);
  const shade = arc(0, 0, 2.2).map(([a, b]): Spot => [x + 1 + a, y + b * 0.4]);
  area(4, 0x5d7a48, shade);
  line(8, 0x6b4a30, 0.5, [x, y, x, y + 5]);
  for (const [i, dx, dy, r, paint] of every<[...Area, number]>(5)([
    0, 0, 6.4, 3, 0x3f6b35, 1, -1.4, 7.4, 2, 0x55853f, 2, 0.9, 8.2, 1.9,
    0x55853f, 3, -0.6, 8.7, 1.4, 0x7aa551,
  ]))
    area(9 + i, paint, arc(x + dx, y + dy, r, 0, 15 / 16, 15));
  // The program round it.
  rect(2, 0, 15.6, WIDE, 2.2, 0x33383d);
  for (let i = 0; i < 12; i++)
    rect(3, i * 2.4 - 27.6, 15.6, 1.3, 1.1, i === 4 ? 0xe0953a : 0x8d959b);
  rect(2, 24.4, -1.1, 10.4, 31.2, 0x3e4449);
  for (let i = 0; i < 7; i++) {
    rect(3, 23.4, 12.4 - i * 1.7, 6.6, 0.3, 0x9aa2a8);
    rect(4, 21 + ((i * 5) % 7), 12.4 - i * 1.7, 0.6, 0.8, 0xe0953a);
  }
  [WHITE, OAK, 0x86a368, PANE, 0xb9b4a8, CLAY].forEach((paint, i) =>
    rect(3, 21.4 + (i % 3) * 3, -3.4 - Math.floor(i / 3) * 3, 2.4, 2.4, paint),
  );
}

/** Rows of keys that lie flat, starting at 0, 0. In each row, a negative number
 * is a gap and the others are the widths of the keys, in steps along X. */
function keys(
  s: Sculpt,
  rows: number[][],
  step: Spot,
  high: number,
  paint: (row: number, at: number, wide: number) => Paint,
) {
  s.group(zero, TO_TOP, () =>
    rows.forEach((row, j) => {
      let at = 0;
      const y = -step[1] * (j ? j + 0.3 : 0);
      for (const wide of row) {
        const next = at + Math.abs(wide);
        if (wide > 0) {
          const foot: Area = [
            0.06 - next * step[0],
            -0.06 - at * step[0],
            y - step[1] + 0.06,
            y - 0.06,
          ];
          const top = inset(foot, high * 0.32);
          const cap = paint(j, at, wide);
          sides(s, cap, 0.5, [foot, 0], [top, high]);
          face(s, top, high, cap, 0.5);
          // What is printed on it, too small to read.
          if (wide < 5)
            face(
              s,
              [top[1] - 0.5, top[1] - 0.24, top[3] - 0.6, top[3] - 0.22],
              high + 0.05,
              tint(cap, cap === GAP ? 4 : 0.55),
              0.5,
            );
        }
        at = next;
      }
    }),
  );
}
const ones = (count: number) => Array.from({ length: count }, () => 1);

/** 32 by 22. */
export function laptop(s: Sculpt) {
  box(s, [0, 0.8, 0], [32, 1.2, 22], ALUMINIUM, 0.45, SATIN, 2);
  feet(s, 13, 8, 0.8, 0.3);
  s.group([0, 1.45, -9], zero, () => {
    s.group(zero, TO_TOP, () =>
      face(s, [-14.4, 14.4, -10.6, 0.2], 0, 0x2b2c30, 0.6),
    );
    s.group([14.3, 0, 0], zero, () =>
      keys(
        s,
        [
          ones(14),
          [...ones(13), 1.5],
          [1.5, ...ones(13)],
          [1.75, ...ones(11), 1.75],
          [2.25, ...ones(10), 2.25],
          [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
        ],
        [1.97, 1.68],
        0.12,
        () => GAP,
      ),
    );
    s.group([0, 0, 15.6], TO_TOP, () => {
      face(s, [-6, 6, -3.7, 3.7], 0, 0x9da0a3, SATIN);
      face(s, [-5.9, 5.9, -3.6, 3.6], 0.05, 0xced1d3, SATIN);
    });
  });
  s.group([0, 1.4, -10.7], [Math.PI / 2 - 1.65, 0, 0], () => {
    pin(s, [0, 0, -0.1], 0.55, 26, DARK, 0.5, 12);
    box(s, [0, 11, -0.3], [32, 21.4, 0.6], ALUMINIUM, 0.28, SATIN, 2);
    face(s, [-15.6, 15.6, 0.8, 21.4], 0.05, BLACK, GLASSY);
    s.group([0, 11.3, 0], zero, () => moodBoard(s));
  });
}
/** Pictures and colours side by side, 30 by 18.8. */
function moodBoard(s: Sculpt) {
  const { area, rect, line } = pen(s, SCREEN);
  rect(1, 0, 0, 30, 18.8, 0xefeae0);
  rect(2, 0, 8.8, 30, 1.2, 0x44484c);
  [0xe0685a, 0xe6b422, 0x5fae5a].forEach((paint, i) =>
    rect(3, -14.2 + i * 0.8, 8.8, 0.45, 0.45, paint),
  );
  // A room with a chair, an arch, a leaf and hills.
  rect(2, -8.8, 2.6, 10, 9.4, 0x24434d);
  rect(3, -8.8, -1.2, 10, 1.8, 0xb98a58);
  area(4, 0xd9a02c, [-11, -1, -6.6, -1, -6.4, 0.6, -10.8, 0.6]);
  area(4, 0xd9a02c, [-11.6, 0.4, -10.4, 0.4, -10.8, 3.4, -12, 3.4]);
  line(4, BRASS, 0.1, [-7, 6, -7, 3.6]);
  area(4, BRASS, [-8.2, 2.8, -5.8, 2.8, -6.5, 3.8, -7.5, 3.8]);
  rect(2, 0.4, 3.8, 7, 7, 0xdca183);
  area(3, 0x8a4a35, [[2.4, 0.3], ...arc(0.4, 3.8, 2, 0, 0.5, 10), [-1.6, 0.3]]);
  rect(2, 9.6, 3.8, 9.8, 7, 0xbfd3d6);
  area(
    3,
    0x7c9a86,
    [4.7, 0.3, 14.5, 0.3, 14.5, 2.4, 11, 4.4, 8, 2.6, 4.7, 3.6],
  );
  area(4, 0x4f7358, [4.7, 0.3, 14.5, 0.3, 14.5, 1.2, 9, 1.4, 4.7, 2.2]);
  rect(2, 0.4, -4.6, 7, 8.6, 0xe5ddcb);
  line(3, 0x55704a, 0.14, [0.4, -8.4, 0.5, -1]);
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1,
      y = i * 0.9 - 7;
    const leaf = pairs([0, 0, 1.3, 0.3, 2.4, 1.7, 0.9, 1.2]);
    area(
      4,
      0x55704a,
      leaf.map(([a, b]): Spot => [0.4 + side * a, y + b]),
    );
  }
  [PETROL, CLAY, SAGE, 0xd9a02c, WALNUT, 0xd8cdb8].forEach((paint, i) =>
    rect(2, 6.2 + (i % 3) * 3.4, -2 - Math.floor(i / 3) * 3.6, 3, 3.2, paint),
  );
  for (let i = 0; i < 5; i++)
    rect(2, -10 + (i % 2), -4.4 - i * 0.9, 7.4 - (i % 2) * 2, 0.35, 0x8a857b);
}

/** 44 by 13, with every key. */
export function keyboard(s: Sculpt) {
  s.group([0, 0.6, 0], [0.05, 0, 0], () => {
    box(s, [0, 0.35, 0], [44, 1.2, 13], OFF_WHITE, 0.4, SHELL, 2);
    s.group([0, 1, 0], TO_TOP, () =>
      face(s, [-21.5, 21.5, -6.1, 6.1], 0, WARM_GREY, 0.6),
    );
    const three = [1.25, 1.25, 1.25],
      four = [-0.5, ...ones(4)],
      right = [-0.25, 1, 1, 1, -0.25, ...ones(4)];
    s.group([21.4, 1, -6], zero, () =>
      keys(
        s,
        [
          [1, -0.5, ...four, ...four, ...four, -0.25, 1, 1, 1],
          [...ones(13), 2, ...right],
          [1.5, ...ones(12), 1.5, ...right],
          [1.75, ...ones(11), 2.25, -3.5, 1, 1, 1, 1],
          [2.25, ...ones(10), 2.75, -1.25, 1, -1.25, ...ones(4)],
          [...three, 6.25, 1.25, ...three, -0.25, 1, 1, 1, -0.25, 2, 1, 1],
        ],
        [1.9, 1.9],
        0.75,
        // The letters and the numbers are lighter than the rest.
        (row, at, wide) => {
          if (row + at === 0) return PETROL;
          if (row === 3 && wide === 2.25) return CLAY;
          const odd = wide === 1 ? !row || (at > 14 && at < 18) : wide < 5;
          return odd ? 0xbdb8ab : 0xf1eee6;
        },
      ),
    );
  });
  for (const x of [-18, 18]) box(s, [x, 0.5, -5], [3, 1, 1], DARK, 0, 0.6);
}

/** A mouse on a felt pad of 24 by 20. */
export function mouse(s: Sculpt) {
  box(s, [0, 0.2, 0], [24, 0.4, 20], 0x4e6468, 0.15, CLOTH);
  s.group([-1, 0.4, 0.6], [0, 0.16, 0], () => {
    const side: Ring[] = [
      [0, 2.8, 5.2],
      [0.3, 3, 5.5],
      [1.3, 3.1, 5.6],
    ];
    const top: Ring[] = [
      [1.3, 3.1, 5.6],
      [2, 2.95, 5.2, 0.2],
      [2.8, 2.3, 4, 0.8],
      [3.3, 1.3, 2.3, 1.4],
      [3.45, 0.5, 0.9, 1.6],
      [3.47, 0.02, 0.02, 1.6],
    ];
    cast(s, side, 0x8f8b82, 0.5, 2.6, 28);
    cast(s, top, OFF_WHITE, 0.32, 2.6, 28);
    // The gap between its buttons, and the wheel in it.
    const seam = (v: number): Point => {
      const [y, deep, ahead] = ([0, 2, 3] as const).map((k) =>
        smooth(top, v, k),
      );
      return [0, y! - 0.03, ahead! - deep!];
    };
    s.tube(
      ones(12).map((_, i) => seam(i / 16)),
      0.1,
      GAP,
      0.6,
      5,
    );
    pin(s, [0, 2.15, -3], 0.9, 0.7, DARK, 0.6, 18);
  });
}

/** One of a pair, 12 wide and 20 high. */
export function speaker(s: Sculpt) {
  box(s, [0, 10.2, 0], [12, 19.6, 15], WALNUT, 0.35, GRAIN_Y);
  feet(s, 4.4, 5.6, 0.8, 0.6);
  plate(s, [-5.6, 5.6, 0.8, 19.6], 7.8, 0.4, 0x2a2b2d, 0.5, 0.15);
  // The large cone in its rubber ring, and a small dome over it.
  const cone = (paint: Paint, finish: number, ...profile: number[]) =>
    round(s, [0, 6.8, 7.8], paint, finish, 36, profile);
  cone(CHROME, BRUSHED, 0, 4.9, 0.3, 4.8, 0.3, 4.5, 0.1, 4.4);
  cone(BLACK, 0.7, 0.05, 4.5, 0.8, 4.2, 0.9, 3.9, 0.75, 3.6);
  cone(0xc9a24a, 0.7, 0.75, 3.6, 0.35, 2.2, 0.1, 1.3);
  cone(BLACK, 0.35, 0.05, 1.45, 0.35, 1.3, 0.6, 0.8, 0.7, 0);
  const dome = (paint: Paint, ...profile: number[]) =>
    round(s, [0, 15.2, 7.8], paint, 0.45, 28, profile);
  dome(0x3a3b3e, 0, 2.7, 0.25, 2.6, 0.25, 1.6, 0.05, 1.3);
  dome(0x55565a, 0, 1.25, 0.5, 1, 0.75, 0.5, 0.8, 0);
  face(s, [-0.2, 0.2, 18.6, 18.9], 7.86, 0x9fe3ff, LED);
  s.group([0, 0, -7.4], TO_BACK, () => {
    const port = [0, 2.4, 0.4, 2.2, 0.3, 1.8, 0, 1.7, 0, 0];
    round(s, [0, 14.4, 0.2], BLACK, 0.5, 20, port);
    plate(s, [-3, 3, 2.6, 8], 0.3, 0.3, DARK, 0.5, 0.1);
    round(s, [-1.4, 5.6, 0.3], CLAY, 0.4, 12, [0, 0.8, 1, 0.8, 1.1, 0]);
    round(s, [1.4, 5.6, 0.3], BLACK, 0.4, 12, [0, 0.8, 1, 0.8, 1.1, 0]);
  });
}

/** An old desk telephone with its handset on. */
export function phone(s: Sculpt) {
  const paint = CLAY,
    GLAZE = 0.22;
  const body: Ring[] = [
    [0.3, 9.4, 11.2],
    [1, 9.8, 11.6],
    [2.4, 9.8, 11.3, -0.2],
    [5, 9.2, 8.6, -2.6],
    [7.6, 8.5, 5.8, -5],
    [8.6, 8.2, 5.2, -5.4],
    [8.8, 7.8, 4.8, -5.4],
  ];
  cast(s, body, paint, GLAZE, 6, 44);
  box(s, [0, 0.3, 0], [15, 0.6, 18], BLACK, 0, 0.7);
  // The keys, on the slope.
  s.group([0, 5, 6], [-1.1, 0, 0], () => {
    plate(s, [-5.4, 5.4, -4.8, 4.8], 0.4, 1, 0x2a2b2d, 0.35, 0.2);
    for (let i = 0; i < 12; i++) {
      const at: Point = [
        3.2 - (i % 3) * 3.2,
        3.4 - Math.floor(i / 3) * 2.27,
        0.4,
      ];
      s.group(at, zero, () => button(s, 1.2, 0.85, 0.55, 0xf1ece0));
    }
  });
  // The cradle and the handset across it.
  s.group([0, 0, -5.4], zero, () => {
    pool(s, 8.8, 7.8, 4.8, 6, paint, GLAZE);
    for (const x of [-5.4, 5.4])
      for (const z of [-3.2, 3.2])
        box(s, [x, 9.6, z], [3.8, 2.6, 1.3], paint, 0.6, GLAZE, 2);
    const grip = bend(
      triples([
        -9.6, 11.2, 0, -7.6, 12.5, 0, -4, 13.4, 0, 0, 13.7, 0, 4, 13.4, 0, 7.6,
        12.5, 0, 9.6, 11.2, 0,
      ]),
      4,
    );
    const thick = grip.map(([x]) => 1.5 + Math.max(0, Math.abs(x) - 2) * 0.07);
    s.tube(grip, thick, paint, GLAZE, 14);
    for (const side of [-1, 1])
      s.group([side * 8.6, 11.6, 0], [0, 0, side * 0.14], () => {
        const ear = [
          -2.7, 0, -2.7, 2.2, -2.5, 2.6, -1, 2.9, 0.2, 2.8, 1.2, 2, 1.6, 0,
        ];
        lathe(s, zero, paint, GLAZE, 24, ear);
        lathe(s, zero, GAP, 0.7, 16, [-2.75, 0, -2.75, 1.7]);
      });
    const cord = bend(
      triples([
        10.6, 10, 0, 12.4, 6.6, 0.4, 13, 2.6, 3.7, 13, 0.9, 8.1, 12, 0.9, 11.7,
        9.4, 1.6, 12.3,
      ]),
      5,
    );
    coil(s, cord, 0.55, 32, 0.18, tint(paint, 0.8), 0.4);
  });
}

/** Headphones on a small stand, 27 high. */
export function headphones(s: Sculpt) {
  const foot = [0, 0, 0, 6.4, 0.3, 6.8, 1.4, 6.8, 1.7, 6.4, 1.7, 0];
  lathe(s, zero, WALNUT, GRAIN_X, 36, foot);
  s.cylinder([0, 13, 0], 0.7, 23, BRASS, 0, BRUSHED, 14);
  s.group([0, 24.4, 0], [Math.PI / 2, 0, 0], () =>
    s.cylinder(zero, 1.7, 5, WALNUT, 0.4, GRAIN_X, 20),
  );
  // The band is a strap that bends over the stand.
  const strap = (
    wide: number,
    thick: number,
    from: number,
    paint: Paint,
    finish: number,
  ) =>
    sheet(
      s,
      10,
      24,
      (u, v) => {
        // It closes at both ends.
        const a = (from + (0.5 - 2 * from) * v) * TAU,
          out = 8.9 + (v % 1 ? thick * Math.sin(u * TAU) : 0);
        return [
          Math.cos(a) * out * 0.92,
          16.4 + Math.sin(a) * out * 1.15,
          -wide * Math.cos(u * TAU),
        ];
      },
      paint,
      finish,
    );
  strap(1.1, 0.12, 0, ALUMINIUM, SATIN);
  strap(1.7, 0.45, 0.06, 0x6b4128, 0.5);
  for (const side of [-1, 1])
    s.group(
      [side * 7.8, 14.4, 0],
      [0.05, side * (Math.PI / 2), side * 0.06],
      () => {
        // The fork that holds the cup, the cup, and the cushion on its inside.
        s.tube(
          arc(0, 0, 4.4, 0.02, 0.48, 14).map(([a, b]): Point => [a, b, 0.6]),
          0.28,
          ALUMINIUM,
          SATIN,
          6,
        );
        const cup = [-0.4, 3.9, 0, 4, 1, 4, 1.6, 3.6, 1.9, 2.8, 1.8, 0];
        round(s, zero, BLACK, 0.4, 28, cup);
        round(s, zero, ALUMINIUM, SATIN, 24, [1.75, 2.4, 1.98, 2.3, 1.98, 0]);
        const cushion = [
          -1.5, 0, -1.6, 2.2, -2.1, 3, -2, 3.8, -1.3, 4.2, -0.5, 4.1, -0.3, 3.8,
        ];
        round(s, zero, 0x6b4128, 0.55, 28, cushion);
      },
    );
  const cord = [
    7.6, 10.2, 0, 7.8, 7, 0.6, 8.6, 2, 2, 9.4, 0.3, 4, 6, 0.3, 9, -2, 0.3, 9.6,
    -7, 0.3, 7.6, -8, 0.3, 3, -9.4, 0.3, 0,
  ];
  cable(s, BLACK, 0.2, cord);
  s.group([-9.4, 0.35, 0], [Math.PI / 2, 0, 0], () =>
    s.cylinder([0, -1.2, 0], 0.34, 2.6, BRASS, 0.1, BRUSHED, 10),
  );
}

/** A film camera on its strap. */
export function camera(s: Sculpt) {
  const layer = (rings: number[], paint: Paint, finish: number) =>
    cast(s, triples(rings), paint, finish, 4, 36);
  const foot = [0, 6.6, 1.4, 0.2, 6.9, 1.7, 1.1, 6.9, 1.7, 1.15, 6.7, 1.5];
  layer(foot, CHROME, SATIN);
  layer([1.1, 6.8, 1.6, 5.6, 6.8, 1.6], 0x2a2624, 0.75);
  const head = [5.55, 6.7, 1.5, 5.6, 6.9, 1.7, 7.4, 6.9, 1.7, 7.6, 6.75, 1.55];
  layer(head, CHROME, SATIN);
  pool(s, 7.6, 6.75, 1.55, 4, CHROME, SATIN);
  // The lens, with its rings and scales.
  const lens = (paint: Paint, finish: number, ...profile: number[]) =>
    round(s, [-0.4, 3.5, 1.5], paint, finish, 32, profile);
  lens(CHROME, SATIN, 0, 3, 0.5, 3, 0.6, 2.8, 1, 2.8);
  lens(BLACK, 0.4, 0.9, 2.65, 2.2, 2.65, 2.3, 2.5);
  lens(CHROME, SATIN, 2.2, 2.5, 2.8, 2.5, 2.9, 2.35, 3.8, 2.35);
  lens(CHROME, SATIN, 3.8, 2.35, 3.9, 2.2, 3.4, 1.7);
  lens(0x1d2b45, GLASSY, 3.4, 1.7, 3.3, 1.5, 3.6, 0.8, 3.7, 0);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    s.group(
      [Math.cos(a) * 2.66 - 0.4, Math.sin(a) * 2.66 + 3.5, 3.05],
      [0, 0, a],
      () => box(s, zero, [0.16, 0.34, 1.1], BLACK, 0, 0.5),
    );
  }
  // The windows of the finder, and one that measures the distance.
  for (const [x, half] of pairs([-4.9, 1, 0.9, 0.5, 4.4, 0.4])) {
    const pane: Area = [x - half, x + half, 6.05, 7.05];
    plate(s, inset(pane, -0.25), 1.95, 0.3, BLACK, 0.4, 0.1);
    face(s, pane, 2.02, 0x3c5268, GLASSY);
  }
  s.cylinder([5.2, 7.95, 0], 1.15, 0.8, CHROME, 0.12, SATIN, 24);
  s.group([5.2, 8.45, 0], [0, 0.5, 0], () =>
    box(s, zero, [1.9, 0.2, 0.4], CHROME, 0, BRUSHED),
  );
  s.cylinder([-2.9, 7.95, 0], 0.95, 0.8, CHROME, 0.1, SATIN, 24);
  s.cylinder([-4.7, 7.8, 0.3], 0.5, 0.7, CHROME, 0.15, POLISHED, 14);
  s.cylinder([-5.3, 7.8, -0.7], 0.8, 0.5, CHROME, 0.1, SATIN, 18);
  s.tube(
    triples([-5.3, 8, -0.7, -6.4, 8, -1.5, -7, 7.9, -2]),
    [0.25, 0.22, 0.28],
    CHROME,
    SATIN,
    8,
  );
  box(s, [0.6, 7.8, -0.2], [2, 0.4, 1.8], CHROME, 0.1, SATIN);
  s.group(zero, TO_BACK, () => {
    pocket(
      s,
      [3.4, 6.2, 5.8, 7.3],
      [3.9, 5.7, 6.2, 6.9],
      [2, 0.4, 0.2],
      BLACK,
      0x3c5268,
    );
    plate(s, [-5, 4, 1.8, 4.9], 1.72, 0.2, 0x35302d, 0.7, 0.1);
  });
  // The strap goes from one side to the other and lies on the desk behind.
  const strap = [
    7, 6.2, 0, 7.9, 5.4, -0.4, 8.8, 1.4, -2, 9.6, 0.3, -4.4, 7, 0.3, -8.6, 0,
    0.3, -6.6, -5, 0.3, -9.4, -10.6, 0.3, -7.6, -9.4, 0.4, -3, -8.2, 3, -0.8,
    -7.7, 5.4, -0.3, -7, 6.2, 0,
  ];
  cable(s, 0x8c5a36, 0.26, strap);
  for (const x of [-7, 7])
    s.cylinder([x, 6.2, 0], 0.4, 0.7, CHROME, 0.1, SATIN, 10);
}
/** A lamp with springs that hold its two arms, 60 high. Its shade hangs over
 * Z 46, with its lower rim at 45. */
export function deskLamp(s: Sculpt) {
  const reach = 46;
  const base = [
    0, 0, 0, 10.2, 0.5, 10.6, 1.4, 10.6, 1.4, 10.6, 1.8, 10, 2, 8.6, 2, 8.6, 3,
    8.4, 3.4, 7.6, 3.6, 3, 3.6, 0,
  ];
  lathe(s, zero, BLACK, 0.34, 48, base);
  const band = [1.2, 10.6, 1.4, 10.72, 1.85, 10.15, 1.75, 9.95];
  lathe(s, zero, BRASS, BRUSHED, 48, band);
  s.cylinder([0, 5, 0], 1.7, 3.2, BRASS, 0.3, BRUSHED, 24);
  // Its joints, in Z and Y: over the foot, at the elbow and behind the shade.
  const foot: Spot = [0, 9],
    elbow: Spot = [-7, 44.6],
    neck: Spot = [reach - 6, 55.4];
  const beside = (
    [z, y]: Spot,
    [k, h]: Spot,
    t: number,
    off: number,
    x = 0,
  ): Point => {
    const long = Math.hypot(k - z, h - y);
    return [
      x,
      y + (h - y) * t + (off * (k - z)) / long,
      z + (k - z) * t - (off * (h - y)) / long,
    ];
  };
  for (const [from, to, springs] of [
    [foot, elbow, 0.58],
    [elbow, neck, 0.4],
  ] as const) {
    for (const off of [-1.5, 1.5])
      s.tube(
        [0, 0.005, 0.995, 1].map((t) => beside(from, to, t, off)),
        [0.02, 0.5, 0.5, 0.02],
        BLACK,
        0.34,
        10,
      );
    // The springs hook on to a peg part of the way up.
    pin(s, beside(from, to, springs, 0), 0.35, 5, BRASS, BRUSHED, 10);
    for (const x of [-1.9, 1.9]) {
      const [a, b] = [
        beside(from, to, 0.03, 0, x),
        beside(from, to, springs, 0, x),
      ];
      const part = (t: number) => a.map((v, n) => v + (b[n]! - v) * t) as Point;
      s.tube([a, b], 0.14, CHROME, POLISHED, 5);
      coil(s, [part(0.14), part(0.88)], 0.62, 17, 0.19, CHROME, POLISHED);
    }
  }
  // Two cheeks at each joint, with a brass knob.
  for (const [[z, y], r] of [
    [foot, 2.9],
    [elbow, 2.9],
    [neck, 2.1],
  ] as const) {
    for (const x of [-1, 1]) {
      pin(s, [x * 0.95, y, z], r, 0.3, BLACK, 0.34, 24);
      pin(s, [x * 2.4, y, z], 0.9, 0.9, BRASS, BRUSHED, 16);
    }
    pin(s, [0, y, z], 0.4, 4.4, BRASS, BRUSHED, 8);
  }
  // The shade is white inside, where its bulb lights it.
  s.tube(
    [
      [0, 55.4, reach - 6],
      [0, 55.6, reach - 2],
    ],
    0.9,
    BRASS,
    BRUSHED,
    10,
  );
  const shade = (profile: number[], paint: Paint, finish: number) =>
    lathe(s, [0, 45, reach], paint, finish, 44, profile);
  shade(
    [
      0, 9.4, 0.3, 9.6, 0.6, 9.4, 3, 8.6, 5.4, 6.9, 7, 4.9, 7.8, 3.5, 7.8, 3.5,
      12.8, 3.2, 13.6, 2.8, 14, 2, 14, 2, 14.3, 1.2, 15, 1, 15, 0,
    ],
    BRASS,
    METAL + 0.2,
  );
  shade(
    [8.4, 2.6, 7.6, 3.2, 6.9, 4.7, 5.3, 6.7, 3, 8.4, 0, 9.4],
    0xf0d5a4,
    GLOW + 0.05,
  );
  const bulb = [
    1.4, 0, 1.5, 0.9, 1.9, 1.7, 2.6, 2.3, 3.5, 2.6, 4.6, 2.5, 5.6, 1.9, 6.6,
    1.4, 8.4, 1.3,
  ];
  lathe(s, [0, 45, reach], 0xfff0d0, GLOW + 0.5, 20, bulb);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    // The cap gets a little narrower towards its top.
    s.group([0, 55.4, reach], [-0.06, a, 0], () =>
      face(s, [-0.35, 0.35, -1.5, 1.5], 3.41, GAP, 0.7),
    );
  }
  // A cable in cloth, from the shade along both arms.
  const along = (from: Spot, to: Spot, off: number) =>
    [0.08, 0.35, 0.65, 0.92].map((t) =>
      beside(from, to, t, off + (t > 0.3 && t < 0.7 ? 0.7 : 0)),
    );
  s.tube(
    bend(
      [
        [0, 58.6, reach - 1.4],
        [0, 59.2, reach - 3.4],
        ...along(elbow, neck, 2.4).reverse(),
        [0, 46, -10.4],
        ...along(foot, elbow, 2.4).reverse(),
        [0, 6.4, -3.6],
        [0, 3.4, -5],
      ],
      4,
    ),
    0.28,
    CLAY,
    CLOTH,
    6,
  );
}

/** A paper shredder on its bin, 34 by 24 and 45 high. The end of a sheet still
 * stands in its slot. */
export function shredder(s: Sculpt) {
  // The bin is open in front, so one sees when it's full.
  const HULL: Area = [-15.6, 15.6, 0, 33];
  pocket(s, HULL, [-12, 12, 9, 30], [10.6, 21, 4], DARK, GAP);
  s.group(zero, TO_BACK, () => {
    face(s, HULL, 10.4, DARK);
    slots(s, [-9, 9, 6, 12], 1.5, 10.4, BLACK);
  });
  box(s, [0, 0.9, 0], [32.4, 1.8, 22.4], BLACK, 0.4, 0.5);
  box(s, [0, 37.6, 0], [34, 8.8, 24], BLACK, 1.2, 0.36, 2);
  box(s, [0, 33.1, 0], [32.6, 1, 22.6], GAP, 0, 0.6);
  // The slot runs across its top, between two lips.
  for (const z of [-1.5, 1.5])
    box(s, [0, 42, z], [25, 0.8, 1.8], DARK, 0.3, 0.4);
  s.group([0, 42.05, 0], TO_TOP, () =>
    face(s, [-12, 12, -0.7, 0.7], 0, 0x0c0c0d, 0.8),
  );
  s.group([1, 42, 0], [-0.08, 0, 0], () =>
    box(s, [0, 1.4, 0], [21, 3.2, 0.08], PAPER, 0, 0.85),
  );
  for (let i = 0; i < 4; i++)
    box(s, [-6 + i * 4.6, 43.5, 0], [3.4, 0.3, 0.12], PRINT, 0, 0.85);
  round(s, [-12.4, 38.4, 12], ALUMINIUM, SATIN, 18, [0, 1.6, 0.4, 1.5, 0.4, 0]);
  for (const [i, paint] of [GREEN, 0x55565a, 0x55565a].entries())
    face(
      s,
      [11 + i * 1.4, 11.7 + i * 1.4, 38, 38.7],
      12.06,
      paint,
      i ? 0.4 : LED,
    );
  // A heap behind the opening. Its strips lie across each other, and curl.
  sheet(
    s,
    12,
    3,
    (u, v) => [
      11.9 - u * 23.8,
      9 + v * (4 + 8 * Math.sin(u * Math.PI) + Math.sin(u * 17) * 0.4),
      6.8 + Math.sin(u * 15 + v * 5) * 0.5 + (1 - v) * 1.4,
    ],
    0xa8a294,
    0.9,
  );
  const rand = seedRandom(4);
  const near = (x: number, by: number) => x + (rand() - 0.5) * by;
  const strip = (path: Point[]) => {
    const paint = rand() < 0.05 ? 0x9fc0cf : tint(PAPER, 0.86 + rand() * 0.14),
      first = s.size,
      turn = rand() * 3;
    path.forEach(([x, y, z], i) => {
      const a = turn + i * 0.5,
        [dx, dz] = [Math.cos(a) * 0.32, Math.sin(a) * 0.32];
      for (const k of [-1, 1])
        s.vertex([x + dx * k, y, z + dz * k], [0, 0.3, 1], paint, 0.85);
      const k = first + i * 2;
      if (i) s.join(k - 2, k - 1, k + 1, k);
    });
  };
  for (let i = 0; i < 100; i++) {
    const up = i / 100,
      x = near(0, 18),
      turn = rand() * Math.PI;
    const curl = ones(9).map((_, k): Point => [
      x + (k - 4) * Math.cos(turn) * 0.6 + Math.sin(k + i) * 0.7,
      11.6 + up * 10 + (k - 4) * Math.sin(turn) * 0.6 + Math.cos(k * 1.2 + i),
      8.2 + Math.sin(k * 0.8 + i) * 0.9 + 1 - up,
    ]);
    strip(curl);
  }
  // Some hang out over the edge, and others still hang from the knives.
  for (let i = 0; i < 28; i++) {
    const x = near(0, 23);
    const out: Point[] = [
      [x, 12, 8.6],
      [near(x, 1.8), 10.4 + rand() * 2, 10.4],
      [near(x, 1.8), 9 + rand(), 11.4 + rand() * 0.8],
      [near(x, 2.5), 1.4 + rand() * 10, 11.2 + rand() * 1.4],
    ];
    strip(bend(out, 3));
  }
  for (let i = 0; i < 18; i++) {
    const x = near(0, 23);
    const down: Point[] = [
      [x, 33, 8.6],
      [near(x, 0.7), 29, 9],
      [near(x, 1.8), 23 + rand() * 5, 8.8 + rand()],
    ];
    strip(bend(down, 3));
  }
}

/** 23 by 15, with three aerials that stand up to 17. */
export function router(s: Sculpt) {
  feet(s, 9, 5, 0.8, 0.6);
  const hull = [
    -7.4, 0.6, 7.2, 0.6, 7.6, 1.2, 7.4, 1.9, 5.6, 3, -6.6, 4, -7.4, 3.6,
  ];
  extrude(s, [-11.5, 11.5], 0x2c2d30, 0.36, hull);
  // Slots along the top, and the row of lights on the front.
  s.group([0, 3.5, -0.5], [0.082 - Math.PI / 2, 0, 0], () =>
    slots(s, [-9, 9, -4.4, 3], 0.8, 0, 0x101112),
  );
  s.group([0, 2.46, 6.5], [-1.02, 0, 0], () => {
    for (let i = 0; i < 6; i++) {
      const at = 6 - i * 1.7;
      const paint = [0x6fe07a, 0xe0a13c, 0x4a4c50][Math.max(0, i - 3)]!;
      face(s, [at, at + 0.6, -0.25, 0.25], 0.06, paint, i < 5 ? LED : 0.4);
    }
  });
  for (const [x, lean] of pairs([-9.6, -0.2, 0, 0.06, 9.6, 0.24]))
    s.group([x, 3, -7.4], [-0.06, 0, -lean], () => {
      s.cylinder([0, 0.4, 0], 0.7, 1.6, DARK, 0.2, 0.5, 12);
      const aerial = [1.1, 0.55, 6, 0.6, 13.4, 0.42, 13.8, 0.3, 13.9, 0];
      lathe(s, zero, 0x2c2d30, 0.4, 12, aerial);
    });
  s.group([0, 0, -7.4], TO_BACK, () => {
    for (let i = 0; i < 5; i++)
      face(
        s,
        [i * 1.9 - 6, i * 1.9 - 4.5, 1, 2.2],
        0.05,
        i ? 0xd9a02c : 0x0c0c0d,
        0.4,
      );
  });
}

/** A strip with four plugs, along a wall at Z 0. That's where its own cable ends,
 * after some loops on the floor, and where the others go in behind a plate. */
export function plugStrip(s: Sculpt) {
  const WHITE = 0xf4f3ef;
  const at = (i: number) => 12 - i * 7;
  s.group([0, 0, 21], zero, () => {
    box(s, [0, 2, 0], [40, 4, 6], OFF_WHITE, 0.6, SHELL, 2);
    box(s, [17.4, 4.1, 0], [2.6, 0.8, 1.7], 0xc8402f, 0.2, GLOW + 0.03);
    const hole = [0, 2.7, 0.3, 2.6, 0.3, 2.3, 0.1, 2.2, 0.1, 2.2, 0.1, 0];
    for (let i = 0; i < 5; i++)
      lathe(s, [at(i), 4, 0], WARM_GREY, SHELL, 24, hole);
    for (const x of [-0.95, 0.95])
      s.cylinder([at(3) + x, 4.1, 0], 0.3, 0.12, BLACK, 0, 0.6, 8);
    // A charger whose cable lies there unused, and a power supply.
    box(s, [at(0), 6.4, 0], [4.2, 4.6, 4.2], WHITE, 0.6, 0.3, 2);
    const charger = [
      12, 6.4, 2, 12, 5, 4, 11.4, 0.2, 7.6, 5, 0.2, 10, 0, 0.2, 7, 4, 0.2, 5, 8,
      0.2, 8, 4, 0.6, 11.4, -4, 0.2, 11, -8.6, 0.3, 9,
    ];
    cable(s, WHITE, 0.2, charger);
    s.group([-9.4, 0.4, 8.6], [0, 1.1, 0], () =>
      box(s, zero, [0.9, 0.5, 1.8], WHITE, 0.1, 0.3),
    );
    box(s, [at(4), 7.2, -0.6], [5.4, 6.2, 7.6], BLACK, 0.5, 0.5, 2);
    const supply = [
      -16, 6, -4, -16, 5, -6, -16.4, 0.5, -9, -17, 0.3, -13, -15.8, 0.5, -17,
      -15.4, 5, -19.4, -15.4, 6, -21,
    ];
    cable(s, BLACK, 0.24, supply);
    // Two plugs whose cables go to the wall as well.
    const plug = [0, 2.1, 2.2, 2, 3, 1.5, 3.4, 0.7, 5, 0.5, 5, 0];
    lathe(s, [at(1), 4.1, 0], BLACK, 0.4, 18, plug);
    lathe(s, [at(2), 4.1, 0], WARM_GREY, 0.4, 18, plug);
    const first = [
      5, 8.6, 0, 4.8, 10.4, -1.4, 4, 7, -6, 2, 0.6, -8.4, -6, 0.3, -13, -12,
      0.5, -16.6, -12.6, 5, -19.4, -12.6, 6, -21,
    ];
    cable(s, BLACK, 0.32, first);
    const second = [
      -2, 8.6, 0, -2.2, 10.2, -1.4, -3, 6.4, -5.6, -4.4, 0.6, -8, -10, 0.3, -13,
      -14, 0.5, -16.8, -14, 5, -19.4, -14, 6, -21,
    ];
    cable(s, WARM_GREY, 0.32, second);
    pin(s, [20.2, 2, 0], 0.7, 1.4, OFF_WHITE, SHELL, 12);
  });
  plate(s, [-18, -10, 2, 10], 0.8, 0.8, 0xf5f5f2, 0.3);
  face(s, [-17, -11, 4.8, 7.2], 0.86, GAP, 0.9);
  // Its own cable, wound up loosely.
  const loops = Array.from({ length: 19 }, (_, i) => {
    const a = 2.4 - i * 0.75,
      r = 6.4 + Math.sin(i * 1.7) * 0.9;
    return [34 + Math.cos(a) * r * 1.15, 0.4 + i * 0.05, 15 + Math.sin(a) * r];
  }).flat();
  const out = [19, 2, 21, 22, 1.6, 21, 25.6, 0.4, 22],
    up = [35, 0.5, 5, 33.4, 2.6, 4.4, 33, 7, 4, 33, 11.8, 3];
  cable(s, OFF_WHITE, 0.4, [...out, ...loops, ...up]);
  s.group([33, 13, 0], zero, () => {
    socket(s, false);
    const cap = [0, 2.1, 1.8, 2, 2.8, 1.4, 3, 0];
    round(s, [0, 0, 1.4], OFF_WHITE, SHELL, 18, cap);
  });
}

/** An old radio in walnut, 28 wide and 17 high. */
export function radio(s: Sculpt) {
  feet(s, 10, 3, 0.9, 0.6);
  box(s, [0, 8.8, 0], [28, 16.4, 11], WALNUT, 1.6, GRAIN_X, 3);
  // Cloth behind slats, and a brass edge round the front.
  plate(s, [-12.8, 12.8, 1.8, 15.8], 5.62, 0.4, BRASS, BRUSHED, 0.1);
  face(s, [-12.5, 12.5, 2.1, 15.5], 5.7, 0xd9cdb2, CLOTH);
  for (let i = 0; i < 11; i++)
    box(
      s,
      [11.7 - i * 1.32, 8.8, 5.8],
      [0.5, 13.4, 0.7],
      WALNUT,
      0.15,
      GRAIN_Y,
    );
  // The scale, lit from behind, with its marks and the needle.
  plate(s, [-12.2, -3, 8.6, 15.2], 5.9, 0.3, 0x2f2a26, 0.3, 0.1);
  s.group([-7.6, 11.9, 5.9], zero, () => {
    const { rect } = pen(s, SCREEN);
    rect(0, 0, 0, 8.4, 5.8, 0xf3dfae);
    for (let j = 0; j < 3; j++) {
      rect(1, 0, 1.8 - j * 1.7, 7.6, 0.08, 0x5a4632);
      for (let i = 0; i < 6; i++)
        rect(
          1,
          i * 1.3 - 3.4 + (j % 2) * 0.3,
          1.25 - j * 1.7,
          0.8,
          0.3,
          j === 1 ? CLAY : 0x5a4632,
        );
    }
    rect(2, 1.4, 0, 0.14, 5.4, 0xc8402f);
  });
  for (const x of [-10, -5.2]) {
    const knob = [0, 2, 0.3, 2, 0.35, 1.7, 1.5, 1.6, 1.8, 1.3, 1.8, 0];
    round(s, [x, 5.2, 5.7], 0xefe6cf, 0.25, 28, knob);
    round(s, [x, 5.2, 7.5], BRASS, BRUSHED, 18, [0, 0.9, 0.08, 0.8, 0.08, 0]);
  }
  s.group(zero, TO_BACK, () => {
    plate(s, [-12.4, 12.4, 1.6, 16], 5.7, 0.3, 0x5b4128, 0.8, 0.1);
    slots(s, [-9, 9, 8, 14], 1, 5.7);
  });
}

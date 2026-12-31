import { TAU, type Point, type Sculpt } from "../sculpt";
import type { Daylight, Lamp, Sun } from "../kit/bake";
import {
  basket,
  bin,
  bottle,
  door,
  downlight,
  ledge,
  mat,
  palm,
  pendants,
  picture,
  pile,
  radiator,
  roundMat,
  socket,
  stool,
  trailing,
  windowFrame,
} from "../kit/household";
import { CM, type Hands } from "../kit/plan";
import { placing } from "../kit/placing";
import { slab } from "../kit/slab";
import { OUTSIDE, STONE, TILE } from "../kit/surface";
import {
  bath,
  bench,
  brush,
  detergent,
  dryingRack,
  fan,
  hamper,
  hooks,
  paper,
  scales,
  shelves,
  shower,
  toilet,
  towelRail,
  washer,
  washstand,
} from "./fixtures";

/** 6.7 by 7 metres and 2.5 high. */
export const ROOM = {
  low: [-132, -4, -142],
  high: [150, 100, 150],
} as const;
const [X0, Y0, Z0]: Readonly<Point> = ROOM.low;
const [X1, Y1, Z1]: Readonly<Point> = ROOM.high;
/** Tiles reach this high, and the wall above is painted. */
const TILED = Y0 + 120 * CM;
const PLASTER = 0xe6e0d4;
const WALL_TILE = 0xe9e7e0;
const FLOOR_TILE = 0xb8aea0;

/** The window in the wall at the far end of Z. */
const WINDOW = { x: 40, sill: Y0 + 92 * CM, width: 170 * CM, height: 120 * CM };

/** The floor, the walls and the ceiling. */
export function shell(s: Sculpt) {
  const wide = X1 - X0,
    deep = Z1 - Z0;
  const big = 60 * CM;
  slab(
    s,
    [X0, Y0, Z0],
    [wide, 0, 0],
    [0, 0, deep],
    [0, 1, 0],
    FLOOR_TILE,
    STONE + 0.2,
    [big, big],
  );
  slab(
    s,
    [X0, Y1, Z0],
    [wide, 0, 0],
    [0, 0, deep],
    [0, -1, 0],
    0xf3f1ec,
    0.9,
    [1, 1],
  );
  const tile: [number, number] = [30 * CM, 15 * CM];
  const wall = (at: Point, along: Point, normal: Point, from = Y0, to = Y1) => {
    const [x, , z] = at;
    if (from < TILED)
      slab(
        s,
        [x, from, z],
        along,
        [0, Math.min(to, TILED) - from, 0],
        normal,
        WALL_TILE,
        TILE + 0.12,
        tile,
      );
    if (to > TILED)
      slab(
        s,
        [x, Math.max(from, TILED), z],
        along,
        [0, to - Math.max(from, TILED), 0],
        normal,
        PLASTER,
        0.9,
        [1, 1],
      );
  };
  wall([X0, 0, Z0], [0, 0, deep], [1, 0, 0]);
  wall([X1, 0, Z0], [0, 0, deep], [-1, 0, 0]);
  wall([X0, 0, Z0], [wide, 0, 0], [0, 0, 1]);
  const { x, sill, width, height } = WINDOW;
  const [left, right, top] = [x - width / 2, x + width / 2, sill + height];
  const back: Point = [0, 0, -1];
  wall([X0, 0, Z1], [left - X0, 0, 0], back);
  wall([right, 0, Z1], [X1 - right, 0, 0], back);
  wall([left, 0, Z1], [width, 0, 0], back, Y0, sill);
  wall([left, 0, Z1], [width, 0, 0], back, top);
  // The thickness of the wall round the window.
  const thick: Point = [0, 0, 9];
  slab(
    s,
    [left, sill, Z1],
    [0, height, 0],
    thick,
    [1, 0, 0],
    PLASTER,
    0.9,
    [1, 1],
  );
  slab(
    s,
    [right, sill, Z1],
    [0, height, 0],
    thick,
    [-1, 0, 0],
    PLASTER,
    0.9,
    [1, 1],
  );
  slab(
    s,
    [left, top, Z1],
    [width, 0, 0],
    thick,
    [0, -1, 0],
    PLASTER,
    0.9,
    [1, 1],
  );
  slab(
    s,
    [left, sill, Z1],
    [width, 0, 0],
    thick,
    [0, 1, 0],
    PLASTER,
    0.9,
    [1, 1],
  );
}

/** Where the lights in the ceiling are. */
const DOWNLIGHTS = [-92, -10, 72].flatMap((x) =>
  [-100, -18, 64, 122].map((z): [number, number] => [
    x + (z === 122 ? 8 : 0),
    z,
  ]),
);
const PENDANTS: Point = [86, Y1, -60];

/** Everything in the room. */
export function furnish(hands: Hands) {
  const { s, glass } = hands;
  const { put, against } = placing(hands, ROOM.low, ROOM.high);

  // The strip of metal between the tiles and the paint.
  for (const [at, size] of [
    [
      [X0 + 0.15, TILED, (Z0 + Z1) / 2],
      [0.3, 0.5, Z1 - Z0],
    ],
    [
      [X1 - 0.15, TILED, (Z0 + Z1) / 2],
      [0.3, 0.5, Z1 - Z0],
    ],
    [
      [(X0 + X1) / 2, TILED, Z0 + 0.15],
      [X1 - X0, 0.5, 0.3],
    ],
    [
      [(X0 + WINDOW.x - WINDOW.width / 2) / 2, TILED, Z1 - 0.15],
      [WINDOW.x - WINDOW.width / 2 - X0, 0.5, 0.3],
    ],
    [
      [(X1 + WINDOW.x + WINDOW.width / 2) / 2, TILED, Z1 - 0.15],
      [X1 - WINDOW.x - WINDOW.width / 2, 0.5, 0.3],
    ],
  ] as [Point, Point][])
    s.box(at, size, 0xf2f0ea, 0.12, 0.3);

  // By the west wall: the washstand, the toilet and the shower in the corner.
  against("west", 46, 0, () => washstand(hands));
  against("west", -8, 98, () => socket(s));
  put([X0 + 24 + 0.5, Y0, 46], Math.PI / 2, () =>
    s.group([-10, 0, 14], [0, 0, 0], () => mat(s, 90, 50, 0xd8cfbf)),
  );
  against("west", -56, 0, () => toilet(hands));
  // A low wall gives the toilet some privacy.
  against("west", -24, 0, () => {
    s.box([0, 55, 34], [10, 110, 68], 0xe9e7e0, 0.4, 0.3);
    s.box([0, 111.5, 34.6], [12.6, 3, 70.6], 0xf0eeea, 0.5, STONE + 0.12);
    s.group([0, 113, 40], [0, 0, 0], () => trailing(s, 8, 12, 0xb9755a));
  });
  s.group(
    [X0 + 36 * CM, Y0, -24 - 5 * CM],
    [0, Math.PI, 0],
    () => paper(s, 72),
    CM,
  );
  against("west", -82, 0, () => {
    s.group([0, 0, 12], [0, 0, 0], () => brush(s));
    s.group([-14, 0, 9], [0, 0.4, 0], () => bin(s));
  });
  against("west", -56, 150, () => picture(s, 44, 58, 4));
  put([X0, Y0, Z0], 0, () => shower(hands));

  // By the south wall: a towel rail, hooks, the door and the shelves.
  against("south", -64, 0, () => towelRail(s));
  against("south", -20, 0, () => hooks(hands));
  against("south", 34, 0, () => door(hands));
  against("south", 62, 110, () => socket(s, false));
  against("south", 88, 0, () => shelves(hands));
  against("south", 124, 0, () =>
    s.group([0, 0, 30], [0, 0, 0], () => hamper(s, 0xb78f5f)),
  );
  put([34, Y0, Z0 + 46 * CM], 0, () => mat(s, 80, 50, 0x8d9c84));

  // By the north wall: washing, the window with a radiator and a bench.
  against("north", -112, 0, () => washer(hands));
  against("north", -85, 0, () => washer(hands, true));
  against("north", -90, 85, () =>
    s.group([-10, 0, 30], [0, 0.2, 0], () => detergent(s)),
  );
  against("north", -114, 85, () =>
    pile(s, [0, 0, 30], [0xeee8dc, 0x3a4a63, 0xeee8dc], 38, 28),
  );
  against("north", -98, 150, () => {
    ledge(hands, 110);
    bottle(s, [-40, 1.5, 9], 4, 20, 0xe7e2d6, 0xb08d57);
    bottle(s, [-28, 1.5, 9], 3.6, 24, 0x5b3c26, 0x1b1b1c, true);
    s.group([4, 1.5, 9], [0, 0, 0], () => basket(s, 8, 14, 0xb78f5f, 1.6));
    s.group([36, 1.5, 9], [0, 0, 0], () => trailing(s, 7, 10, 0xe9e4d8));
  });
  against("north", -54, 104, () => socket(s));
  s.group(
    [WINDOW.x, WINDOW.sill, Z1],
    [0, Math.PI, 0],
    () =>
      glass.group(
        [WINDOW.x, WINDOW.sill, Z1],
        [0, Math.PI, 0],
        () => windowFrame(hands),
        CM,
      ),
    CM,
  );
  against("north", WINDOW.x, 92, () => {
    s.group([-62, 0, 5], [0, 0, 0], () => trailing(s, 7, 11, 0xd7cfc1));
    s.group([-40, 0, 5], [0, 0, 0], () => trailing(s, 5, 8, 0xb9755a));
    bottle(s, [58, 0, 5], 3, 15, 0x7fa9a3, 0xf5f5f2);
    s.lathe(
      [48, 0, 6],
      [
        [0, 0],
        [0, 3.4],
        [7, 3.6],
        [7, 3],
        [5.6, 2.9],
        [5.5, 0],
      ],
      0xe9e2d4,
      0.25,
      28,
    );
  });
  against("north", WINDOW.x, 0, () => radiator(hands));
  against("north", 112, 0, () => bench(s));
  against("north", 104, 152, () => picture(s, 40, 54, 3));
  against("north", 124, 152, () => picture(s, 40, 54, 5));

  // The east wall is close to the road, so only flat things fit.
  for (const [i, z] of [-40, -8, 24].entries())
    against("east", z, 146, () => picture(s, 60, 78, 10 + i));
  against("east", 84, 104, () => socket(s, false));

  // On the open floor, where the road leaves room.
  put([-42, Y0, -38], Math.PI / 2, () => bath(hands));
  put([-51, Y0, 78], 0, () => palm(s));
  put([-46, Y0, 24], 0, () => {
    stool(s);
    pile(s, [0, 45.5, 0], [0xeee8dc, 0x8d9c84, 0xeee8dc], 28, 22);
  });
  put([22, Y0, 24], 0.3, () => {
    roundMat(s, 42, 0xc9bfae);
    s.group([4, 2, 6], [0, 0.5, 0], () =>
      glass.group([4, 2, 6], [0, 0.5, 0], () => scales(hands)),
    );
  });
  put([92, Y0, 62], 0.5, () => dryingRack(s));
  put([86, Y0, -60], 0, () => {
    roundMat(s, 38, 0xb9755a);
    s.group([0, 2, 0], [0, 0, 0], () => stool(s));
    s.group([0, 47.6, 0], [0, 0.6, 0], () => trailing(s, 10, 14, 0xe4ded2));
  });

  // The ceiling.
  for (const [x, z] of DOWNLIGHTS) put([x, Y1, z], 0, () => downlight(s));
  put([-60, Y1, -112], 0, () => fan(s));
  put(PENDANTS, 0, () => pendants(s));

  // The garden behind the window.
  const { x, sill } = WINDOW;
  s.quad(
    [x - 150, sill - 60, Z1 + 60],
    [x + 150, sill - 60, Z1 + 60],
    [x + 150, sill + 130, Z1 + 60],
    [x - 150, sill + 130, Z1 + 60],
    [0, 0, -1],
    0xffffff,
    OUTSIDE,
  );
}

/** Morning sun, low enough to reach across the room. */
const SUN: Sun = {
  toward: [0.42, 0.44, 0.8],
  through: [-0.5, 0.5].flatMap((u) =>
    [0, 1].map((v): Point => [
      WINDOW.x + u * WINDOW.width,
      WINDOW.sill + v * WINDOW.height,
      Z1,
    ]),
  ),
};

/** The light in the room: a window, lamps, and what the walls give back. */
export function daylight(): Daylight {
  const lamps: Lamp[] = [];
  const tint = (color: Point, k: number) => color.map((v) => v * k) as Point;
  // The sky through the window.
  const panes = 5;
  for (let i = 0; i < panes; i++)
    for (let j = 0; j < 4; j++)
      lamps.push({
        at: [
          WINDOW.x + ((i + 0.5) / panes - 0.5) * WINDOW.width,
          WINDOW.sill + ((j + 0.5) / 4) * WINDOW.height,
          Z1 - 1.5,
        ],
        facing: [0, 0, -1],
        power: tint([0.86, 0.96, 1.08], 800),
        beam: 1,
      });
  for (const [x, z] of DOWNLIGHTS)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + x;
      lamps.push({
        at: [x + Math.cos(a) * 1.5, Y1 - 0.8, z + Math.sin(a) * 1.5],
        facing: [0, -1, 0],
        power: tint([1.12, 0.96, 0.76], 850),
        beam: 2.2,
      });
    }
  lamps.push({
    at: [PENDANTS[0], Y1 - 62, PENDANTS[2]],
    facing: [0, -1, 0],
    power: [900, 740, 520],
    beam: 0.8,
  });
  for (const side of [-1, 1])
    lamps.push({
      at: [X0 + 9, Y0 + 162 * CM, 46 + side * 102 * CM],
      facing: [1, 0, 0],
      power: [520, 425, 300],
      beam: 0.7,
    });
  // Sunlight that the floor throws back up.
  for (const [x, z] of [
    [-8, 60],
    [14, 82],
    [-34, 28],
    [30, 52],
  ] as const)
    lamps.push({
      at: [x, Y0 + 0.6, z],
      facing: [0, 1, 0],
      power: [1000, 860, 680],
      beam: 1,
    });
  return {
    low: ROOM.low,
    high: ROOM.high,
    floor: [0.3, 0.265, 0.225],
    walls: [0.5, 0.48, 0.445],
    ceiling: [0.62, 0.605, 0.58],
    clutter: [0.17, 0.16, 0.15],
    lamps,
    sun: SUN,
  };
}
/** The room as a mirror ball in its middle would show it. */
export const MIDDLE: Point = [22, 42, 24];
/** Where the big mirror hangs. */
export const GLASS: Point = [X0 + 1.5, Y0 + 146 * CM, 46];

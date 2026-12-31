import { TAU, type Point, type Sculpt } from "../sculpt";
import type { Daylight, Lamp, Sun } from "../kit/bake";
import { door, downlight, palm, socket } from "../kit/household";
import { placing } from "../kit/placing";
import { CM, type Hands } from "../kit/plan";
import { slab } from "../kit/slab";
import { GLOW, OUTSIDE, TILE } from "../kit/surface";
import {
  blender,
  casserole,
  coffee,
  electricKettle,
  fryingPan,
  hob,
  hood,
  kettle,
  microwave,
  mixer as standMixer,
  oven,
  pan,
  scales,
  toaster,
} from "./cooker";
import {
  barStool,
  breakfast,
  broom,
  chair,
  clock,
  crate,
  fridge,
  fruitBowl,
  openShelf,
  pedalBin,
  petBowls,
  pinboard,
  placeSetting,
  roundTable,
  runner,
  stepStool,
  vase,
  wineRack,
} from "./dining";
import { gardenDoors, kitchenWindow, ovenTower } from "./openings";
import {
  boards,
  breadBin,
  herbs,
  jars,
  kitchenRoll,
  knifeBlock,
  mixer,
  oils,
  rackOver,
  sink,
  soap,
  spices,
  teaTowels,
  utensilRail,
  utensils,
  washingUp,
} from "./sinkside";
import { baseUnits, island, larder, wallUnits, type Front } from "./units";

/** 7.1 by 6.9 metres and 2.6 high. */
const ROOM = {
  low: [-150, -4, -145],
  high: [150, 104, 145],
} as const;
const [X0, Y0, Z0]: Readonly<Point> = ROOM.low;
const [X1, Y1, Z1]: Readonly<Point> = ROOM.high;
/** The height of something in centimetres above the floor, in units. */
const up = (cm: number) => Y0 + cm * CM;

const PLASTER = 0xeae3d3;
const TERRACOTTA = 0xa9745a;
const GLAZE = 0xe6e3d3;
const WARM = 0xffd9a0;
/** Tiles reach from the worktops to the units above. */
const WORKTOP = 90,
  UNITS = 141;

/** Openings in the outer walls: the middle, and the sizes in centimetres. */
interface Opening {
  x: number;
  sill: number;
  width: number;
  height: number;
}
const DOORS: Opening = { x: -80.4, sill: 0, width: 260, height: 212 };
const NORTH: Opening = { x: 70, sill: 126, width: 150, height: 95 };
const SOUTH: Opening = { x: -24, sill: 132, width: 150, height: 95 };
/** How thick those walls are. */
const THICK = 21 * CM;

/** The floor, the walls and the ceiling. */
export function shell(s: Sculpt) {
  const wide: Point = [X1 - X0, 0, 0],
    deep: Point = [0, 0, Z1 - Z0];
  const big = 30 * CM,
    small = 10 * CM;
  slab(s, [X0, Y0, Z0], wide, deep, [0, 1, 0], TERRACOTTA, TILE + 0.55, [
    big,
    big,
  ]);
  slab(s, [X0, Y1, Z0], wide, deep, [0, -1, 0], 0xf5f2ec, 0.9, [1, 1]);

  /** A piece of wall between two places along it and two heights. */
  const piece = (
    side: "x" | "z",
    at: number,
    [from, to]: [number, number],
    [low, high]: [number, number],
    tiled = false,
  ) => {
    if (to <= from || high <= low) return;
    const across = side === "x";
    slab(
      s,
      across ? [from, up(low), at] : [at, up(low), from],
      across ? [to - from, 0, 0] : [0, 0, to - from],
      [0, (high - low) * CM, 0],
      across ? [0, 0, -Math.sign(at)] : [-Math.sign(at), 0, 0],
      tiled ? GLAZE : PLASTER,
      tiled ? TILE + 0.16 : 0.9,
      tiled ? [small, small] : [1, 1],
    );
  };
  const top = (Y1 - Y0) / CM;
  /** A wall with tiles over its worktop, except where something opens. */
  const outer = (at: number, tiles: [number, number], openings: Opening[]) => {
    const stretch = (from: number, to: number, low: number, high: number) => {
      const [a, b] = [Math.max(from, tiles[0]), Math.min(to, tiles[1])];
      const over = Math.max(low, Math.min(high, WORKTOP)),
        under = Math.max(low, Math.min(high, UNITS));
      if (b <= a) return piece("x", at, [from, to], [low, high]);
      piece("x", at, [from, a], [low, high]);
      piece("x", at, [b, to], [low, high]);
      piece("x", at, [a, b], [low, over]);
      piece("x", at, [a, b], [over, under], true);
      piece("x", at, [a, b], [under, high]);
    };
    let from = X0;
    for (const { x, sill, width, height } of openings) {
      const [left, right] = [x - (width / 2) * CM, x + (width / 2) * CM];
      stretch(from, left, 0, top);
      // The sill covers the edge below it.
      stretch(left, right, 0, sill - 3);
      stretch(left, right, sill + height, top);
      const out: Point = [0, 0, Math.sign(at) * THICK];
      const [low, high] = [up(sill), up(sill + height)];
      const edge = (corner: Point, along: Point, normal: Point) =>
        slab(s, corner, along, out, normal, PLASTER, 0.9, [1, 1]);
      edge([left, low, at], [0, high - low, 0], [1, 0, 0]);
      edge([right, low, at], [0, high - low, 0], [-1, 0, 0]);
      edge([left, high, at], [right - left, 0, 0], [0, -1, 0]);
      edge([left, low, at], [right - left, 0, 0], [0, 1, 0]);
      from = right;
    }
    stretch(from, X1, 0, top);
  };
  outer(Z0, [FRIDGE, X1], [SOUTH]);
  outer(Z1, [0, X1], [DOORS, NORTH]);
  piece("z", X0, [Z0, Z1], [0, top]);
  piece("z", X1, [EAST_END, Z1], [0, top]);
  piece("z", X1, [Z0, EAST_END], [0, WORKTOP]);
  piece("z", X1, [Z0, EAST_END], [WORKTOP, UNITS], true);
  piece("z", X1, [Z0, EAST_END], [UNITS, top]);
}

/** The side of the fridge, where the worktop begins, and where the one by the
 * east wall ends. */
const FRIDGE = -87,
  EAST_END = 69.8;
/** The units under the worktops, from -X to +X as one faces the wall's inside. */
const BY_THE_SINK: Front[] = [
  [60, "dishwasher"],
  [33, "doors"],
  [124, "sink"],
  [80, "drawers"],
  [90, "doors"],
  [90, "drawers"],
  [83, "doors"],
];
const EAST: Front[] = [
  [66, "doors"],
  [90, "drawers"],
  [90, "doors"],
  [90, "drawers"],
  [90, "doors"],
];
const BY_THE_WINDOW: Front[] = [
  [83, "doors"],
  [90, "drawers"],
  [90, "doors"],
  [90, "drawers"],
];
const HOB: Point = [52.3, up(90), -37.5];
const TABLE: Point = [-52.1, Y0, 74.7];

/** Where the road leaves the ceiling clear, so that none of them glares on it. */
const DOWNLIGHTS = [
  [-98, -62],
  [-98, 2],
  [-98, 112],
  [-35, -110],
  [-12, 6],
  [-35, 112],
  [20, -110],
  [63, 34],
  [20, 112],
  [75, -112],
  [91, -38],
  [92, 92],
] as const;
/** Strips of light under the units on the wall: the wall, the middle and the
 * length in centimetres. */
const STRIPS = [
  ["south", 100, 200],
  ["east", -84, 190],
  ["east", 38.7, 120],
] as const;

/** Everything in the room. */
export function furnish(hands: Hands) {
  const { s } = hands;
  const { put, against } = placing(hands, ROOM.low, ROOM.high);
  /** Something small on what is being drawn. */
  const on = (at: Point, turn: number, draw: () => void) =>
    s.group(at, [0, turn, 0], () => hands.glass.group(at, [0, turn, 0], draw));

  // By the west wall: tall units, the door to the hall and what stands about.
  against("west", -129.8, 0, () => larder(s, 72, 200, 60));
  against("west", -97.9, 0, () => larder(s, 80, 200, 60));
  against("west", -68.5, 0, () => ovenTower(hands, 200));
  against("west", -35.7, 0, () => larder(s, 96, 200, 60));
  against("west", 24, 0, () => door(hands));
  against("west", 53, 104, () => socket(s, false));
  against("west", 62, 0, () => broom(s));
  against("west", 90, 128, () => openShelf(hands));
  against("west", 90, 0, () => on([0, 0, 22], 0, () => crate(s)));
  put([-118, Y0, 64], Math.PI / 2, () => chair(s));
  put([-117, Y0, 92], Math.PI / 2 + 0.3, () => chair(s));
  put([-124, Y0, 119], 0.4, () => palm(s));
  put([-106, Y0, 131], 0, () => petBowls(s));

  // By the south wall: the fridge, and the sink under a window.
  against("south", -106, 0, () => fridge(hands));
  against("south", (FRIDGE + X1) / 2, 0, () => {
    baseUnits(s, BY_THE_SINK);
    on([0, WORKTOP, 0], 0, () => {
      on([-263, 0, 4], 0, () => boards(s));
      on([-237, 0, 18], 0, () => kitchenRoll(s));
      on([-212, 0, 14], 0, () => washingUp(hands));
      on([-125, 0, 40.4], 0, () => sink(s));
      on([-130, 0, 8.4], 0, () => mixer(s));
      on([-72, 0, 5], 0, () => soap(hands));
      on([-18, 0, 36], 0, () => rackOver(hands, 52, 72, 27));
      on([256, 0, 24], -Math.PI / 4, () => standMixer(s));
    });
  });
  // The road comes close to the wall here, so the sill is narrow.
  against("south", SOUTH.x, SOUTH.sill, () => kitchenWindow(hands, 7));
  against("south", 44.6, 186, () => clock(hands));
  against("south", 101.3, UNITS, () => wallUnits(hands, [75, 76, 75]));
  put([50, Y0, -102], 0, () => pedalBin(s));
  put([-21, Y0, -97], Math.PI / 2, () => runner(s, 62, 180));

  // By the east wall, along the first straight.
  against("east", (Z0 + 33 + EAST_END) / 2, 0, () => baseUnits(s, EAST));
  against("east", -84, UNITS, () => wallUnits(hands, [72, 71, 72]));
  against("east", -15.4, 148, () => openShelf(hands));
  against("east", -15.4, 184, () => spices(hands));
  against("east", 38.7, UNITS, () => wallUnits(hands, [71, 71]));
  against("east", 83, 0, () => on([0, 0, 20], 0, () => crate(s)));
  against("east", 101, 0, () => on([0, 0, 18], 0, () => wineRack(hands)));

  // By the north wall: the breakfast corner's doors, and the other worktop.
  against("north", DOORS.x, 0, () => gardenDoors(hands));
  against("north", 75, 0, () => {
    baseUnits(s, BY_THE_WINDOW);
    on([0, WORKTOP, 0], 0, () => {
      on([158, 0, 20], 0, () => electricKettle(s));
      on([124, 0, 16], 0, () => toaster(s));
      on([67, 0, 1], 0, () => breadBin(s));
      on([13, 0, 12], 0, () => oils(hands));
      on([22, 0, 48], 0.4, () => fruitBowl(s));
      on([-20, 0, 12], 0, () => jars(hands));
      on([-52, 0, 14], 0, () => utensils(s));
      on([-72, 0, 14], 0, () => knifeBlock(s));
      on([-91, 0, 18], 0, () => scales(s));
      on([-118.5, 0, 16], 0, () => blender(hands));
      on([-152, 0, 20], 0, () => microwave(hands));
    });
  });
  against("north", 17.5, 166, () => utensilRail(s));
  against("north", NORTH.x, NORTH.sill, () => {
    kitchenWindow(hands, 15);
    on([-26, 0, 5.8], 0, () => herbs(s));
  });
  against("north", 119, 168, () => teaTowels(s));
  against("north", 142, 104, () => socket(s));
  against("east", 124, 150, () => pinboard(s));

  // The island: the hob over an oven, the hood, and stools at its end.
  put([HOB[0], Y0, HOB[2] + 17], 0, () => {
    island(s, 133, 181);
    on([-5.5, 14, -20], -Math.PI / 2, () => oven(hands));
    on([40, WORKTOP, 68], 0, () => vase(hands));
    on([4, WORKTOP, 70], 0.4, () => pan(s));
    for (const [x, turn] of [
      [-28, 0.4],
      [24, -0.3],
    ] as const)
      on([x, 0, 108], turn, () => barStool(s));
  });
  put(HOB, 0, () => {
    hob(hands);
    on([-29, 6, 4.4], 0.5, () => kettle(s));
    on([-29, 6, -14.2], 2.6, () => coffee(s));
    on([0, 6, -5], -1.7, () => fryingPan(s));
    on([29.4, 6, -5], 1.57, () => casserole(s));
  });
  put([HOB[0], up(163), HOB[2]], 0, () => hood(hands, 90, 60, 84.4));

  // Breakfast for two. The road goes round the table.
  put(TABLE, 0, () => {
    roundTable(s);
    on([0, 75, 0], 0, () => {
      on([-4, 0, -2], 0.6, () => breakfast(hands));
      on([-2, 0, 33], 0, () => placeSetting(hands));
      on([2, 0, -33], Math.PI, () => placeSetting(hands));
    });
  });
  put([-66, Y0, -102.5], 0.2, () => stepStool(s));

  // The ceiling and the light under the units.
  for (const [x, z] of DOWNLIGHTS) put([x, Y1, z], 0, () => downlight(s));
  for (const [side, along, length] of STRIPS)
    against(side, along, UNITS + 1.4, () =>
      s.box([0, 0, 26], [length, 1.2, 3], WARM, GLOW + 0.12, 0.3),
    );

  // The garden behind the windows and the doors stands on a line through
  // `places`. In the north it is far enough out to leave the sun free, and its
  // ends come back towards the wall.
  const garden = (places: [x: number, z: number][], under: number) => {
    const [low, high] = [Y0 - under, Y1 + 100 + under];
    for (let i = 1; i < places.length; i++) {
      const [[a, c], [b, d]] = [places[i - 1]!, places[i]!];
      s.quad(
        [a, low, c],
        [b, low, d],
        [b, high, d],
        [a, high, c],
        [0, 0, -Math.sign(c)],
        0xffffff,
        OUTSIDE,
      );
    }
  };
  garden(
    [
      [X0 - 120, Z0 - 60],
      [X1 + 120, Z0 - 60],
    ],
    20,
  );
  garden(
    [
      [X0 - 200, Z1 + 31],
      [X0 - 100, Z1 + 110],
      [X1 + 100, Z1 + 110],
      [X1 + 200, Z1 + 31],
    ],
    56,
  );
}

/** Morning sun, low enough to reach across the room. */
const SUN: Sun = {
  toward: [-0.42, 0.44, 0.8],
  through: [DOORS, NORTH].flatMap(({ x, sill, width, height }) =>
    [-0.5, 0.5].flatMap((u) =>
      [0, 1].map((v): Point => [x + u * width * CM, up(sill + v * height), Z1]),
    ),
  ),
};

/** The light in the room: windows, lamps, and what the walls give back. */
export function daylight(): Daylight {
  const lamps: Lamp[] = [];
  const tint = (color: Point, k: number) => color.map((v) => v * k) as Point;
  // The sky through each opening.
  const sky = (
    { x, sill, width, height }: Opening,
    side: number,
    [columns, rows]: [number, number],
    power: number,
  ) => {
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < rows; j++)
        lamps.push({
          at: [
            x + ((i + 0.5) / columns - 0.5) * width * CM,
            up(sill + ((j + 0.5) / rows) * height),
            (Z1 - 1.5) * side,
          ],
          facing: [0, 0, -side],
          power: tint([0.86, 0.96, 1.08], power),
          beam: 1,
        });
  };
  sky(DOORS, 1, [5, 4], 800);
  sky(NORTH, 1, [3, 2], 1300);
  sky(SOUTH, -1, [3, 2], 1300);
  for (const [x, z] of DOWNLIGHTS)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + x;
      lamps.push({
        at: [x + Math.cos(a) * 1.5, Y1 - 0.8, z + Math.sin(a) * 1.5],
        facing: [0, -1, 0],
        power: tint([1.12, 0.96, 0.76], 900),
        beam: 2.2,
      });
    }
  for (const [side, along, length] of STRIPS)
    for (const k of [-0.3, 0.3]) {
      const at = along + k * length * CM;
      lamps.push({
        at:
          side === "south"
            ? [at, up(UNITS - 2), Z0 + 24 * CM]
            : [X1 - 24 * CM, up(UNITS - 2), at],
        facing: [0, -1, 0],
        power: [210, 170, 118],
        beam: 1,
      });
    }
  for (const x of [-10, 10])
    lamps.push({
      at: [HOB[0] + x, up(162), HOB[2]],
      facing: [0, -1, 0],
      power: [380, 310, 215],
      beam: 1,
    });
  // Sunlight that the floor throws back up.
  for (const [x, z] of [
    [-40, 60],
    [-10, 25],
    [-55, 30],
    [15, -5],
  ] as const)
    lamps.push({
      at: [x, Y0 + 0.6, z],
      facing: [0, 1, 0],
      power: [1100, 800, 560],
      beam: 1,
    });
  return {
    low: ROOM.low,
    high: ROOM.high,
    floor: [0.33, 0.255, 0.2],
    walls: [0.5, 0.48, 0.44],
    ceiling: [0.62, 0.6, 0.57],
    clutter: [0.17, 0.165, 0.15],
    lamps,
    sun: SUN,
  };
}

/** The room as a mirror ball in its middle would show it. */
export const MIDDLE: Point = [-20, 46, -60];

import type { Daylight, Lamp, Sun } from "../kit/bake";
import { door, downlight, socket } from "../kit/household";
import { placing } from "../kit/placing";
import { CM, type Hands } from "../kit/plan";
import { slab } from "../kit/slab";
import { OUTSIDE, WOOD } from "../kit/surface";
import { casements } from "../kitchen/openings";
import { seedRandom, TAU, tint, type Point, type Sculpt } from "../sculpt";
import {
  biscuits,
  cactus,
  deskCalendar,
  eraser,
  espresso,
  globe,
  glasses,
  houseModel,
  magazines,
  mug,
  notebook,
  paperClips,
  pencils,
  pens,
  photoFrame,
  rolls,
  rubberBandBall,
  sharpener,
  stapler,
  tapeDispenser,
  tissueBox,
  towerModel,
  waterGlass,
} from "./desktop";
import { fan, pole } from "./fan";
import {
  armchair,
  bigPlant,
  blind,
  boxes,
  coatStand,
  corkboard,
  draughtingTable,
  floorLamp,
  footstool,
  framedPlans,
  mapPoster,
  officeChair,
  paperBin,
  rug,
  satchel,
  sideTable,
  sofa,
  stepladder,
  wallClock,
  wallShelf,
  whiteboard,
} from "./living";
import {
  camera,
  copier,
  deskLamp,
  headphones,
  keyboard,
  laptop,
  monitor,
  mouse,
  phone,
  plugStrip,
  printer,
  radio,
  router,
  shredder,
  speaker,
} from "./machines";
import {
  bookcase,
  bookPile,
  books,
  boxFiles,
  desk,
  filingCabinet,
  planChest,
  sideboard,
  table,
} from "./storage";

/** 7.7 by 6 metres and 2.6 high. */
const ROOM = {
  low: [-161, -4, -125],
  high: [161, 104, 125],
} as const;
const [X0, Y0, Z0]: Readonly<Point> = ROOM.low;
const [X1, Y1, Z1]: Readonly<Point> = ROOM.high;
/** The height of something in centimetres above the floor, in units. */
const up = (cm: number) => Y0 + cm * CM;

const PLASTER = 0xe9e4d8;
const SAGE = 0x9aa791;
const BOARDS = 0xb98a59;
const TEAL = 0x2f5a60;
const MUSTARD = 0xbf8f35;
const CLAY = 0xb9694a;
const OLIVE = 0x7f8a6a;
/** How high the desks are. */
const DESK = 73;

/** The windows, in centimetres but for where their middles are. */
const WINDOWS = [-110.5, -32.5, 45.5];
const SILL = 88,
  WIDE = 140,
  HIGH = 132;
/** How thick the wall is. */
const THICK = 21 * CM;

/** The floor, the walls and the ceiling. */
export function shell(s: Sculpt) {
  boards(s);
  const wide: Point = [X1 - X0, 0, 0];
  slab(
    s,
    [X0, Y1, Z0],
    wide,
    [0, 0, Z1 - Z0],
    [0, -1, 0],
    0xf5f2ec,
    0.9,
    [1, 1],
  );
  const wall = (at: Point, along: Point, high: number, normal: Point) =>
    slab(
      s,
      at,
      along,
      [0, high * CM, 0],
      normal,
      normal[2] < 0 ? SAGE : PLASTER,
      0.9,
      [1, 1],
    );
  const top = (Y1 - Y0) / CM,
    deep: Point = [0, 0, Z1 - Z0];
  wall([X0, Y0, Z0], deep, top, [1, 0, 0]);
  wall([X1, Y0, Z0], deep, top, [-1, 0, 0]);
  wall([X0, Y0, Z1], wide, top, [0, 0, -1]);
  // The south wall goes round the windows.
  const half = (WIDE / 2) * CM;
  let from = X0;
  for (const x of WINDOWS) {
    const [left, right] = [x - half, x + half];
    wall([from, Y0, Z0], [left - from, 0, 0], top, [0, 0, 1]);
    // The sill covers the edge below it.
    wall([left, Y0, Z0], [right - left, 0, 0], SILL - 3, [0, 0, 1]);
    const [low, high] = [up(SILL), up(SILL + HIGH)];
    wall([left, high, Z0], [right - left, 0, 0], top - SILL - HIGH, [0, 0, 1]);
    const out: Point = [0, 0, -THICK];
    const edge = (corner: Point, along: Point, normal: Point) =>
      slab(s, corner, along, out, normal, PLASTER, 0.9, [1, 1]);
    edge([left, low, Z0], [0, high - low, 0], [1, 0, 0]);
    edge([right, low, Z0], [0, high - low, 0], [-1, 0, 0]);
    edge([left, high, Z0], [right - left, 0, 0], [0, -1, 0]);
    edge([left, low, Z0], [right - left, 0, 0], [0, 1, 0]);
    from = right;
  }
  wall([from, Y0, Z0], [X1 - from, 0, 0], top, [0, 0, 1]);
}

/** Oak boards along X. No two next to each other are the same, which shows
 * where one ends without a line that would flicker from afar. */
function boards(s: Sculpt) {
  const rand = seedRandom(12);
  const rows = Math.round((Z1 - Z0) / 6),
    wide = (Z1 - Z0) / rows;
  for (let i = 0; i < rows; i++) {
    let x = X0 - rand() * 60;
    while (x < X1) {
      const next = x + 62 + rand() * 34;
      const from = Math.max(x, X0),
        to = Math.min(next, X1);
      slab(
        s,
        [from, Y0, Z0 + i * wide],
        [to - from, 0, 0],
        [0, 0, wide],
        [0, 1, 0],
        tint(BOARDS, 0.86 + rand() * 0.26),
        WOOD + 0.1,
        [1, 1],
      );
      x = next;
    }
  }
}

/** Where the road leaves the ceiling clear, so that none of them glares on it. */
const DOWNLIGHTS = [
  [-150, -110],
  [-70, -112],
  [30, -112],
  [150, -112],
  [-150, -62],
  [-20, -66],
  [150, -62],
  [60, -18],
  [-95, -6],
  [150, 18],
  [-30, 48],
  [105, 54],
  [-105, 72],
  [60, 84],
  [150, 66],
  [105, 104],
  [150, 112],
] as const;
/** The middle of the reading lamp's shade, which lights the room. */
const READING: Point = [-88, up(131), 43];

/** Everything in the room. */
export function furnish(hands: Hands) {
  const { s } = hands;
  const { put, against } = placing(hands, ROOM.low, ROOM.high);
  /** Something small on what is being drawn. */
  const on = (at: Point, turn: number, draw: () => void) =>
    s.group(at, [0, turn, 0], () => hands.glass.group(at, [0, turn, 0], draw));

  // The two long desks under the windows, where the race starts. The road takes
  // the front of them, so everything on them stands by the wall.
  against("south", (X0 - 86) / 2, 0, () => {
    desk(s, (-86 - X0) / CM, 95, ["legs", "wall"]);
    on([0, DESK, 0], 0, () => {
      on([-59, 0, 34], 0.7, () => printer(hands));
      on([-8, 0, 22], 0.1, () => notebook(s, TEAL, true));
      on([18, 0, 13], 0.2, () => cactus(s));
      on([47, 0, 22], 0, () => laptop(s));
      on([70, 0, 14], 0.5, () => mug(s, CLAY));
      on([84, 0, 22], 0, () => biscuits(s));
    });
    on([-40, 0, 14], 0, () => boxFiles(s, 6));
  });
  against("south", -21.5, 0, () => {
    desk(s, 129 / CM, 95, ["drawers", "legs"]);
    on([0, DESK, 0], 0, () => {
      on([-118, 0, 12], 0, () => monitor(hands, "plan"));
      on([-88, 0, 28], 0, () => waterGlass(hands));
      on([-74, 0, 21], 0.1, () => speaker(s));
      on([-58, 0, 16], -0.4, () => mug(s, TEAL));
      on([-46, 0, 27], 0, () => paperClips(s, 2));
      on([-34, 0, 20], 0, () => photoFrame(s));
      on([-8, 0, 20], 0.3, () => pens(s, 4));
      on([10, 0, 16], -0.2, () => deskCalendar(s));
      on([30, 0, 21], 0, () => speaker(s));
      on([67, 0, 12], 0, () => monitor(hands, "model"));
      on([112, 0, 21], 0.3, () => phone(s));
      on([141, 0, 19], 0, () => radio(s));
    });
    on([-32, 0, 0], 0, () => satchel(s));
    on([6, 0, 10], 0, () => router(s));
    on([42, 0, 13], 0, () => shredder(s));
    on([86, 0, 0], 0, () => plugStrip(s));
  });
  against("south", 68.25, 0, () => {
    desk(s, 50.5 / CM, 95, ["bracket", "none"]);
    on([0, DESK, 0], 0, () => {
      on([-40, 0, 21], -0.3, () => headphones(s));
      on([-8, 0, 13], 0, () => books(s, 34, 6));
      on([33, 0, 22], 0.2, () => globe(s));
      on([50, 0, 14], 0, () => pens(s, 9));
    });
  });
  for (const x of WINDOWS)
    against("south", x, SILL, () => {
      casements(hands, 9, WIDE / 2, HIGH);
      on([0, HIGH + 9, 1.4], 0, () => blind(s, WIDE + 14, 46));
    });
  against("south", 118, 150, () => framedPlans(s, 1, 4));
  against("south", 92, 104, () => socket(s));

  // West: the end of the first desk, and the corner to read in.
  against("west", (-85 - 64.5) / 2, 0, () => {
    desk(s, 20.5 / CM, 58, ["wall", "wall"]);
    on([0, 0, 28], 0.8, () => paperBin(s));
  });
  against("west", -66, 152, () => framedPlans(s, 3, 1));
  against("west", 2, 152, () => mapPoster(s));
  against("west", 53, 138, () => wallShelf(hands, 118, 5));
  against("west", 90, 0, () => stepladder(s));
  put([-104, Y0, 14], Math.PI / 2, () => rug(s, 170, 200));
  put([-116.2, Y0, 27], 2.3, () => armchair(s, MUSTARD));
  put([READING[0], Y0, READING[2]], 0.4, () => floorLamp(s));
  put([-122, Y0, -10], 0.4, () => {
    sideTable(s);
    on([0, 47.6, 0], 0, () => {
      on([-8, 0, 4], 0.6, () => espresso(s));
      on([7, 0, -3], 0.4, () => glasses(hands));
    });
  });
  put([-85, Y0, -66], 2.6, () => officeChair(s, TEAL));
  put([-48, Y0, -64], 0, () => paperBin(s));

  // The fan that blows one up the second climb.
  put([-88, up(86), 0.4], 2.24, () => {
    pole(hands, 20, 86, 0x26282b);
    s.group([0, 0, 0], [0.2, 0, 0], () =>
      hands.glass.group([0, 0, 0], [0.2, 0, 0], () =>
        fan(hands, 20, 0x26282b, TEAL),
      ),
    );
  });

  // The copier, whose road feeds paper up the first climb.
  put([4.6, Y0, 31.8], 0, () => copier(hands));

  // North: a wall of books with the road on top of it.
  against("north", -80.5, 0, () =>
    bookcase(hands, [78, 78, 78, 78], 212, 58, 3),
  );
  against("north", -154, 0, () => on([0, 0, 18], 0, () => rolls(s, 2)));
  s.group([0.2, Y0, 105], [0, 0.5, 0], () => bigPlant(s), CM * 0.72);
  against("north", 40.5, 0, () => on([0, 0, 47], 0, () => sofa(s, 108, OLIVE)));
  put([52, Y0, 75], 0.3, () => {
    footstool(s);
    on([0, 37.6, 0], 0.4, () => magazines(s, 3));
  });
  against("north", 40, 150, () => framedPlans(s, 1, 8));
  against("north", 74.2, 0, () => filingCabinet(s, 2, TEAL));
  against("north", 122, 158, () => wallShelf(hands, 160, 7));

  // The two desks in the north-east corner, which the big drop lands on.
  against("north", 122.5, 0, () => {
    desk(s, 77 / CM, 90, ["legs", "none"]);
    on([-77, DESK, 14], 0.8, () => tissueBox(s));
    on([-4, 0, 16], 0, () => boxFiles(s, 4));
    on([34, 0, 18], 0.1, () => bookPile(s, 7, 4));
  });
  put([94, up(DESK), 92.5], 0.8, () => deskLamp(s));
  against("east", 49.25, 0, () => {
    desk(s, 75.5 / CM, 102, ["legs", "drawers"]);
    on([0, DESK, 0], 0, () => {
      on([-6, 0, 91], Math.PI, () => keyboard(s));
      on([-44, 0, 91], Math.PI, () => mouse(s));
      on([74, 0, 91], 2.6, () => mug(s, MUSTARD));
      on([28, 0, 91], 2.8, () => notebook(s, CLAY));
      on([44, 0, 96], 0.4, () => eraser(s));
      on([54, 0, 92], 0, () => pencils(s, 5, 3));
      on([66, 0, 96], 0, () => sharpener(s));
    });
  });
  put([103, Y0, 74], 1.9, () => officeChair(s, CLAY));

  // East: the door, and what the two of them are working on.
  against("east", -79, 0, () => door(hands));
  against("east", -107, 118, () => socket(s, false));
  against("east", -79, 232, () => wallClock(hands));
  against("east", -16, 156, () => whiteboard(s));
  against("east", 56, 152, () => corkboard(s, 150, 96, 2));
  put([143.5, Y0, -109], 0.75, () => coatStand(s));

  // The table where they make models, with one under the last corner.
  put([116.2, Y0, -17], 0, () => {
    table(s, 72, 119);
    on([-29, DESK, 0], 0, () => {
      on([0, 0, 40], 1.4, () => pencils(s, 4, 6));
      on([0, 0, 12], 0, () => rubberBandBall(s));
      on([0, 0, -14], 1.6, () => tapeDispenser(hands));
      on([1, 0, -42], 1.5, () => stapler(s));
    });
  });
  put([72.7, Y0, 17.1], 0, () => {
    on([0, 0, -29], 0, () => planChest(s));
    on([0, 90, 0], 0.2, () => towerModel(s));
  });
  put([72, Y0, -44], 0.2, () => draughtingTable(s));
  put([86.5, Y0, -9], 1.2, () => officeChair(s, MUSTARD));
  // A low cabinet in the middle, among the climbs.
  put([14, Y0, -44], 0, () => {
    sideboard(s, 95, 62, 42);
    on([-20, 62, 21], 0.1, () => houseModel(s, 2));
    on([30, 62, 20], -0.3, () => camera(s));
  });
  put([74, Y0, 80], 1.57, () => boxes(s, 3));

  // The ceiling.
  for (const [x, z] of DOWNLIGHTS) put([x, Y1, z], 0, () => downlight(s));

  // The garden behind the windows, far enough out to leave the sun free. Its
  // ends come back towards the wall.
  const places = [
    [X0 - 200, Z0 - 31],
    [X0 - 100, Z0 - 110],
    [X1 + 100, Z0 - 110],
    [X1 + 200, Z0 - 31],
  ] as const;
  const [low, high] = [Y0 - 56, Y1 + 156];
  for (let i = 1; i < places.length; i++) {
    const [[a, c], [b, d]] = [places[i - 1]!, places[i]!];
    s.quad(
      [a, low, c],
      [b, low, d],
      [b, high, d],
      [a, high, c],
      [0, 0, 1],
      0xffffff,
      OUTSIDE,
    );
  }
}

/** Afternoon sun, low enough to reach across the room. */
const SUN: Sun = {
  toward: [-0.45, 0.42, -0.79],
  through: WINDOWS.flatMap((x) =>
    [-0.5, 0.5].flatMap((u) =>
      [0, 1].map((v): Point => [x + u * WIDE * CM, up(SILL + v * HIGH), Z0]),
    ),
  ),
};

/** The light in the room: windows, lamps, and what the floor gives back. */
export function daylight(): Daylight {
  const lamps: Lamp[] = [];
  const times = (color: Point, k: number) => color.map((v) => v * k) as Point;
  // The sky through each window.
  for (const x of WINDOWS)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        lamps.push({
          at: [
            x + ((i + 0.5) / 3 - 0.5) * WIDE * CM,
            up(SILL + ((j + 0.5) / 3) * HIGH),
            Z0 + 1.5,
          ],
          facing: [0, 0, 1],
          power: times([0.86, 0.96, 1.08], 560),
          beam: 1,
        });
  for (const [x, z] of DOWNLIGHTS)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + x;
      lamps.push({
        at: [x + Math.cos(a) * 1.5, Y1 - 0.8, z + Math.sin(a) * 1.5],
        facing: [0, -1, 0],
        power: times([1.12, 0.96, 0.76], 950),
        beam: 2.2,
      });
    }
  for (const side of [-1, 1])
    lamps.push({
      at: [READING[0], READING[1] + side * 9, READING[2]],
      facing: [0, side, 0],
      power: [420, 330, 210],
      beam: 1,
    });
  // Sunlight that the floor throws back up.
  for (const [x, z] of [
    [-42, -5],
    [36, -5],
    [20, 40],
    [100, 10],
  ] as const)
    lamps.push({
      at: [x, Y0 + 0.6, z],
      facing: [0, 1, 0],
      power: [1000, 740, 500],
      beam: 1,
    });
  return {
    low: ROOM.low,
    high: ROOM.high,
    floor: [0.34, 0.255, 0.175],
    walls: [0.49, 0.48, 0.44],
    ceiling: [0.62, 0.6, 0.57],
    clutter: [0.17, 0.165, 0.15],
    lamps,
    sun: SUN,
  };
}

/** The room as a mirror ball in its middle would show it. */
export const MIDDLE: Point = [-15, 50, -60];

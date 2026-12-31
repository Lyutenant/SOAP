import type { Room } from "@soap/track-schema";
import type { Flow, Sound } from "./audio";
import type { Obstacle } from "./race";

// What a room is called, and what the things on its road are called and sound
// like. How they look is in the room's plan, in `art`.

/** Something that a bar can hit, or that slows it down or carries it on. */
interface Thing {
  /** Finds its model in the plan. */
  name: string;
  word: string;
  sound: Sound;
  tip: string;
  /** Balls in a row across the road, of which the outer ones swing out by
   * turns. Other things move from side to side as a whole. */
  row?: true;
}
interface RoomText {
  title: string;
  /** What stands in the way, what moves across the road, what a bar sticks to
   * and what carries it on. Each list goes by turns along the lap. */
  standing: readonly Thing[];
  moving: readonly Thing[];
  spills: readonly Thing[];
  pads: readonly Thing[];
  /** What the pads sound like for as long as they carry a bar. */
  carrying: Flow;
  /** What takes a bar up the climbs, by turns too. */
  jets: readonly { flow: Flow; tip: string }[];
}

const AROUND = "Go round what's in the way";

export const rooms: Record<Room, RoomText> = {
  bathroom: {
    title: "Bathroom",
    standing: [
      { name: "duck", word: "Squeak!", sound: "squeak", tip: AROUND },
      { name: "brush", word: "Thud!", sound: "thud", tip: AROUND },
      { name: "cork", word: "Thud!", sound: "thud", tip: AROUND },
    ],
    moving: [{ name: "plug", word: "Clang!", sound: "clang", tip: AROUND }],
    pads: [
      {
        name: "tap",
        word: "Water boost!",
        sound: "splash",
        tip: "Steer into the water. It carries you on",
      },
    ],
    carrying: "water",
    spills: [
      {
        name: "paste",
        word: "Sticky!",
        sound: "squelch",
        tip: "Toothpaste is sticky. Go round it",
      },
    ],
    jets: [{ flow: "water", tip: "The water is fastest in the middle" }],
  },
  kitchen: {
    title: "Kitchen",
    standing: [],
    moving: [
      { name: "orange", word: "Thud!", sound: "thud", tip: AROUND },
      { name: "ladle", word: "Clang!", sound: "clang", tip: AROUND },
    ],
    pads: [
      {
        name: "tap",
        word: "Water boost!",
        sound: "splash",
        tip: "Steer into the water. It carries you on",
      },
      {
        name: "butter",
        word: "Butter boost!",
        sound: "splash",
        tip: "Steer into the melted butter. It carries you on",
      },
    ],
    carrying: "water",
    spills: [
      {
        name: "honey",
        word: "Sticky!",
        sound: "squelch",
        tip: "Honey is sticky. Go round it",
      },
    ],
    jets: [{ flow: "steam", tip: "The steam is fastest in the middle" }],
  },
  office: {
    title: "Office",
    standing: [],
    moving: [
      {
        name: "cradle",
        word: "Clack!",
        sound: "clack",
        tip: "Pass the cradle where the ball isn't swinging",
        row: true,
      },
    ],
    pads: [
      {
        name: "rollers",
        word: "Paper feed!",
        sound: "whirr",
        tip: "Steer onto the rollers. They carry you on",
      },
    ],
    carrying: "rollers",
    spills: [
      {
        name: "coffee",
        word: "Coffee!",
        sound: "squelch",
        tip: "Spilled coffee drags. Go round it",
      },
      {
        name: "tape",
        word: "Sticky!",
        sound: "rip",
        tip: "The tape lies sticky side up. Go round it",
      },
    ],
    jets: [
      { flow: "rollers", tip: "The printer is fastest in the middle" },
      { flow: "wind", tip: "The wind is fastest in the middle" },
    ],
  },
};

/** What something on the road is in this room. */
export function thingOf(
  room: Room,
  obstacle: Obstacle,
  features: readonly Obstacle[],
) {
  const { standing, moving, spills, pads } = rooms[room];
  const { kind } = obstacle;
  const things = { sweep: moving, sticky: spills, pad: pads }[kind as string];
  const same = features.filter((f) => f.kind === kind);
  const turn = same.indexOf(obstacle);
  return (things ?? standing)[turn % (things ?? standing).length]!;
}

/** What takes a bar up this climb, counted along the lap. */
export function jetOf(room: Room, climb: number) {
  const { jets } = rooms[room];
  return jets[climb % jets.length]!;
}

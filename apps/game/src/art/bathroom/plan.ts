import type { Plan } from "../kit/plan";
import { pour } from "../kit/pour";
import { TILE } from "../kit/surface";
import { paste } from "./paste";
import { DROP, eyelet, plug } from "./plug";
import { nailBrush, rubberDuck, stopper } from "./props";
import { daylight, furnish, GLASS, MIDDLE, shell } from "./room";
import { tap } from "./tap";

const CHROME = 0xcfd2d4,
  BRASS = 0xb8925a,
  COPPER = 0xb87455,
  STEEL = 0x9da1a3,
  BLACK = 0x232324;

export const bathroom: Plan = {
  light: daylight(),
  sunshine: [5.6, 4.6, 3.3],
  sky: [0.9, 0.9, 0.88],
  shell,
  furnish,
  middle: MIDDLE,
  mirror: GLASS,
  sections: [
    {
      road: "marble",
      paint: 0xf0eeea,
      metal: CHROME,
      rough: 0.08,
      curb: [0x6d6f72, 0xf0eeea],
    },
    {
      road: "zellige",
      paint: 0x3c9c90,
      metal: BRASS,
      rough: 0.2,
      curb: [0x2f7a71, 0xece6d8],
    },
    {
      road: "oak",
      paint: 0xc89662,
      metal: BLACK,
      rough: 0.4,
      curb: [0x6b4630, 0xd9bb90],
    },
    {
      road: "slate",
      paint: 0x66696d,
      metal: STEEL,
      rough: 0.28,
      curb: [0x3f4245, 0xa9acae],
    },
    {
      road: "terrazzo",
      paint: 0xe9e1d3,
      metal: COPPER,
      rough: 0.2,
      curb: [0xa85f43, 0xf0e8da],
    },
    {
      road: "mosaic",
      paint: 0x4a86c4,
      metal: CHROME,
      rough: 0.08,
      curb: [0x35598a, 0xe9edef],
    },
    {
      road: "limestone",
      paint: 0xdccbab,
      metal: STEEL,
      rough: 0.28,
      curb: [0x86724f, 0xf0e6d0],
    },
    {
      road: "verde",
      paint: 0x3a6b53,
      metal: BRASS,
      rough: 0.2,
      curb: [0x2f5a45, 0xe8e3d4],
    },
  ],
  troughs: [
    {
      road: "steel",
      paint: 0x9da1a3,
      metal: CHROME,
      rough: 0.12,
      curb: [0x6f7476, 0xc4c8ca],
    },
  ],
  under: { paint: 0xdedad0, look: TILE + 0.42 },
  // Steam from the bath.
  haze: { color: [0.62, 0.63, 0.63], density: 0.00125 },
  pads: {
    tap: (road, ride, pad) => pour(road, ride, pad, (side) => tap(road, side)),
  },
  spills: {
    paste: (road, ride, { at, home }, seed) =>
      paste(road, ride, at, home, seed),
  },
  standing: { duck: rubberDuck, brush: nailBrush, cork: stopper },
  moving: { plug: { draw: plug, hook: eyelet, drop: DROP } },
};

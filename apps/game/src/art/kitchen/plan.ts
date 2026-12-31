import type { Plan } from "../kit/plan";
import { pour } from "../kit/pour";
import { TILE } from "../kit/surface";
import { board } from "./board";
import { butter } from "./butter";
import { honey } from "./honey";
import { DROP, hook, ladle } from "./ladle";
import { orange, RADIUS } from "./orange";
import { daylight, furnish, MIDDLE, shell } from "./room";
import { tap } from "./tap";

const CHROME = 0xcfd2d4,
  BRASS = 0xb8925a,
  STEEL = 0x9da1a3,
  BLACK = 0x232324;

export const kitchen: Plan = {
  light: daylight(),
  sunshine: [5.6, 4.6, 3.3],
  sky: [0.9, 0.9, 0.88],
  shell,
  furnish,
  middle: MIDDLE,
  sections: [
    {
      road: "marble",
      paint: 0x34373a,
      metal: CHROME,
      rough: 0.08,
      curb: [0x2a2c2f, 0xe9e6df],
    },
    {
      road: "zellige",
      paint: 0x2f6288,
      metal: BRASS,
      rough: 0.2,
      curb: [0x274e6c, 0xece6d8],
    },
    {
      road: "terrazzo",
      paint: 0xb9c7b4,
      metal: STEEL,
      rough: 0.28,
      curb: [0x5f7763, 0xeef0e6],
    },
    {
      road: "slate",
      paint: 0x59666b,
      metal: BLACK,
      rough: 0.4,
      curb: [0x384247, 0xa9b2b4],
    },
    {
      road: "butcher",
      paint: 0xc68f58,
      metal: BLACK,
      rough: 0.4,
      curb: [0x6f4a2c, 0xe3c49a],
    },
    {
      road: "mosaic",
      paint: 0xd9a93c,
      metal: CHROME,
      rough: 0.08,
      curb: [0x8d6a1f, 0xf3ead2],
    },
    {
      road: "zellige",
      paint: 0xb2603c,
      metal: BRASS,
      rough: 0.2,
      curb: [0x7d3d24, 0xf0e4d4],
    },
    {
      road: "oak",
      paint: 0x74492d,
      metal: STEEL,
      rough: 0.28,
      curb: [0x3f2717, 0xd9bb90],
    },
  ],
  // Dark, so that the steam stands out.
  troughs: [
    {
      road: "slate",
      paint: 0x2e3336,
      metal: CHROME,
      rough: 0.12,
      curb: [0x2a2c2f, 0xc4c8ca],
    },
  ],
  under: { paint: 0xe2d9c6, look: TILE + 0.42 },
  // Steam from the kettles.
  haze: { color: [0.62, 0.62, 0.61], density: 0.001 },
  pads: {
    tap: (road, ride, pad) => pour(road, ride, pad, (side) => tap(road, side)),
    butter,
  },
  ramp: board,
  spills: {
    honey: (road, ride, { at, home }, seed) =>
      honey(road, ride, at, home, seed),
  },
  standing: {},
  moving: {
    orange: { draw: orange, radius: RADIUS },
    ladle: { draw: ladle, hook, drop: DROP },
  },
};

import type { Plan } from "../kit/plan";
import { WOOD } from "../kit/surface";
import { coffee } from "./coffee";
import { cradle } from "./cradle";
import { rollers } from "./rollers";
import { daylight, furnish, MIDDLE, shell } from "./room";
import { ruler } from "./ruler";
import { tape } from "./tape";

const CHROME = 0xcfd2d4,
  BRASS = 0xb8925a,
  STEEL = 0x9da1a3,
  BLACK = 0x232324;

export const office: Plan = {
  light: daylight(),
  sunshine: [5.6, 4.6, 3.3],
  sky: [0.9, 0.9, 0.88],
  shell,
  furnish,
  middle: MIDDLE,
  sections: [
    {
      road: "mat",
      paint: 0x274a3b,
      metal: STEEL,
      rough: 0.28,
      curb: [0x1a3329, 0xe6e8dc],
    },
    {
      road: "oak",
      paint: 0x94613c,
      metal: BRASS,
      rough: 0.2,
      curb: [0x3a2417, 0xdcbf97],
    },
    {
      road: "keys",
      paint: 0xd9d7d0,
      metal: BLACK,
      rough: 0.4,
      curb: [0x3b3e42, 0xe9e8e4],
    },
    {
      road: "cork",
      paint: 0x8f6540,
      metal: STEEL,
      rough: 0.28,
      curb: [0x4d331f, 0xe8d2ae],
    },
    {
      road: "blueprint",
      paint: 0x2f5f9e,
      metal: CHROME,
      rough: 0.08,
      curb: [0x234877, 0xe6ebf0],
    },
    {
      road: "leather",
      paint: 0x7a3a2a,
      metal: BRASS,
      rough: 0.2,
      curb: [0x4a2219, 0xe4cdb0],
    },
    {
      road: "slate",
      paint: 0x59666b,
      metal: BLACK,
      rough: 0.4,
      curb: [0x384247, 0xa9b2b4],
    },
    {
      road: "terrazzo",
      paint: 0x726b60,
      metal: CHROME,
      rough: 0.08,
      curb: [0x67615a, 0xf2efe8],
    },
  ],
  troughs: [
    // The paper feed of the printer.
    {
      road: "rollers",
      paint: 0x3c3f43,
      metal: CHROME,
      rough: 0.12,
      curb: [0x2a2c2f, 0xc4c8ca],
    },
    // Dark, so that the wind shows.
    {
      road: "leather",
      paint: 0x26303a,
      metal: CHROME,
      rough: 0.12,
      curb: [0x20262c, 0xc4c8ca],
    },
  ],
  // Bent plywood.
  under: { paint: 0xb58d5f, look: WOOD + 0.1 },
  haze: { color: [0.62, 0.62, 0.6], density: 0.0009 },
  pads: { rollers },
  ramp: ruler,
  spills: { coffee, tape },
  standing: {},
  moving: { cradle },
};

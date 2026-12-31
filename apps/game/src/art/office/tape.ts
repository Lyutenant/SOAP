import type { Ride } from "@soap/physics";
import type { Obstacle } from "../../arcade/race";
import { Lay } from "../kit/lay";
import { SOAP } from "../kit/surface";
import { seedRandom, type Point, type Sculpt } from "../sculpt";

const AMBER = 0xf6d27a,
  BACK = 0xc98f35;
/** It lets light in, as soap does, and shines like it. */
const GLOSS = SOAP + 0.1;
/** Half its width, and how far its ends curl up. */
const HALF = 0.62;
const CURL = 0.5;
const STEPS = 30;

/** Strips of sticky tape that lie criss-cross with their sticky side up. */
export function tape(
  s: Sculpt,
  ride: Ride,
  { at, home }: Obstacle,
  seed: number,
) {
  const rand = seedRandom(seed * 4099 + 71);
  for (let i = 0; i < 4; i++) rand();
  const lay = new Lay(ride, at);
  const mirror = rand() < 0.5 ? -1 : 1;
  // The middle of each strip, half its length and the way it lies.
  for (const [i, [x, z, half, angle]] of (
    [
      [-1.5, -0.2, 3.7, 0.12],
      [1.45, 0.3, 3.6, -0.16],
      [0.1, -2.1, 2.5, 1.32],
      [-0.1, 1.9, 2.5, 1.86],
      [0, 0, 3.5, -0.62],
    ] as const
  ).entries()) {
    const lean = mirror * (angle + (rand() - 0.5) * 0.12);
    const [across, along] = [Math.sin(lean), Math.cos(lean)];
    const flat = 0.035 + i * 0.022;
    const waves = rand() * 6;
    /** Runs flat over the road, and rolls up at both ends. */
    const middle = (t: number) => {
      const run = (2 * t - 1) * half,
        end = half - CURL * 2.6;
      const past = Math.max(0, Math.abs(run) - end) / CURL;
      return [
        Math.sign(run) * Math.min(Math.abs(run), end) +
          Math.sign(run) * Math.sin(past) * CURL,
        flat + (1 - Math.cos(past)) * CURL + 0.02 * Math.sin(t * 17 + waves),
        Math.sign(run) * past,
      ] as const;
    };
    for (const [face, paint] of [
      [1, AMBER],
      [-1, BACK],
    ] as const) {
      const first = s.size;
      for (let k = 0; k <= STEPS; k++) {
        // More steps at the ends, where it bends.
        const t = (1 - Math.cos((Math.PI * k) / STEPS)) / 2;
        const [run, high, turn] = middle(t);
        const up: Point = [
          -Math.sin(turn) * across * face,
          Math.cos(turn) * face,
          -Math.sin(turn) * along * face,
        ];
        for (const side of [-1, 1]) {
          const px = home + mirror * x + across * run + along * side * HALF,
            pz = z + along * run - across * side * HALF;
          s.vertex(
            lay.at(px, high - (face < 0 ? 0.012 : 0), pz),
            lay.way(up, pz),
            paint,
            GLOSS,
          );
        }
        const n = first + 2 * k;
        if (k) s.join(n - 2, n - 1, n + 1, n);
      }
    }
  }
}

import type { Ride } from "@soap/physics";
import { puddle } from "../kit/puddle";
import { rgb, seedRandom, TAU, type Sculpt } from "../sculpt";
import type { Obstacle } from "../../arcade/race";
import { Lay } from "../kit/lay";

/** Coffee with milk, so that it shows on a dark road too. */
const THIN = rgb(0xc99a62),
  THICK = rgb(0x4f2a12),
  FROTH = rgb(0xe6cfa8);
const WET = 0.05;
const POOL = 0.17;
/** The ring that the mug left. */
const MUG = 1.75;

/** Spilled coffee, with some of its froth and the ring of the mug. */
export function coffee(
  s: Sculpt,
  ride: Ride,
  { at, home }: Obstacle,
  seed: number,
) {
  const rand = seedRandom(seed * 7919 + 13);
  for (let i = 0; i < 4; i++) rand();
  const between = (a: number, b: number) => a + (b - a) * rand();
  const [a, b, c] = [rand() * TAU, rand() * TAU, rand() * TAU];
  puddle(s, ride, at, {
    from: -4.1,
    to: 4.1,
    middle: (t) => home + 0.3 * Math.sin(t * 6 + c),
    // Thin as it is, it runs out into tongues.
    half: (t) => {
      const round = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4));
      return (
        round *
        (2.35 +
          0.3 * Math.sin(t * 8 + a) +
          0.2 * Math.sin(t * 19 + b) +
          0.1 * Math.sin(t * 43 + c))
      );
    },
    high: (u, t) => POOL * (0.9 + 0.1 * Math.sin(t * 9 + u * 4)),
    paints: [THIN, THICK],
    deep: POOL * 1.15,
    finish: WET,
  });
  // Froth floats in it, in a swirl.
  const lay = new Lay(ride, at);
  const turn = rand() < 0.5 ? -1 : 1;
  for (const start of [0, TAU / 2]) {
    const path = Array.from({ length: 30 }, (_, i) => {
      const t = i / 29,
        angle = start + a + turn * t * 4.4,
        r = 0.25 + 1.45 * t;
      return lay.at(
        home + Math.cos(angle) * r,
        POOL - 0.09,
        Math.sin(angle) * r * 1.35,
      );
    });
    s.tube(
      path,
      path.map((_, i) => 0.03 + 0.13 * Math.sin((Math.PI * i) / 29)),
      FROTH,
      0.5,
      8,
    );
  }
  // Where the mug stood before it fell, half in the pool.
  const [x, z] = [home + turn * between(1.5, 1.9), between(-3.4, -2.6)];
  s.tube(
    Array.from({ length: 41 }, (_, i) => {
      const angle = (i / 40) * TAU;
      return lay.at(
        x + Math.cos(angle) * MUG * 0.5,
        -0.02,
        z + Math.sin(angle) * MUG * 0.5,
      );
    }),
    0.075,
    THIN,
    WET,
    6,
  );
  for (const [dx, dz] of [
    [-2.35, 3.4],
    [2.4, 2.9],
    [-2.5, -1.9],
    [2.45, -0.4],
  ] as const) {
    const size = between(0.14, 0.34);
    puddle(s, ride, at + dz, {
      from: -size * 1.3,
      to: size * 1.3,
      middle: () => home + dx,
      half: (t) => size * 2 * Math.sqrt(Math.max(0, t * (1 - t))),
      high: () => size * 0.4,
      paints: [THIN, THICK],
      deep: POOL,
      finish: WET,
    });
  }
}

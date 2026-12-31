import { frame, type Ride } from "@soap/physics";
import { SOAP } from "../kit/surface";
import { rgb, seedRandom, TAU, type Point, type Sculpt } from "../sculpt";
import { puddle } from "../kit/puddle";

/** Honey lets light in, as soap does. */
const FINISH = SOAP + 0.1;
const THIN = rgb(0xf2ab2c);
const THICK = rgb(0xb65f08);
/** How high the pool is, and how thick a thread of honey. */
const POOL = 0.34;
const THREAD = 0.17;

/** Spilled honey, with the last coils of the thread that it was poured in still
 * lying on top. Its middle is at `at` and `offset`. */
export function honey(
  s: Sculpt,
  ride: Ride,
  at: number,
  offset: number,
  seed: number,
) {
  const rand = seedRandom(seed * 6007 + 29);
  for (let i = 0; i < 4; i++) rand();
  const between = (a: number, b: number) => a + (b - a) * rand();
  const [a, b, c] = [rand() * TAU, rand() * TAU, rand() * TAU];
  const runs = between(0.14, 0.26) * (rand() < 0.5 ? -1 : 1);
  puddle(s, ride, at, {
    from: -3.9,
    to: 3.8,
    middle: (t) => offset + runs * Math.sin(t * 5 + c),
    // It ran further in some places than in others.
    half: (t) => {
      const round = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 4));
      return (
        round * (2.35 + 0.28 * Math.sin(t * 9 + a) + 0.2 * Math.sin(t * 17 + b))
      );
    },
    high: (u, t) =>
      POOL * (0.8 + 0.2 * Math.cos(u * 2) + 0.12 * Math.sin(t * 11 + u * 3)),
    paints: [THIN, THICK],
    deep: POOL * 1.1,
    finish: FINISH,
  });

  // The thread lay down in loops as the jar moved over the road.
  const f = frame();
  const LOOPS = 7,
    STEPS = 26;
  const path: Point[] = [],
    wide: number[] = [];
  const turn = rand() < 0.5 ? -1 : 1;
  for (let i = 0; i <= LOOPS * STEPS; i++) {
    const share = i / (LOOPS * STEPS),
      angle = share * LOOPS * TAU;
    const reach = 0.85 + 0.45 * Math.sin(share * 23 + b);
    const x = turn * Math.sin(angle) * reach + 0.7 * Math.sin(share * 8 + a),
      z = -2.5 + 5 * share + 0.75 * Math.cos(angle) * reach;
    ride.path.sample(at + z, f, offset + x);
    // Loops sink into the pool, and lie on the one before.
    const high = POOL - 0.03 + 0.09 * Math.sin(angle * 0.5 + c);
    path.push(f.at.map((v, k) => v + f.up[k]! * high) as Point);
    const end = Math.min(1, share * 40, (1 - share) * 40);
    wide.push(Math.max(0.02, THREAD * Math.sqrt(end)));
  }
  s.tube(path, wide, rgb(0xd98216), FINISH, 8);

  // Drops that fell beside it.
  for (const [x, z] of [
    [-2.4, -3.3],
    [2.3, -2.9],
    [2.45, 2.7],
    [-2.2, 3.2],
  ] as const) {
    const size = between(0.18, 0.36);
    puddle(s, ride, at + z, {
      from: -size * 1.3,
      to: size * 1.3,
      middle: () => offset + x,
      half: (t) => size * 2 * Math.sqrt(Math.max(0, t * (1 - t))),
      high: () => size * 0.55,
      paints: [THIN, THICK],
      deep: POOL,
      finish: FINISH,
    });
  }
}

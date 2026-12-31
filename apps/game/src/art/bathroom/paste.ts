import { frame, type Ride } from "@soap/physics";
import { rgb, seedRandom, TAU, type Point, type Sculpt } from "../sculpt";

const WHITE = rgb(0xe9ecea);
const GEL = rgb(0x3fc4be);
const RED = rgb(0xc8262b);
/** Colors across a ribbon, from one foot over the top to the other, and how
 * wide each is. */
type Stripes = [Point, number][];
const RIBBON: Stripes = [
  [WHITE, 1.4],
  [GEL, 1.6],
  [WHITE, 1.1],
  [RED, 0.8],
  [WHITE, 1.2],
  [GEL, 1.1],
  [WHITE, 1.2],
  [RED, 0.8],
  [WHITE, 1.1],
  [GEL, 1.6],
  [WHITE, 1.4],
];
const DAB = [WHITE, WHITE, GEL, WHITE, WHITE, WHITE].map(
  (color): [Point, number] => [color, 1],
);
/** What is left of a color in a crease. The baked light is too coarse to shade
 * one. */
const CREASE: Point = [0.6, 0.69, 0.71];
/** Wetter than glaze. It glints more sharply than the finish of soap. */
const WET = 0.05;
/** Paste ends this far below the road, so that no gap shows under its edge. */
const SUNK = 0.05;

/** A place along a ribbon: its middle, half its width, its height, and how far
 * its stripes have run together, from 0 to 1. */
interface Place {
  x: number;
  z: number;
  half: number;
  high: number;
  mixed: number;
}

const mix = (a: Point, b: Point, t: number) =>
  a.map((v, j) => v + (b[j]! - v) * t) as Point;
const minus = (a: Point, b: Point) => a.map((v, j) => v - b[j]!) as Point;
/** 0 at both ends of a line of points and 1 along its middle. */
const round = (i: number, steps: number, power: number) =>
  Math.max(0, Math.sin((Math.PI * i) / steps)) ** power;

/** A smear of striped toothpaste, squeezed out in folds and dragged along the
 * road. Its middle is at `at` and `offset`. */
export function paste(
  s: Sculpt,
  ride: Ride,
  at: number,
  offset: number,
  seed: number,
) {
  const rand = seedRandom(seed * 7919 + 17);
  for (let i = 0; i < 4; i++) rand();
  const between = (a: number, b: number) => a + (b - a) * rand();
  const f = frame();
  const { up } = ride.path.sample(at, frame(), offset);
  const lean = between(-0.05, 0.05);
  // Something was pulled through it here, which bent and flattened the folds.
  const lane = between(0.5, 1) * (rand() < 0.5 ? -1 : 1);
  const pulled = (x: number) => Math.exp(-(((x - lane) / 0.75) ** 2));
  const onRoad = (x: number, high: number, z: number): Point => {
    const pull = pulled(x);
    ride.path.sample(at + z + 0.9 * pull, f, offset + x + lean * z);
    const y = high * (1 - 0.5 * pull) - SUNK;
    return f.at.map((v, j) => v + f.up[j]! * y) as Point;
  };

  /** Joins rows of points. Each stripe has both its edges to itself, which
   * keeps them sharp. `light` is 0 in a crease. */
  const skin = (
    rows: Point[][],
    stripes: Point[],
    mixed: (i: number) => number,
    light: (i: number, c: number) => number,
  ) => {
    const first = s.size,
      wide = 2 * stripes.length;
    rows.forEach((row, i) => {
      const before = rows[i - 1] ?? row,
        after = rows[i + 1] ?? row;
      for (let k = 0; k < wide; k++) {
        const c = (k + 1) >> 1,
          own = stripes[k >> 1]!,
          beside = stripes[(k >> 1) + (k & 1 ? 1 : -1)] ?? own;
        const u = minus(after[c]!, before[c]!),
          v = minus(row[c + 1] ?? row[c]!, row[c - 1] ?? row[c]!);
        const n: Point = [
          u[1] * v[2] - u[2] * v[1],
          u[2] * v[0] - u[0] * v[2],
          u[0] * v[1] - u[1] * v[0],
        ];
        // The inside of a tight bend folds over, and would be lit from below.
        const over = n.reduce((sum, a, j) => sum + a * up[j]!, 0) < 0;
        const run = mixed(i),
          lit = light(i, c);
        const color = mix(mix(own, beside, run / 2), WHITE, run / 2);
        s.vertex(
          row[c]!,
          over ? minus([0, 0, 0], n) : n,
          color.map((v, j) => v * (CREASE[j]! * (1 - lit) + lit)) as Point,
          WET,
        );
        const here = first + i * wide + k;
        if (i && k & 1) s.join(here - wide - 1, here - wide, here, here - 1);
      }
    });
  };

  /** Lays a round ribbon along a line of places. */
  const lay = (line: Place[], stripes: Stripes) => {
    const total = stripes.reduce((sum, [, w]) => sum + w, 0);
    const turns = [0];
    for (const [, w] of stripes)
      turns.push(turns.at(-1)! + (w / total) * Math.PI);
    const waver = rand() * TAU;
    skin(
      line.map((p, i) => {
        const a = line[i - 1] ?? p,
          b = line[i + 1] ?? p;
        const dx = b.x - a.x,
          dz = b.z - a.z,
          long = Math.hypot(dx, dz);
        // It twists a little, so its stripes wander over the top.
        const twist = 0.3 * Math.sin(i * 0.13 + waver);
        return turns.map((even) => {
          const turn = even + twist * Math.sin(even);
          const side = -Math.cos(turn) * p.half;
          return onRoad(
            p.x + (dz / long) * side,
            p.high * Math.max(0, Math.sin(turn)) ** 0.75,
            p.z - (dx / long) * side,
          );
        });
      }),
      stripes.map(([color]) => color),
      (i) => line[i]!.mixed,
      (_, c) => round(turns[c]!, Math.PI, 0.7),
    );
  };

  // What was dragged off lies in a thin film with a thick, ragged lip. Its
  // color fades out of the folds.
  const COLUMNS = 30,
    ROWS = 12;
  const wave = rand() * TAU;
  let band = Math.floor(rand() * RIBBON.length);
  const film = Array.from({ length: COLUMNS + 1 }, (_, c) => {
    const u = (c / COLUMNS) * 2 - 1,
      short = 1.3 * u ** 4;
    return {
      x: u * 2.25,
      from:
        -3.4 + 0.5 * Math.sin(c * 0.75 + wave) + between(-0.16, 0.16) + short,
      to: 2.6 + 0.4 * Math.sin(c * 0.7 - wave) + between(-0.2, 0.2) - short,
      high: c % COLUMNS ? between(0.13, 0.23) : 0,
    };
  });
  skin(
    Array.from({ length: ROWS + 1 }, (_, i) =>
      film.map(({ x, from, to, high }) =>
        onRoad(
          x,
          high * round(i, ROWS, 0.35),
          from + ((to - from) * (1 - Math.cos((Math.PI * i) / ROWS))) / 2,
        ),
      ),
    ),
    Array.from({ length: COLUMNS }, () => {
      const [color] = RIBBON[band % RIBBON.length]!;
      if (color === RED || rand() < 0.6) band++;
      return color;
    }),
    (i) => 1 - 0.4 * Math.min(1, (2 * i) / ROWS),
    (_, c) => film[c]!.high / 0.23,
  );

  // The folds that kept their shape. The first was half flattened.
  const PASSES = 5,
    STEPS = 20;
  const swing = rand() * TAU,
    turned = rand() < 0.5 ? -1 : 1;
  lay(
    Array.from({ length: PASSES * STEPS + 1 }, (_, i) => {
      const share = i / (PASSES * STEPS),
        even = share * PASSES * Math.PI;
      // More points go to the bends.
      const t = even + 0.22 * Math.sin(2 * even);
      const wide =
        1.68 + 0.2 * Math.sin(t * 0.8 + swing) + 0.15 * Math.sin(t * 1.9);
      const end = Math.max(0, 1 - share / 0.03, 1 - (1 - share) / 0.05);
      const w = Math.max(0.03, Math.sqrt(1 - end * end));
      const flat = Math.max(0, 1 - share * 3.5);
      const lump = Math.sin(i + swing) * Math.sin(i * 0.4);
      const x = turned * wide * Math.sin(t);
      return {
        x,
        z:
          -2.15 +
          (t / Math.PI) * 0.97 -
          0.31 * Math.sin(2 * t) +
          0.12 * Math.sin(t * 1.3 + swing),
        half: (0.41 + 0.02 * lump + 0.04 * flat) * w,
        high: (0.46 + 0.03 * lump - 0.16 * flat) * w,
        mixed: 0.15 + 0.5 * pulled(x),
      };
    }),
    RIBBON,
  );

  // Dabs that landed beside it.
  const LONG = 7;
  for (const [x, z] of [
    [-2.1, -3.1],
    [2.2, -1.9],
    [0.7, -3.7],
    [-2.2, 1.8],
    [1.7, -3.2],
  ] as const) {
    const size = between(0.13, 0.26),
      reach = size * between(1.2, 2),
      turn = between(0.9, 2.2);
    lay(
      Array.from({ length: LONG + 1 }, (_, i) => {
        const w = Math.max(0.03, round(i, LONG, 1)),
          along = -Math.cos((Math.PI * i) / LONG) * reach;
        return {
          x: x + Math.cos(turn) * along,
          z: z + Math.sin(turn) * along,
          half: size * w * (1 - (0.5 * i) / LONG),
          high: size * w * 0.8,
          mixed: 1,
        };
      }),
      DAB,
    );
  }
}

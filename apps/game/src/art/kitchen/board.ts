import { frame, RAMP_HEIGHT, type Ride } from "@soap/physics";
import { RAMP_LENGTH, RAMP_LIP, type Obstacle } from "../../arcade/race";
import { CLOTH, WOOD } from "../kit/surface";
import { seedRandom, type Paint, type Point, type Sculpt } from "../sculpt";

const OAK = 0xb98550;
/** Grain along Z. */
const ALONG = WOOD + 0.3;
const LINEN = 0xe9e4d8,
  STRIPE = 0xb23a32;
/** How thick the board is, and how far it's cut away round its corners. */
const THICK = 0.72;
const CORNER = 1.5;
/** The hole to hang it from. */
const HOLE = { across: 1.15, from: 1, to: 1.9 };
/** Rows of the board, in units from where a bar gets on it. */
const STEPS = 28;

/** A chopping board with its far end up on a rolled tea towel. Its top is where
 * the physics lifts a bar. */
export function board(s: Sculpt, ride: Ride, ramp: Obstacle) {
  const { at, home, halfWidth } = ramp;
  const f = frame();
  const start = at - RAMP_LIP - RAMP_LENGTH;
  /** A point `z` along the board, `x` across it and `y` above its top. */
  const on = (x: number, y: number, z: number): Point => {
    ride.path.sample(start + z, f, home + x);
    const high = RAMP_HEIGHT * (z / RAMP_LENGTH) + y;
    return f.at.map((v, k) => v + f.up[k]! * high) as Point;
  };
  const half = (z: number) => {
    const end = Math.min(z, RAMP_LENGTH - z);
    if (end >= CORNER) return halfWidth;
    return halfWidth - CORNER + Math.sqrt(CORNER ** 2 - (CORNER - end) ** 2);
  };
  const rows = Array.from(
    { length: STEPS + 1 },
    (_, i) => ((1 - Math.cos((Math.PI * i) / STEPS)) / 2) * RAMP_LENGTH,
  );
  /** Joins two lines of points along the board. */
  const strip = (
    a: (z: number) => Point,
    b: (z: number) => Point,
    normal: Point,
    paint: Paint = OAK,
  ) => {
    const first = s.size;
    rows.forEach((z, i) => {
      const n = (side: Point) =>
        side.map(
          (_, k) =>
            f.right[k]! * normal[0] +
            f.up[k]! * normal[1] +
            f.forward[k]! * normal[2],
        ) as Point;
      const [p, q] = [a(z), b(z)];
      s.vertex(p, n(p), paint, ALONG, 0, z);
      s.vertex(q, n(q), paint, ALONG, 1, z);
      const k = first + i * 2;
      if (i) s.join(k - 2, k - 1, k + 1, k);
    });
  };
  const BEVEL = 0.14;
  for (const [y, up] of [
    [0, 1],
    [-THICK, -1],
  ] as const)
    for (let j = 0; j < 4; j++) {
      const edge = (k: number) => (z: number) =>
        on((k / 2 - 1) * (half(z) - BEVEL), y, z);
      strip(edge(j), edge(j + 1), [0, up, 0]);
    }
  for (const side of [-1, 1]) {
    const out = (cut: number, y: number) => (z: number) =>
      on(side * (half(z) - cut), y, z);
    strip(out(BEVEL, 0), out(0, -BEVEL), [side * 0.7, 0.7, 0]);
    strip(out(0, -BEVEL), out(0, BEVEL - THICK), [side, 0, 0]);
    strip(out(0, BEVEL - THICK), out(BEVEL, -THICK), [side * 0.7, -0.7, 0]);
  }
  // The straight part of both ends.
  for (const [z, ahead] of [
    [0, -1],
    [RAMP_LENGTH, 1],
  ] as const) {
    const x = halfWidth - CORNER;
    const corners = [on(-x, 0, z), on(x, 0, z), on(x, -THICK, z)];
    const n = f.forward.map((v) => v * ahead) as Point;
    s.quad(
      corners[0]!,
      corners[1]!,
      corners[2]!,
      on(-x, -THICK, z),
      n,
      OAK,
      ALONG,
    );
  }
  // A dark, rounded slot through its near end looks like the hole.
  const slot = Array.from({ length: 25 }, (_, i): Point => {
    const a = (i / 24) * Math.PI * 2;
    const r = (HOLE.to - HOLE.from) / 2;
    return on(
      Math.sign(Math.cos(a)) * (HOLE.across - r) + Math.cos(a) * r,
      0.015,
      (HOLE.from + HOLE.to) / 2 + Math.sin(a) * r,
    );
  });
  const middle = s.size;
  s.vertex(
    on(0, 0.015, (HOLE.from + HOLE.to) / 2),
    [...f.up] as Point,
    0x24180f,
    0.8,
  );
  for (const p of slot) s.vertex(p, [...f.up] as Point, 0x24180f, 0.8);
  for (let i = 1; i < slot.length; i++)
    s.join(middle, middle + i, middle + i + 1, middle);

  // The towel under its far end, rolled up, with its ends hanging loose.
  const rand = seedRandom(Math.round(at));
  const WIDE = halfWidth + 1.1,
    ROLL = (RAMP_HEIGHT - THICK) / 2 + 0.16;
  const COLUMNS = 40;
  for (let i = 0; i < COLUMNS; i++) {
    const [a, b] = [i, i + 1].map((k) => -WIDE + (2 * WIDE * k) / COLUMNS);
    const striped = i === 3 || i === 5 || i === 34 || i === 36;
    const thick = (x: number) =>
      ROLL * (1 + 0.05 * Math.sin(x * 2.1) + 0.04 * Math.sin(x * 5.3));
    const spot = (x: number): Point => {
      ride.path.sample(
        start + RAMP_LENGTH - 1.25 + 0.08 * Math.sin(x),
        f,
        home + x,
      );
      return f.at.map((v, k) => v + f.up[k]! * thick(x)) as Point;
    };
    s.tube(
      [spot(a!), spot(b!)],
      [thick(a!), thick(b!)],
      striped ? STRIPE : LINEN,
      CLOTH + 0.9,
      14,
    );
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2,
        r = ROLL * 0.72;
      const from = start + RAMP_LENGTH - 1.25 + Math.cos(a) * r;
      const tip = (x: number, y: number): Point => {
        ride.path.sample(from, f, home + side * x);
        return f.at.map((v, k) => v + f.up[k]! * y) as Point;
      };
      const y = ROLL + Math.sin(a) * r;
      s.tube(
        [tip(WIDE - 0.1, y), tip(WIDE + 0.3 + 0.25 * rand(), y * 0.8 + 0.05)],
        [0.09, 0.05],
        LINEN,
        CLOTH + 0.9,
        5,
      );
    }
}

import type { Point, Sculpt } from "../sculpt";
import { METAL } from "../kit/surface";

// The bath plug that swings across the road on its chain, in units.

const CHROME = 0xb8bdc1;
const POLISHED = METAL + 0.07;
const RUBBER = 0x202021;
/** Duller than the cap, so the chain shows against white tiles. */
const STEEL = 0x979b9e;
/** Thicker than on a real plug, or the chain would flicker from afar. */
const BEAD = 0.13;
const WIRE = 0.05;
/** Distance between beads. */
const PITCH = 0.36;
/** The bar of the eyelet, which the chain's top ring rolls on. */
const BAR = 0.085;
/** From the underside of the road to the middle of that bar, the pivot. */
export const DROP = 0.5;
/** From the wire of a ring to where the chain begins. */
const COUPLING = 0.56;

/** A wire ring, facing the player or turned to face sideways. */
function ring(s: Sculpt, y: number, r: number, wire: number, turn = 0) {
  s.group([0, y, 0], [Math.PI / 2, turn, 0], () =>
    s.ring([0, 0, 0], r, wire, STEEL, POLISHED, r > 0.2 ? 20 : 10),
  );
}

/** Joins the chain to a ring whose wire passes through the origin. */
function coupling(s: Sculpt) {
  ring(s, 0.05, 0.14, 0.045, Math.PI / 2);
  s.lathe(
    [0, 0, 0],
    [
      [0.17, 0],
      [0.18, 0.09],
      [0.24, 0.155],
      [0.48, 0.17],
      [COUPLING, 0.13],
      [COUPLING, 0],
    ],
    STEEL,
    POLISHED,
    10,
  );
}

/** The plug on its chain. It hangs from the pivot at the origin, and its
 * underside is at `-length`. It swings about Z. */
export function plug(s: Sculpt, length: number) {
  // The top ring rests on the eyelet's bar, so the bar's middle is the pivot.
  const r = 0.3;
  const top = BAR + WIRE - r;
  ring(s, top, r, WIRE);
  s.group([0, top - r, 0], [Math.PI, 0, 0], () => coupling(s));
  const from = top - r - COUPLING;

  // The ring on the plug passes through its stud and is pulled up by the chain.
  const held = 0.4,
    hole = 1.48;
  const to = hole + 2 * held + COUPLING - length;
  s.tube(
    [
      [0, to - 0.05, 0],
      [0, from + 0.05, 0],
    ],
    WIRE,
    STEEL,
    POLISHED,
    5,
  );
  const beads = Math.round((from - to) / PITCH);
  for (let i = 0; i < beads; i++)
    s.ball(
      [0, to + ((from - to) * (i + 0.5)) / beads, 0],
      BEAD,
      STEEL,
      POLISHED,
      7,
    );

  s.group([0, -length, 0], [0, 0, 0], () => {
    s.group([0, hole + 2 * held, 0], [0, 0, 0], () => coupling(s));
    ring(s, hole + held, held, 0.065);
    // Rubber: ribs that seal the drain, and a lip wider than the metal, which
    // outlines it against pale tiles.
    s.lathe(
      [0, 0, 0],
      [
        [0, 0],
        [0, 0.87],
        [0.05, 0.94],
        [0.3, 0.99],
        [0.34, 1.06],
        [0.4, 1.06],
        [0.46, 1.02],
        [0.6, 1.05],
        [0.64, 1.12],
        [0.7, 1.12],
        [0.76, 1.08],
        [0.9, 1.12],
        [0.94, 1.3],
        [1, 1.385],
        [1.1, 1.385],
        [1.16, 1.25],
      ],
      RUBBER,
      0.42,
      28,
    );
    // The metal top: a rounded edge, a turned step and a stud for the ring.
    s.lathe(
      [0, 0, 0],
      [
        [1.12, 1.27],
        [1.2, 1.29],
        [1.26, 1.25],
        [1.28, 1.18],
        [1.26, 1.11],
        [1.21, 1.08],
        [1.21, 1.08],
        [1.27, 1.04],
        [1.31, 0.9],
        [1.38, 0.24],
        [1.42, 0.2],
        [1.54, 0.2],
        [1.59, 0.13],
        [1.6, 0],
      ],
      CHROME,
      POLISHED,
      28,
    );
  });
}

/** What the chain hangs from. The underside of the road above is at y 0, and
 * the plug's pivot goes 0.5 below it. */
export function eyelet(s: Sculpt) {
  s.lathe(
    [0, 0, 0],
    [
      [-0.2, 0],
      [-0.2, 0.4],
      [-0.1, 0.54],
      [-0.08, 0.72],
      [-0.03, 0.78],
      // Sunk in a little, since the road above can lean.
      [0.06, 0.78],
    ],
    CHROME,
    POLISHED,
    18,
  );
  const bar: Point[] = Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI * i) / 8;
    return [0, -0.2 - Math.sin(a) * (DROP - 0.2), Math.cos(a) * 0.3];
  });
  s.tube([[0, -0.1, 0.3], ...bar, [0, -0.1, -0.3]], BAR, CHROME, POLISHED, 8);
}

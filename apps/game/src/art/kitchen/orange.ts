import { rgb, seedRandom, TAU, type Point, type Sculpt } from "../sculpt";

const PEEL = 0xf28a1c;
const STALK = 0x6b7a3a;
/** In centimetres. */
export const RADIUS = 3.8;

/** Its skin. Light catches each of its pores a little differently. */
function peel(s: Sculpt) {
  const SIDES = 150,
    RINGS = 75;
  const rand = seedRandom(77);
  const pores = Array.from({ length: SIDES * (RINGS + 1) }, () => [
    rand() - 0.5,
    rand() - 0.5,
    rand() - 0.5,
  ]);
  const [r, g, b] = rgb(PEEL);
  const first = s.size;
  for (let j = 0; j <= RINGS; j++)
    for (let i = 0; i <= SIDES; i++) {
      const a = (i / SIDES) * TAU,
        up = Math.PI * (j / RINGS - 0.5);
      const n: Point = [
        Math.cos(a) * Math.cos(up),
        Math.sin(up),
        Math.sin(a) * Math.cos(up),
      ];
      const pore = pores[j * SIDES + (i % SIDES)]!;
      const light = 1 + pore[0]! * 0.12;
      s.vertex(
        [n[0] * RADIUS, n[1] * RADIUS * 0.97, n[2] * RADIUS],
        n.map((v, k) => v + pore[k]! * 0.24) as Point,
        [r * light, g * light, b],
        0.36,
      );
      const k = first + j * (SIDES + 1) + i;
      if (i && j) s.join(k - SIDES - 2, k - SIDES - 1, k, k - 1);
    }
}

/** An orange that rolls about Z. Its middle is at the origin. */
export function orange(s: Sculpt) {
  peel(s);
  // Its stalk, and the navel at the other end.
  s.group([0, RADIUS * 0.94, 0], [0, 0, 0], () => {
    s.lathe(
      [0, 0, 0],
      [
        [0.02, 0.72],
        [0.16, 0.5],
        [0.12, 0.26],
        [0.3, 0.22],
        [0.32, 0],
      ],
      STALK,
      0.7,
      14,
    );
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const at = (r: number, y: number): Point => [
        Math.cos(a) * r,
        y,
        Math.sin(a) * r,
      ];
      s.tube(
        [at(0.2, 0.2), at(0.62, 0.14), at(0.95, 0)],
        [0.17, 0.15, 0.04],
        STALK,
        0.7,
        6,
      );
    }
  });
  s.lathe(
    [0, -RADIUS * 0.97, 0],
    [
      [-0.03, 0],
      [-0.05, 0.24],
      [0.02, 0.44],
      [0.12, 0.6],
    ],
    0xc4600c,
    0.6,
    16,
  );
  // The grocer's sticker, which faces the player as it comes round.
  s.group([0, 0, 0], [0.62, 0, 0.5], () => {
    const first = s.size;
    const RINGS = 4,
      SIDES = 28;
    for (let j = 0; j <= RINGS; j++)
      for (let i = 0; i <= SIDES; i++) {
        const a = (i / SIDES) * TAU,
          r = j / RINGS;
        const x = Math.cos(a) * r * 1.15,
          y = Math.sin(a) * r * 0.85;
        const z = -Math.sqrt((RADIUS + 0.03) ** 2 - x * x - y * y);
        const n: Point = [x, y, z];
        const paint =
          j < 3 ? (Math.abs(y) < 0.24 ? 0xf6f1e4 : 0x1d5a3c) : 0xf6f1e4;
        s.vertex(n, n, paint, 0.2);
        const k = first + j * (SIDES + 1) + i;
        if (i && j) s.join(k - SIDES - 2, k - SIDES - 1, k, k - 1);
      }
  });
}

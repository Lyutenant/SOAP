import { GLOW, LATHER, METAL, SOAP } from "./kit/surface";
import { Sculpt, tint, TAU } from "./sculpt";
import type { Paint, Point } from "./sculpt";

export interface Livery {
  /** What's stamped into the top. */
  emblem:
    "bolt" | "mint" | "sun" | "waves" | "berries" | "heart" | "snow" | "moon";
  body: number;
  /** The stamp's shade, as it's pressed in rather than painted. */
  stripe: number;
  /** Of the sunglasses. */
  frames: number;
  lens: number;
}
export const PINK: Livery = {
  emblem: "bolt",
  body: 0xe26d88,
  stripe: 0xc95874,
  frames: 0x101733,
  lens: 0x5b6f8f,
};
/** The plastic that glasses are made of. */
const ACETATE = 0.14;
const LENS = METAL + 0.04;

function oval(
  s: Sculpt,
  y: number,
  w: number,
  d: number,
  paint: Paint,
  r: number,
  sides: number,
) {
  const path: Point[] = [];
  for (let i = 0; i <= sides; i++) {
    const a = (TAU * i) / sides;
    path.push([w * Math.cos(a), y, d * Math.sin(a)]);
  }
  s.tube(path, r, paint, 0.54, 7);
}

function lightning(s: Sculpt, paint: Paint) {
  s.quad(
    [-0.05, 0.56, 0],
    [0.36, 0.56, 0],
    [-0.012, 0.01, 0],
    [-0.43, -0.1, 0],
    [0, 0, -1],
    paint,
    GLOW,
  );
  s.quad(
    [-0.012, 0.11, 0],
    [0.39, 0.11, 0],
    [-0.22, -0.59, 0],
    [0, -0.08, 0],
    [0, 0, -1],
    paint,
    GLOW,
  );
  s.quad(
    [-0.31, 0.08, 0],
    [0.12, 0.08, 0],
    [0.04, -0.1, 0],
    [-0.43, -0.1, 0],
    [0, 0, -1],
    paint,
    GLOW,
  );
}

/** Cast each signature into the top of its bar. A flat stamp stays
 * legible from the chase camera and while the bar rotates in the garage. */
function stamp(s: Sculpt, style: Livery) {
  const { emblem, stripe } = style;
  const normal: Point = [0, 0, -1];
  const line = (
    x: number,
    y: number,
    dx: number,
    dy: number,
    width: number,
    paint = stripe,
    z = 0,
  ) => {
    const len = Math.hypot(dx, dy),
      u = (width * dy) / len,
      v = (-width * dx) / len;
    s.quad(
      [x - u, y - v, z],
      [x + u, y + v, z],
      [x + dx + u, y + dy + v, z],
      [x + dx - u, y + dy - v, z],
      normal,
      paint,
      GLOW,
    );
  };
  function disc(x: number, y: number, r: number, paint: number, z = 0) {
    for (let i = 0; i < 18; i++) {
      const a = (i * TAU) / 18,
        b = ((i + 1) * TAU) / 18;
      const middle: Point = [x, y, z];
      s.quad(
        middle,
        [x + r * Math.cos(a), y + r * Math.sin(a), z],
        [x + r * Math.cos(b), y + r * Math.sin(b), z],
        middle,
        normal,
        paint,
        GLOW,
      );
    }
  }
  switch (emblem) {
    case "bolt":
      return lightning(s, stripe);
    case "mint":
      for (const side of [-1, 1]) {
        s.group([0, -0.39, 0], [0, 0, -side * 0.71], () => {
          const h = side === 1 ? 1.083 : 0.848;
          for (let j = 0; j <= 14; j++) {
            const t = j / 14;
            const w = 0.339 * Math.sin(Math.PI * t) ** 0.716;
            const i = s.size;
            for (const x of [-w, w])
              s.vertex([x, h * t, 0], normal, stripe, GLOW);
            if (j) s.join(i - 2, i - 1, i + 1, i);
          }
          line(0, 0, 0, h * 0.679, 0.034, style.body, -0.006);
        });
      }
      break;
    case "sun":
      disc(0, 0, 0.344, stripe);
      for (let i = 0; i < 8; i++) {
        const x = Math.cos((i * TAU) / 8),
          y = Math.sin((i * TAU) / 8);
        line(x * 0.403, y * 0.403, x * 0.172, y * 0.172, 0.058);
      }
      break;
    case "waves":
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i <= 28; i++) {
          const u = i / 28,
            x = (u - 0.5) * (j === 1 ? 1.64 : 1.28);
          const y = (j - 1) * 0.299 + 0.101 * Math.sin(x * 7);
          const idx = s.size;
          for (const v of [-0.076, 0.076])
            s.vertex([x, y + v, 0], normal, stripe, GLOW);
          if (i) s.join(idx - 2, idx - 1, idx + 1, idx);
        }
      }
      break;
    case "berries":
      disc(-0.301, -0.155, 0.315, stripe);
      disc(0.337, -0.201, 0.285, stripe);
      line(-0.26, 0.1, 0.291, 0.398, 0.055);
      line(0.343, 0.044, -0.29, 0.437, 0.056);
      for (const x of [-0.36, 0.239])
        disc(x, -0.052, 0.063, style.body, -0.007);
      break;
    case "heart":
      disc(-0.303, 0.182, 0.356, stripe);
      disc(0.303, 0.182, 0.356, stripe);
      s.quad(
        [-0.621, 0.022, 0],
        [0.621, 0.022, 0],
        [0, -0.553, 0],
        [0, -0.553, 0],
        normal,
        stripe,
        GLOW,
      );
      break;
    case "snow":
      for (let i = 0; i < 6; i++)
        s.group([0, 0, 0], [0, 0, (i * TAU) / 6], () => {
          line(0, 0, 0, 0.555, 0.057);
          for (const side of [-1, 1]) line(0, 0.283, side * 0.18, 0.141, 0.048);
        });
      break;
    case "moon":
      disc(-0.12, 0, 0.52, stripe);
      disc(0.097, 0.098, 0.419, style.body, -0.006);
      for (const [x, y] of [
        [0.572, 0.182],
        [0.416, -0.248],
      ] as const) {
        s.quad(
          [x, y + 0.198, -0.014],
          [x + 0.132, y, -0.014],
          [x, y - 0.198, -0.014],
          [x - 0.132, y, -0.014],
          normal,
          stripe,
          GLOW,
        );
      }
      break;
  }
}

/** Sunglasses, in front of a face that a bar doesn't have. */
function glasses(s: Sculpt, { frames, lens }: Livery) {
  const steps = 6;
  s.group([0, 0.203, -0.964], [0, 0, 0.025], () => {
    s.box([0, 0.075, 0], [0.38, 0.112, 0.12], frames, 0.054, ACETATE, steps);
    s.box([0, 0.205, 0], [2.23, 0.105, 0.125], frames, 0.043, ACETATE, steps);
    for (const side of [-1, 1]) {
      s.group(
        [side * 0.542, 0.016, 0],
        [0, -side * 0.065, side * 0.065],
        () => {
          const rim: Point = [0.962, 0.557, 0.171];
          s.box([0, 0, 0], rim, frames, 0.084, ACETATE, steps);
          // Rounded lenses that bulge a little, so they mirror the room.
          for (let i = 0; i <= 48; i++) {
            const a = (i / 48) * TAU,
              c = Math.cos(a),
              h = Math.sin(a);
            const x =
                0.404 * Math.sign(c) * Math.abs(c) ** 0.54 * (1 + 0.06 * h),
              y = 0.2 * Math.sign(h) * Math.abs(h) ** 0.52;
            const k = s.size;
            s.vertex([x, y, -0.089], [x * 0.7, y * 0.7, -1], lens, LENS);
            s.vertex([0, 0, -0.104], [0, 0, -1], lens, LENS);
            if (i) s.join(k - 2, k - 1, k + 1, k);
          }
          s.ball([side * 0.393, 0.23, -0.084], 0.027, 0xd8dadc, METAL + 0.2);
        },
      );
      s.tube(
        [
          [side * 1.06, 0.21, 0.02],
          [side * 1.22, 0.2, 0.092],
          [side * 1.34, 0.152, 0.257],
          [side * 1.4, 0.111, 0.73],
          [side * 1.365, 0.064, 1.17],
        ],
        0.055,
        frames,
        ACETATE,
        12,
      );
    }
  });
}

function suds(s: Sculpt, x: number, y: number, z: number, r: number) {
  const n = 24;
  s.ball([x, y, z], r, 0xf9ffff, LATHER, n);
  s.ball(
    [x - r * 0.88, y - r * 0.15, z - r * 0.2],
    r * 0.56,
    0xe1f8ff,
    LATHER,
    n,
  );
  s.ball(
    [x + r * 0.72, y - r * 0.28, z - r * 0.37],
    r * 0.66,
    0xe9fdff,
    LATHER,
    n,
  );
  s.ball(
    [x + r * 0.52, y + r * 0.61, z + r * 0.09],
    r * 0.51,
    0xffffff,
    LATHER,
    n,
  );
}

/** A rounded, stamped bar. Origin at the center. It has no front, because
 * on the road either end can lead. */
export function barModel(livery: Livery) {
  const s = new Sculpt();
  s.box([0, 0, 0], [2.72, 1.16, 1.9], livery.body, 0.405, SOAP, 10);
  // The raised bevel around the stamped top catches light even from behind.
  oval(s, 0.58, 0.838, 0.466, tint(livery.body, 0.87), 0.025, 64);
  oval(s, 0.592, 0.847, 0.473, tint(livery.body, 1.14), 0.017, 64);
  s.group(
    [0, 0.587, 0],
    [Math.PI / 2, Math.PI, 0],
    () => stamp(s, livery),
    0.62,
  );
  suds(s, 0.7, 0.61, 0.34, 0.14);
  suds(s, 0.94, 0.52, 0.5, 0.097);
  s.ball([0.497, 0.64, 0.59], 0.083, 0xfaffff, LATHER, 26);
  return s;
}

/** The same bar in its sunglasses, for the menus and the podium. They face local
 * -Z. */
export function soapModel(livery: Livery) {
  const s = barModel(livery);
  glasses(s, livery);
  return s;
}

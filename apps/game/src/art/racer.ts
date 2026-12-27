import { FOAM, GLOW, LACQUER } from "./finish";
import { Sculpt, tint, TAU } from "./sculpt";
import type { Paint, Point } from "./sculpt";

export interface Livery {
  emblem:
    "bolt" | "mint" | "sun" | "waves" | "berries" | "heart" | "snow" | "moon";
  body: number;
  stripe: number;
  frames: number;
  lens: number;
}
export const PINK: Livery = {
  emblem: "bolt",
  body: 0xff598b,
  stripe: 0xfff5cc,
  frames: 0x101733,
  lens: 0x0c2b63,
};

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

export function lightning(s: Sculpt, paint: Paint) {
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

function grin(s: Sculpt, detail: boolean) {
  const segments = detail ? 28 : 10;
  for (let i = 0; i <= segments; i++) {
    const k = s.size;
    const u = i / segments;
    const t = u * 2 - 1;
    const y = -0.114 + 0.039 * t - 0.026 * (1 - t * t);
    const low = y - 0.174 * Math.sqrt(1 - t * t) * (1 - 0.38 * t * t);
    const x = t * 0.31;
    s.vertex([x, y, -0.952], [0, 0, -1], 0x371639, 0.04);
    s.vertex([x, low, -0.953], [0, 0, -1], 0x68163f, 0.04);
    s.vertex([x, y - 0.054 * (1 - t * t), -0.957], [0, 0, -1], 0xfffcf5, GLOW);
    s.vertex([x, y, -0.957], [0, 0, -1], 0xffffff, GLOW);
    s.vertex([x, low, -0.956], [0, 0, -1], 0xff395b, GLOW);
    s.vertex(
      [x, low + 0.082 * Math.max(0, 1 - (t - 0.06) ** 2 * 3.5), -0.956],
      [0, 0, -1],
      0xff6683,
      GLOW,
    );
    if (i) {
      for (const j of [0, 2, 4]) s.join(k + j - 6, k + j - 5, k + j + 1, k + j);
    }
  }
}

function glasses(s: Sculpt, livery: Livery, detail: boolean) {
  const quality = detail ? 6 : 2;
  const frame = livery.frames;
  s.group([0, 0.203, -0.964], [0, 0, 0.025], () => {
    s.box([0, 0.075, 0], [0.38, 0.112, 0.12], frame, 0.054, 0.64, quality);
    s.box([0, 0.205, 0], [2.23, 0.105, 0.125], frame, 0.043, 0.57, quality);
    for (const sign of [-1, 1]) {
      s.group(
        [sign * 0.542, 0.016, 0],
        [0, -sign * 0.065, sign * 0.065],
        () => {
          s.box([0, 0, 0], [0.962, 0.557, 0.171], frame, 0.084, 0.58, quality);
          // Rounded inset lenses, with a reflected skyline and two softbox streaks.
          for (let i = 0; i <= 32; i++) {
            const a = (i / 32) * TAU,
              c = Math.cos(a),
              h = Math.sin(a);
            const x =
                0.404 * Math.sign(c) * Math.abs(c) ** 0.54 * (1 + 0.06 * h),
              y = 0.2 * Math.sign(h) * Math.abs(h) ** 0.52;
            const k = s.size;
            const color = tint(livery.lens, 1 + 0.52 * h);
            s.vertex([x, y, -0.089], [x, y, -1], color, 0.34);
            s.vertex([0, 0, -0.104], [0, 0, -1], livery.lens, 0.36);
            if (i) s.join(k - 2, k - 1, k + 1, k);
          }
          if (detail) {
            const glint = (start: number, w: number, paint: Paint) => {
              s.quad(
                [start, 0.191, -0.107],
                [start + w, 0.191, -0.107],
                [start + w - 0.225, -0.121, -0.107],
                [start - 0.225, -0.121, -0.107],
                [0, 0, -1],
                paint,
                GLOW,
              );
            };
            glint(-0.091, 0.12, 0x2c64a9);
            glint(0.066, 0.042, 0x79ccfc);
            s.ball([sign * 0.393, 0.23, -0.084], 0.027, 0xeafaff, 0.55);
          }
        },
      );
      s.tube(
        [
          [sign * 1.06, 0.21, 0.02],
          [sign * 1.22, 0.2, 0.092],
          [sign * 1.34, 0.152, 0.257],
          [sign * 1.4, 0.111, 0.73],
          [sign * 1.365, 0.064, 1.17],
        ],
        0.055,
        frame,
        0.51,
        detail ? 12 : 6,
      );
      s.group(
        [sign * 1.435, 0.135, 0.628],
        [0, (-sign * Math.PI) / 2, 0],
        () => lightning(s, 0xffdf60),
        0.18,
      );
    }
  });
}

export function suds(
  s: Sculpt,
  x: number,
  y: number,
  z: number,
  r: number,
  detail = false,
) {
  const n = detail ? 24 : 10;
  s.ball([x, y, z], r, 0xf9ffff, FOAM, n);
  s.ball(
    [x - r * 0.88, y - r * 0.15, z - r * 0.2],
    r * 0.56,
    0xe1f8ff,
    FOAM,
    n,
  );
  s.ball(
    [x + r * 0.72, y - r * 0.28, z - r * 0.37],
    r * 0.66,
    0xe9fdff,
    FOAM,
    n,
  );
  s.ball(
    [x + r * 0.52, y + r * 0.61, z + r * 0.09],
    r * 0.51,
    0xffffff,
    FOAM,
    n,
  );
}

/** A rounded, stamped bar. Origin at the center. It has no front, because
 * on the road either end can lead. */
export function barModel(livery: Livery, detail: boolean) {
  const s = new Sculpt();
  const quality = detail ? 10 : 3;
  s.box([0, 0, 0], [2.72, 1.16, 1.9], livery.body, 0.405, LACQUER, quality);
  // The raised bevel around the stamped top catches light even from behind.
  oval(s, 0.58, 0.838, 0.466, tint(livery.body, 0.87), 0.025, detail ? 64 : 28);
  oval(
    s,
    0.592,
    0.847,
    0.473,
    tint(livery.body, 1.14),
    0.017,
    detail ? 64 : 28,
  );
  s.group(
    [0, 0.587, 0],
    [Math.PI / 2, Math.PI, 0],
    () => stamp(s, livery),
    0.62,
  );
  suds(s, 0.7, 0.61, 0.34, 0.14, detail);
  suds(s, 0.94, 0.52, 0.5, 0.097, detail);
  s.ball([0.497, 0.64, 0.59], 0.083, 0xfaffff, FOAM, detail ? 26 : 12);
  return s;
}

/** The same bar in character, for the menus and the podium. Its face is
 * toward local -Z. */
export function soapModel(livery: Livery, detail: boolean) {
  const s = barModel(livery, detail);
  grin(s, detail);
  glasses(s, livery, detail);
  for (const sign of [-1, 1]) {
    // A dimple and a soft blush on either cheek.
    s.egg(
      [sign * 0.54, -0.24, -0.944],
      [0.13, 0.055, 0.013],
      tint(livery.body, 0.83),
      0.31,
      detail ? 24 : 10,
    );
    if (detail)
      s.egg(
        [sign * 0.49, -0.226, -0.957],
        [0.046, 0.014, 0.005],
        0xffd5df,
        0.64,
      );
  }
  // Racing stripes wrap over the rounded shoulder and down the rear face.
  const twin =
    livery.emblem === "waves" ||
    livery.emblem === "sun" ||
    livery.emblem === "moon";
  for (const x of twin ? [-0.948, -0.813, 0.813, 0.948] : [-0.91, 0.91]) {
    const w = twin ? 0.039 : 0.059;
    for (let i = 0; i <= 9; i++) {
      const t = ((Math.max(0, i - 1) / 8) * Math.PI) / 2;
      const y = 0.175 + Math.cos(t) * 0.409,
        z = i === 0 ? -0.508 : 0.545 + Math.sin(t) * 0.409;
      const k = s.size;
      for (const dx of [-w, w])
        s.vertex(
          [x + dx, y, z],
          [0, Math.cos(t), Math.sin(t)],
          livery.stripe,
          0.57,
        );
      if (i) s.join(k - 2, k - 1, k + 1, k);
    }
    s.box([x, 0, 0.951], [w * 2, 0.355, 0.011], livery.stripe, 0, 0.41);
  }
  // The three rear studs catch the light in the chase camera.
  for (const x of [-0.28, 0, 0.28]) {
    s.egg([x, -0.03, 0.953], [0.077, 0.077, 0.019], livery.stripe, 0.48, 12);
  }
  return s;
}

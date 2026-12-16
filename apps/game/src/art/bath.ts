import { Sculpt, TAU } from "./sculpt";
import type { Point } from "./sculpt";
import { GLOW, METAL } from "./finish";

export function duck(s: Sculpt, detail = false) {
  const gold = 0xffc716,
    n = detail ? 44 : 16;
  s.egg([0, 0.408, 0], [0.68, 0.485, 0.824], gold, 0.38, n);
  s.egg([0, 1.02, -0.31], [0.59, 0.593, 0.581], 0xffd221, 0.39, n);
  for (const side of [-1, 1]) {
    s.group([side * 0.276, 1.103, -0.816], [0, -side * 0.495, 0], () => {
      s.egg([0, 0, 0], [0.071, 0.083, 0.029], 0x301f38, 0.19, detail ? 24 : 12);
      s.ball([-0.018, 0.026, -0.025], 0.019, 0xffffff, GLOW);
    });
    s.group([side * 0.558, 0.477, 0.04], [0, 0, side * 0.26], () => {
      s.egg([0, 0, 0], [0.164, 0.262, 0.447], 0xffb111, 0.3, n);
      s.group([0, 0.135, 0.27], [-0.37, 0, 0], () =>
        s.egg([0, 0, 0], [0.12, 0.16, 0.312], gold, 0.21, n),
      );
    });
  }
  s.egg([0, 0.865, -0.949], [0.278, 0.084, 0.219], 0xff6a1a, 0.32, n);
  s.egg([0, 0.932, -0.958], [0.312, 0.109, 0.253], 0xff8722, 0.37, n);
  s.group([0, 0.61, 0.646], [-0.58, 0, 0], () =>
    s.egg([0, 0, 0], [0.28, 0.21, 0.412], gold, 0.36, n),
  );
}

export function bottle(s: Sculpt, color: number, cap: number, pump: boolean) {
  s.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.75],
      [0.05, 0.87],
      [0.18, 0.933],
      [0.36, 0.95],
      [2.62, 0.95],
      [2.88, 0.925],
      [3.09, 0.824],
      [3.25, 0.65],
      [3.35, 0.38],
      [3.35, 0],
    ],
    color,
    0.54,
    28,
  );
  s.cylinder([0, 1.54, 0], 0.96, 1.5, 0xf7fcff, 0.03, 0.24, 28);
  s.cylinder([0, 1, 0], 0.965, 0.073, color, 0, 0.43, 28);
  s.egg([0, 1.69, -0.945], [0.425, 0.421, 0.036], color, 0.33, 22);
  s.ball([0.22, 1.88, -0.978], 0.102, 0xffffff, 0.37);
  s.ball([-0.22, 2.075, -0.948], 0.121, color, 0.42);
  s.box([0, 1.211, -0.968], [0.54, 0.058, 0.03], cap);
  s.cylinder([0, 3.435, 0], 0.482, 0.374, cap, 0.059, 0.42, 24);
  if (pump) {
    s.cylinder([0, 3.789, 0], 0.181, 0.45, 0xffffff, 0.021, 0.56);
    s.box([-0.281, 4.054, 0], [1.39, 0.239, 0.48], cap, 0.115, 0.37);
    s.box([-0.864, 3.952, 0], [0.224, 0.291, 0.39], cap, 0.095, 0.37);
  }
}

export function faucet(s: Sculpt) {
  s.cylinder([0, 0.09, 0], 0.71, 0.18, 0xefffff, 0.06, METAL, 36);
  s.cylinder([0, 0.62, 0], 0.47, 1.2, 0xecffff, 0.04, METAL, 36);
  const path: Point[] = [
    [0, 1.11, 0],
    [0, 3.35, 0],
  ];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI;
    path.push([0, 3.4 + Math.sin(a) * 1.42, (Math.cos(a) - 1) * 1.42]);
  }
  path.push([0, 3.21, -2.84]);
  s.tube(path, 0.293, 0xe0faff, METAL, 28);
  s.cylinder([0, 3.14, -2.84], 0.333, 0.282, 0xffffff, 0.032, METAL, 32);
  s.cylinder([0, 2.981, -2.84], 0.273, 0.061, 0x304966);
  for (const sign of [-1, 1]) {
    s.cylinder(
      [sign * 1.58, 0.365, 0],
      0.444,
      0.73,
      0xe5faff,
      0.066,
      METAL,
      26,
    );
    for (const yaw of [0, Math.PI / 2])
      s.group([sign * 1.58, 0.876, 0], [0, yaw, 0], () =>
        s.box([0, 0, 0], [1.31, 0.253, 0.27], 0xf0ffff, 0.122, METAL),
      );
    s.cylinder(
      [sign * 1.58, 1.021, 0],
      0.19,
      0.072,
      sign > 0 ? 0xff465a : 0x42cfff,
      0.026,
    );
  }
}

export function plant(s: Sculpt, paint: number) {
  s.lathe(
    [0, 0, 0],
    [
      [0, 0.62],
      [0, 0.72],
      [0.1, 0.782],
      [1.27, 0.949],
      [1.36, 0.955],
      [1.411, 0.886],
      [1.411, 0],
    ],
    paint,
    0.27,
    24,
  );
  s.cylinder([0, 1.417, 0], 0.81, 0.03, 0x632838);
  for (let i = 0; i < 11; i++) {
    const a = TAU * i * 0.618;
    s.group(
      [0.22 * Math.sin(a), 1.46, 0.22 * Math.cos(a)],
      [i * 0.103, a, 0],
      () => {
        s.egg(
          [0, 0.92, 0],
          [0.311, 1.112, 0.178],
          i % 2 === 0 ? 0x28bd75 : 0x51d994,
          0.21,
          14,
        );
      },
    );
  }
}

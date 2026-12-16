import type { Room } from "@soap/track-schema";
import { Sculpt, TAU, tint } from "./sculpt";
import type { Point } from "./sculpt";
import { CHECKS, GLOW, METAL } from "./finish";
import { bottle, duck, faucet, plant } from "./bath";
import { lightning, suds } from "./racer";

const ink = 0x172856,
  paper = 0xfff9ee;
const palette = [0xff4563, 0xffc81f, 0x00c7a0, 0x4056e6, 0x9856ff, 0x2dd6ff];

function cup(s: Sculpt, color: number) {
  s.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.67],
      [0.08, 0.74],
      [0.26, 0.79],
      [1.75, 0.83],
      [1.81, 0.81],
      [1.81, 0.76],
      [1.62, 0.75],
      [1.35, 0.73],
    ],
    color,
    0.52,
  );
  s.ring([0, 1.78, 0], 0.791, 0.052, paper);
  const path: Point[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    path.push([0.75 + 0.57 * Math.sin(a), 0.92 + 0.524 * Math.cos(a), 0]);
  }
  s.tube(path, 0.107, color, 0.55);
  s.cylinder([0, 1.48, 0], 0.735, 0.04, 0x5a231b);
  s.egg([0, 0.921, -0.801], [0.421, 0.421, 0.065], ink);
  s.group([0, 0.921, -0.868], [0, 0, 0], () => lightning(s, 0xffcf18), 0.56);
}

function pencilPot(s: Sculpt, brush: boolean) {
  s.cylinder([0, 0.84, 0], 0.8, 1.68, 0x219dff, 0.064);
  s.cylinder([0, 1.692, 0], 0.72, 0.021, ink);
  for (const y of [1.512, 0.182]) s.cylinder([0, y, 0], 0.811, 0.092, paper);
  for (let i = -1; i < 2; i++) {
    const color = palette[i + 1]!;
    s.group(
      [i * 0.298, 1.544, (i % 2) * 0.227],
      [0.114 * i, 0, -i * 0.284],
      () => {
        if (brush) {
          s.box([0, 1.259, 0], [0.28, 2.8, 0.208], color, 0.097);
          s.box([0, 0.867, -0.112], [0.184, 1, 0.058], paper, 0.028);
          s.box([0, 2.746, 0], [0.348, 0.938, 0.198], color, 0.094);
          for (let k = 0; k < 6; k++)
            s.box(
              [0, 2.463 + 0.116 * k, -0.218],
              [0.275, 0.108, 0.342],
              k % 4 < 2 ? paper : 0x8dfefa,
              0.036,
              0.22,
              1,
            );
        } else {
          s.cylinder([0, 1.16, 0], 0.164, 2.4, color, 0, 0.22, 6);
          s.lathe(
            [0, 2.36, 0],
            [
              [0, 0.164],
              [0.38, 0.041],
            ],
            0xffd9a4,
            0.2,
            6,
          );
          s.lathe(
            [0, 2.74, 0],
            [
              [0, 0.041],
              [0.104, 0],
            ],
            ink,
            0.18,
            6,
          );
        }
      },
    );
  }
}

function stack(s: Sculpt, towel: boolean) {
  for (let j = 0; j < 5; j++) {
    const color = palette[(j + 2) % palette.length]!;
    s.group([0, 0.17 + j * 0.333, 0], [0, Math.sin(j + 1) * 0.193, 0], () => {
      if (towel) {
        s.box([0, 0, 0], [1.97, 0.336, 1.55], color, 0.16, 0.08);
        s.box(
          [0, -0.035, -0.758],
          [1.67, 0.031, 0.029],
          tint(color, 0.61),
          0.012,
          0.13,
          1,
        );
        for (const x of [-0.61, 0.61])
          s.box([x, 0, 0], [0.069, 0.337, 1.56], paper, 0.032, 0.18, 1);
      } else {
        s.box([0, 0, 0], [2.02, 0.319, 1.565], color, 0.04, 0.31, 1);
        s.box([0.042, 0, 0.04], [1.96, 0.231, 1.52], paper, 0.021, 0.25, 1);
        for (const x of [-0.84, 0.176])
          s.box([x, 0, -0.798], [0.068, 0.25, 0.026], 0xffe36d);
        s.box([-0.319, 0, -0.797], [0.56, 0.121, 0.025], paper);
      }
    });
  }
}

function citrus(s: Sculpt, lemon = false) {
  const rind = lemon ? 0xf3dc07 : 0xff7911;
  s.egg([0, 0.918, 0], [1, 0.944, 1], rind, 0.37, 22);
  s.group([0, 1.833, 0], [0.32, 0, 0.56], () => {
    s.cylinder([0, 0.09, 0], 0.055, 0.28, 0x623326);
    s.egg([0.324, 0.04, 0], [0.421, 0.089, 0.171], 0x45ac39);
  });
  s.group([0, 0.455, -0.78], [0.927, 0, 0.12], () => {
    s.cylinder([0, 0, 0], 0.8, 0.23, rind, 0.026, 0.3);
    s.cylinder([0, -0.119, 0], 0.747, 0.017, 0xfff6bb);
    s.cylinder([0, -0.13, 0], 0.675, 0.01, lemon ? 0xffed25 : 0xffae13);
    for (let i = 0; i < 5; i++)
      s.group([0, -0.148, 0], [0, i * 0.628, 0], () =>
        s.box([0, 0, 0], [0.025, 0.015, 1.415], 0xfffbd2),
      );
  });
}

export function bread(s: Sculpt, toast = false) {
  s.box(
    [0, 0.936, 0],
    [1.63, 1.64, 0.44],
    toast ? 0xb95121 : 0xfaa448,
    0.19,
    0.19,
  );
  s.box([0, 0.92, -0.173], [1.438, 1.467, 0.164], 0xffdc97, 0.077, 0.24);
  s.box([0, 1.64, 0], [1.931, 0.65, 0.461], 0xda752f, 0.222, 0.29);
  s.box([0, 1.64, -0.17], [1.744, 0.513, 0.17], 0xffdc97, 0.081, 0.23);
}
export function toaster(s: Sculpt, loaded = true) {
  s.box([0, 0.603, 0], [2.34, 1.267, 1.484], 0xe7493f, 0.283, 0.72);
  s.box([0, 0.081, 0], [2.27, 0.179, 1.426], ink, 0.062);
  for (let j = 0; j < 2; j++) {
    const z = j * 0.64 - 0.32;
    s.box([0, 1.236, z], [2.016, 0.025, 0.489], 0x452343, 0.012);
    if (loaded)
      s.group([0, 0.296 + j * 0.453, z], [0, 0, 0.054 - j * 0.16], () =>
        bread(s),
      );
    s.egg(
      [-0.879 + j * 0.308, 0.422, -0.74],
      [0.068, 0.074, 0.036],
      0xffde14,
      GLOW,
    );
  }
  s.box([0.649, 0.617, -0.739], [0.167, 0.736, 0.104], ink, 0.051);
  s.box([0.649, 0.79, -0.835], [0.417, 0.17, 0.19], paper, 0.073);
}

function keys(s: Sculpt) {
  s.box([0, 0.13, 0], [2.52, 0.23, 1.208], 0xe7f4ff, 0.108);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 10; col++) {
      if (row === 0 && col > 2 && col < 8) continue;
      s.box(
        [
          row === 0 && col === 2 ? 0 : (col - 4.5) * 0.24,
          0.29,
          -0.433 + row * 0.214,
        ],
        [row === 0 && col === 2 ? 1.394 : 0.201, 0.177, 0.181],
        col === 9 || col === 0 ? 0xff6469 : row === 0 ? 0x7195c7 : 0xadceee,
        0.032,
        0.24,
        1,
      );
    }
  }
}
function monitor(s: Sculpt) {
  s.box([0, 0.06, 0], [1.44, 0.154, 0.728], 0xd3edff, 0.059);
  s.box([0, 0.496, 0], [0.314, 1.015, 0.2], 0xc8d9ef, 0.055);
  s.box([0, 1.44, 0], [2.91, 1.864, 0.312], ink, 0.14, 0.3);
  s.box([0, 1.478, -0.16], [2.698, 1.599, 0.056], 0x247fe1, 0, GLOW);
  s.box([0, 1.487, -0.196], [2.144, 1.253, 0.05], 0xf1f7ff);
  s.box([0, 1.983, -0.231], [2.144, 0.279, 0.038], 0xff6956);
  for (let i = 0; i < 4; i++)
    s.box(
      [-0.31, 1.669 - i * 0.18, -0.234],
      [i === 3 ? 0.607 : 1.214, 0.073, 0.031],
      0x58c5f9,
    );
  s.egg([0.654, 1.36, -0.257], [0.251, 0.251, 0.022], 0xffc918, 0.12);
}
function washer(s: Sculpt) {
  s.box([0, 1.467, 0], [2.486, 2.945, 1.978], 0xf3fafa, 0.138);
  s.box([0, 2.532, -1], [2.343, 0.511, 0.067], 0x2f5383, 0.031);
  s.box([-0.585, 2.532, -1.066], [0.886, 0.135, 0.08], 0x19ffcc, 0, GLOW);
  s.group([0, 1.215, -1], [Math.PI / 2, 0, 0], () => {
    s.cylinder([0, 0, 0], 0.894, 0.163, ink, 0.068);
    s.ring([0, 0, 0], 0.819, 0.122, 0xd1e1ff, METAL);
    s.egg([0, -0.05, 0], [0.679, 0.27, 0.679], 0x2266b9, 0.86, 24);
    for (let i = 0; i < 3; i++)
      s.ball(
        [-0.197 + i * 0.214, -0.272, 0.24 + (i % 2) * 0.145],
        0.094,
        0x9cdcff,
        0.61,
      );
    s.cylinder([0.747, -0.092, -1.309], 0.134, 0.184, 0x31e4ff, 0.04);
    s.cylinder([0.38, -0.092, -1.309], 0.087, 0.176, 0xfefeff, 0.03);
  });
}

function blocks(s: Sculpt) {
  for (let i = 0; i < 4; i++) {
    const color = palette[i]!;
    s.group([0, 0.334 + i * 0.657, 0], [0, i * 0.42, 0], () => {
      s.box([0, 0, 0], [2, 0.651, 1.34], color, 0.064, 0.46);
      for (let j = -1; j <= 1; j++)
        for (const k of [-1, 1])
          s.cylinder(
            [j * 0.657, 0.37, k * 0.337],
            0.198,
            0.145,
            color,
            0.027,
            0.34,
            12,
          );
    });
  }
}
function rocket(s: Sculpt) {
  s.lathe(
    [0, 0, 0],
    [
      [0, 0.36],
      [0.29, 0.543],
      [0.621, 0.549],
      [1.84, 0.57],
      [2.54, 0.503],
      [2.9, 0.39],
    ],
    paper,
    0.47,
  );
  s.lathe(
    [0, 0, 0],
    [
      [2.83, 0.429],
      [3.24, 0.274],
      [3.57, 0.089],
      [3.631, 0],
    ],
    0xf83654,
    0.51,
  );
  for (let j = 0; j < 3; j++)
    s.group([0, 0, 0], [0, (j * TAU) / 3 + 0.92, 0], () => {
      s.group([0.59, 0.488, 0], [0, 0, 0.395], () =>
        s.egg([0, 0, 0], [0.264, 0.79, 0.153], 0xff4242),
      );
    });
  s.egg([0, 1.85, -0.49], [0.374, 0.374, 0.119], 0xf69d08);
  s.egg([0, 1.85, -0.546], [0.288, 0.288, 0.112], 0x237be7, 0.84);
  s.cylinder([0, 1.036, 0], 0.578, 0.16, 0x1054bf);
}
function bear(s: Sculpt) {
  s.egg([0, 0.709, 0], [0.737, 0.81, 0.721], 0xcf7642);
  s.ball([0, 1.68, 0], 0.805, 0xf5a554, 0.23, 22);
  for (const sign of [-1, 1]) {
    s.ball([sign * 0.553, 2.203, 0], 0.336, 0xc46736);
    s.ball([sign * 0.308, 1.737, -0.719], 0.083, 0x321838);
    s.egg([sign * 0.747, 0.84, -0.05], [0.26, 0.528, 0.308], 0xf9a667);
    s.egg([sign * 0.49, 0.29, -0.52], [0.365, 0.355, 0.411], 0xffbb74);
  }
  s.egg([0, 1.412, -0.718], [0.396, 0.296, 0.241], 0xffde86);
  s.egg([0, 1.47, -0.924], [0.157, 0.113, 0.075], ink);
}
function cabinet(s: Sculpt, color: number) {
  const c = 0x231850;
  s.box([0, 1.677, 0], [1.86, 3.36, 1.411], c, 0.071);
  for (const d of [-1, 1])
    s.box([d * 0.9, 1.677, -0.721], [0.094, 3.324, 0.14], color, 0.039, GLOW);
  s.box([0, 3.03, -0.736], [1.64, 0.411, 0.164], color, 0, GLOW);
  s.box([0, 2.18, -0.737], [1.46, 1.061, 0.137], 0x180534);
  for (const x of [-0.39, 0.39]) {
    s.group(
      [x, 2.155, -0.82],
      [0, 0, -0.175],
      () => lightning(s, color),
      0.598,
    );
    s.box([x, 0.59, -0.709], [0.315, 0.127, 0.15], 0xf9379e);
  }
  s.box([0, 1.37, -0.855], [1.87, 0.224, 0.831], 0x9634ee, 0.095);
  s.ball([-0.517, 1.587, -1.066], 0.139, 0xff367a, GLOW);
  for (let j = 0; j < 3; j++)
    s.cylinder(
      [0.073 + j * 0.204, 1.497, -1.104],
      0.077,
      0.099,
      color,
      0,
      GLOW,
      10,
    );
}
function speaker(s: Sculpt, color: number) {
  s.box([0, 1.781, 0], [2, 3.564, 1.057], ink, 0.138);
  for (let j = 0; j < 2; j++) {
    s.group([0, 0.946 + j * 1.695, -0.571], [Math.PI / 2, 0, 0], () => {
      s.ring([0, 0, 0], 0.765, 0.038, color, GLOW);
      s.cylinder([0, 0, 0], 0.693, 0.127, 0x120e37);
      s.ring([0, -0.084, 0], 0.421, 0.064, 0x44307e);
      s.ball([0, -0.067, 0], 0.261, color, GLOW);
    });
  }
}

// All landmark models share a roughly two-unit footprint. The environment
// builder scales them relative to the bar and keeps that footprint off-road.
export function landmark(s: Sculpt, room: Room, i: number) {
  const color = palette[i % palette.length]!;
  switch (room) {
    case "bath":
      switch (i % 7) {
        case 0:
          return duck(s);
        case 1:
          return bottle(s, 0xf85a78, 0xffc31b, true);
        case 2:
          return pencilPot(s, true);
        case 3:
          return s.group([0, 0, 0.76], [0, 0.45, 0], () => faucet(s), 0.728);
        case 4:
          return bottle(s, 0x08dbae, 0x1672bc, true);
        case 5:
          return stack(s, true);
        default:
          return plant(s, color);
      }
    case "kitchen":
      switch (i % 6) {
        case 0:
          return citrus(s);
        case 1:
          return toaster(s);
        case 2:
          return cup(s, 0x20c490);
        case 3:
          return citrus(s, true);
        case 4:
          return bottle(s, 0xff494b, 0x23bf6a, false);
        default:
          return plant(s, 0xff7818);
      }
    case "office":
      switch (i % 6) {
        case 0:
          return pencilPot(s, false);
        case 1:
          return stack(s, false);
        case 2:
          return keys(s);
        case 3:
          return monitor(s);
        case 4:
          return cup(s, 0x3d7bf5);
        default:
          return plant(s, color);
      }
    case "laundry":
      switch (i % 5) {
        case 0:
        case 3:
          return washer(s);
        case 1:
          return stack(s, true);
        case 2:
          return bottle(s, 0xff679e, 0xffb32c, false);
        default:
          return bottle(s, 0x18cec3, 0x513cb9, true);
      }
    case "toys":
      switch (i % 5) {
        case 0:
          return rocket(s);
        case 1:
          return bear(s);
        case 2:
        case 3:
          return blocks(s);
        default:
          return duck(s);
      }
    case "arcade":
      if (i % 2) return speaker(s, i % 3 ? 0xff23d3 : 0x2dfdff);
      return cabinet(s, i % 3 ? 0x11ecff : 0xff3bbf);
  }
}

export function obstacleModel(s: Sculpt, room: Room) {
  switch (room) {
    case "bath":
      return duck(s);
    case "kitchen":
      s.egg([0, 0.625, 0], [0.732, 0.72, 0.732], 0xff5821, 0.44);
      s.cylinder([0, 1.301, 0], 0.081, 0.367, 0x73282a);
      s.egg([0.228, 1.371, 0], [0.33, 0.092, 0.161], 0x31bf39);
      break;
    case "office":
      s.box([0, 0.571, 0], [1.489, 1.156, 1.35], 0xf5494f, 0.211, 0.47);
      s.box([0, 0.71, -0.682], [0.165, 0.421, 0.031], paper);
      s.box([0, 0.34, -0.682], [0.165, 0.129, 0.031], paper);
      break;
    case "laundry":
      s.ball([0, 0.731, 0], 0.767, 0xf045ae, 0.73, 20);
      suds(s, 0.38, 1.328, 0, 0.207);
      break;
    case "toys":
      s.group([0, 0, 0], [0, 0, 0], () => bear(s), 0.715);
      break;
    case "arcade":
      s.box([0, 0.62, 0], [1.411, 1.36, 1.181], 0xd123a8, 0.352, 0.73);
      s.quad(
        [-0.62, 0.28, -0.606],
        [0.62, 0.28, -0.606],
        [0.62, 0.88, -0.606],
        [-0.62, 0.88, -0.606],
        [0, 0, -1],
        ink,
        CHECKS,
        4,
        2,
      );
      break;
  }
}

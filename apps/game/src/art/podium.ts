import type { Scene } from "@babylonjs/core/scene";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Sculpt, TAU, seedRandom, type Point } from "./sculpt";
import { GLOW, METAL, LACQUER, CHECKS } from "./finish";
import { lightning, soapModel, suds, type Livery } from "./racer";

const navy = 0x092455;
const gold = 0xffc326;
const metal = [gold, 0xcbeafc, 0xff8951, 0x3ecbff] as const;

// An enamel pin set in the front of each step. Draw strokes as solid
// tubes so the highlights follow the rest of the lacquered stage.
function numeral(s: Sculpt, rank: number) {
  const path = (points: [number, number][]) => {
    const p = points.map<Point>(([x, y]) => [x * 0.095, y * 0.095, -0.034]);
    s.tube(p, 0.043, 0xffffff, GLOW, 10);
    for (const pt of p) s.ball(pt, 0.043, 0xffffff, GLOW);
  };
  if (rank === 0) {
    path([
      [-0.62, 0.7],
      [0.09, 1.23],
      [0.09, -1.17],
    ]);
    path([
      [-0.53, -1.17],
      [0.69, -1.17],
    ]);
  }
  if (rank === 1)
    path([
      [-0.8, 0.72],
      [-0.54, 1.12],
      [0, 1.25],
      [0.59, 1.08],
      [0.8, 0.67],
      [0.62, 0.14],
      [-0.83, -1.15],
      [0.86, -1.15],
    ]);
  if (rank === 2) {
    path([
      [-0.73, 1],
      [0, 1.22],
      [0.62, 1.04],
      [0.81, 0.58],
      [0.59, 0.23],
      [-0.22, 0.03],
      [0.5, -0.07],
      [0.83, -0.57],
      [0.66, -1.03],
      [0, -1.29],
      [-0.73, -1.1],
    ]);
  }
  if (rank === 3)
    s.group([0, 0, -0.041], [0, 0, 0], () => lightning(s, 0xffffff), 0.32);
}

function crown(s: Sculpt) {
  const n = 42;
  for (let i = 0; i <= n; i++) {
    const a = (TAU * i) / n,
      x = Math.sin(a),
      z = -Math.cos(a);
    const spike = (0.5 + 0.5 * Math.cos(a * 7)) ** 1.8;
    const index = s.size;
    const r = 0.469 + spike * 0.13;
    s.vertex([x * 0.405, 0.023, z * 0.405], [x, -0.14, z], 0xf18a01, GLOW);
    s.vertex(
      [x * r, 0.342 + spike * 0.396, z * r],
      [x, -0.14, z],
      0xffe438,
      GLOW,
    );
    if (i) s.join(index - 2, index - 1, index + 1, index);
  }
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7;
    s.ball(
      [Math.sin(a) * 0.598, 0.727, -Math.cos(a) * 0.598],
      0.082,
      0xffe35a,
      0.53,
      16,
    );
    s.group(
      [Math.sin(a) * 0.452, 0.25, -Math.cos(a) * 0.452],
      [0, -a, Math.PI / 4],
      () => {
        s.box([0, 0, 0], [0.168, 0.168, 0.064], 0xffff9a, 0.025);
        s.box(
          [0, 0, -0.026],
          [0.135, 0.135, 0.061],
          i === 0 ? 0xff1b58 : 0x16c5ff,
          0.023,
          0.71,
        );
      },
    );
  }
  s.cylinder([0, 0.08, 0], 0.456, 0.14, 0xffb60a, 0.034, 0.32, 32);
  s.ring([0, 0.126, 0], 0.466, 0.027, 0xffed75);
  s.ring([0, 0.014, 0], 0.459, 0.031, gold);
}

function flags(s: Sculpt) {
  for (const side of [-1, 1]) {
    s.group([side * 0.37, 0, 0.43], [0, 0, -side * 0.26], () => {
      s.cylinder([0, 1.22, 0], 0.019, 2.44, 0xe5f3ff, 0, METAL, 12);
      s.ball([0, 2.485, 0], 0.062, gold, 0.48, 16);
      const n = 24;
      for (let j = 0; j <= n; j++) {
        const f = j / n,
          x = f * side * 0.868;
        const z = Math.sin(f * 7.24) * 0.114;
        const tilt = f * 0.061 + Math.sin(f * 6) * 0.042;
        const i = s.size;
        const normal: Point = [side * Math.cos(f * 7.24), 0, -1];
        const color = 0x0b1e49;
        for (let row = 0; row <= 4; row++) {
          s.vertex(
            [x, 2.411 + tilt - row * 0.149, z],
            normal,
            color,
            CHECKS,
            f * 6,
            row,
          );
          if (j && row) s.join(i + row - 6, i + row - 5, i + row, i + row - 1);
        }
      }
    });
  }
}

// All coordinates are relative to the awards stand. Its position adapts
// to the viewport independently of the relative order of the finishers.
export class Podium {
  private stage: Mesh;
  private winners: Mesh[] = [];
  private heights: number[] = [];
  private solo: boolean;
  private start = -1;

  constructor(
    scene: Scene,
    material: Material,
    lineup: Livery[],
    trialMedal?: number,
  ) {
    this.solo = lineup.length === 1;
    const s = new Sculpt();
    flags(s);
    const span = this.solo ? 2.32 : 3.28;
    s.box([0, 0.067, 0], [span, 0.13, 1.25], navy, 0.059, 0.35, 4);
    s.box([0, 0.152, 0], [span - 0.084, 0.079, 1.23], 0x00e7ff, 0.032, 0.53, 4);
    for (let i = 0; i < lineup.length; i++) {
      const rank = trialMedal ?? i;
      const color = metal[rank]!;
      const x = i === 0 ? 0 : i === 1 ? -1.048 : 1.048;
      const width = this.solo ? 1.84 : i === 0 ? 1.172 : 0.893;
      const top = this.solo ? 0.97 : [1.027, 0.814, 0.687][i]!;
      this.heights.push(top);
      s.group([x, 0, 0], [0, 0, 0], () => {
        s.box(
          [0, top / 2 + 0.072, 0],
          [width, top - 0.134, 1.045],
          color,
          0.082,
          0.32,
          5,
        );
        s.box(
          [0, top - 0.089, 0],
          [width + 0.002, 0.088, 1.056],
          color,
          0.037,
          METAL,
          4,
        );
        s.box(
          [0, top - 0.023, 0],
          [width, 0.053, 1.024],
          0xffffff,
          0.023,
          0.24,
          3,
        );
        s.egg(
          [0, top + 0.002, 0],
          [width * 0.423, 0.01, 0.32],
          0x8eb7df,
          0.1,
          24,
        );
        s.group(
          [0, (top + 0.11) * 0.5, -0.545],
          [0, 0, 0],
          () => {
            s.group([0, 0, 0], [Math.PI / 2, 0, 0], () => {
              s.cylinder([0, 0, 0], 0.248, 0.059, navy, 0.024, 0.43, 32);
              s.ring([0, -0.014, 0], 0.236, 0.014, 0xffffff, 0.31, 32);
            });
            numeral(s, rank);
          },
          this.solo ? 1.17 : i === 0 ? 1.08 : 0.857,
        );
      });
      const bar = soapModel(lineup[i]!, true);
      if (rank === 0)
        bar.group(
          [-0.23, 0.573, 0.033],
          [0, 0.016, 0.078],
          () => crown(bar),
          1.13,
        );
      const actor = bar.mesh(scene, material, "finisher");
      actor.position.x = x;
      this.winners.push(actor);
    }
    const rand = seedRandom(243);
    for (let i = 0; i < 31; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (span * 0.5 - 0.33 + rand() * 0.534);
      const z = rand() * 1.42 - 0.71;
      suds(s, x, 0.117 + rand() * 0.137, z, 0.058 + rand() * 0.168);
    }
    for (const side of [-1, 1]) {
      const a = (span * 0.5 - 0.24) * side;
      s.group([a, 0.23, -0.36], [0, 0, -side * 0.17], () => {
        for (let j = 0; j < 4; j++) {
          const h = 0.39 + rand() * 0.37;
          const end = (0.22 + rand() * 0.241) * side;
          const path: Point[] = [];
          for (let i = 0; i < 9; i++) {
            const t = i / 8;
            path.push([
              end * t * t,
              h * t * (1.77 - 0.77 * t),
              0.194 * t + j * 0.104,
            ]);
          }
          s.tube(
            path,
            path.map((_, i) => 0.045 - i * 0.004),
            j % 2 ? 0x74f1ff : 0xdeffff,
            LACQUER,
            8,
          );
          s.ball(
            [end * 1.15, h + 0.025, 0.2 + j * 0.104],
            0.043,
            0xb5fdff,
            0.73,
          );
        }
      });
    }
    this.stage = s.mesh(scene, material, "presentation");
    for (const bar of this.winners) bar.parent = this.stage;
  }

  pose(time: number, ratio: number, motion: boolean) {
    if (this.start < 0) this.start = time;
    const elapsed = time - this.start;
    const scale = Math.min(1.165, Math.max(0.61, ratio * 0.596));
    this.stage.position.set(Math.max(1.37, ratio) * 0.942, 0.055, 0);
    this.stage.scaling.setAll(scale);
    this.stage.rotation.y = Math.min(
      0.26,
      Math.atan(this.stage.position.x / 5.5) * 0.57,
    );
    for (let i = 0; i < this.winners.length; i++) {
      const actor = this.winners[i]!;
      const t = motion ? elapsed : 0;
      const hop = Math.max(0, t - 0.14 * i);
      const pulse = motion
        ? Math.sin(hop * 3.95) ** 2 * Math.exp(-hop * 1.31)
        : 0;
      const size = this.solo ? 0.562 : i === 0 ? 0.396 : 0.303;
      actor.scaling.set(size, size * (1.05 + pulse * 0.056), size);
      actor.rotation.set(
        -0.071 + Math.sin(t * 3) * 0.021,
        (i === 0 ? 0.237 : i === 1 ? -0.148 : 0.39) +
          0.128 * Math.sin(t * 2 + i * 0.31),
        (i === 0 ? 0.053 : i === 1 ? 0.058 : -0.058) +
          Math.sin(t * 3.11 + i) * 0.036,
      );
      actor.position.y =
        this.heights[i]! +
        0.641 * size +
        0.017 * Math.sin(t * 3.95 + i) +
        pulse * (i === 0 ? 0.54 : 0.33);
    }
  }
  dispose() {
    this.stage.dispose();
  }
}

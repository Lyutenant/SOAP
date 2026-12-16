import type { Scene } from "@babylonjs/core/scene";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { pose, wrap, type Pose } from "@soap/physics";
import type { Race } from "../arcade/race";
import { GLOW, METAL, shadowMaterial } from "./finish";
import { Sculpt, TAU, seedRandom, type Point } from "./sculpt";
import { faucet, duck } from "./bath";
import { bread, toaster } from "./props";
import { suds } from "./racer";
import { world } from "./road";

type Motion = (mesh: Mesh, time: number, still: boolean) => void;
type Footprint = { x: number; z: number; r: number };
const ink = 0x102356;
const paper = 0xf5ffff;
const lemon = 0xffd425;
const red = 0xff394d;
const mint = 0x05dcba;
const blue = 0x187bed;

// Slapstick scenery lives entirely outside the racing simulation. Reserve
// shelf space first so the smaller props cannot grow through a moving part.
class Stage {
  readonly scenery = new Sculpt();
  readonly anchor: Pose;
  private shade?: Material;
  private actors: { mesh: Mesh; change: Motion }[] = [];
  constructor(
    private scene: Scene,
    private material: Material,
    private places: Footprint[],
    private race: Race,
    private at: number,
  ) {
    this.anchor = race.loop.sample(at, pose());
  }
  reserve(offset: number, radius: number) {
    const [x, , z] = world(this.anchor, offset);
    this.places.push({ x, z, r: radius });
  }
  place(mesh: Mesh, x: number, y: number, z: number) {
    const a = this.anchor,
      c = Math.cos(a.yaw),
      s = Math.sin(a.yaw);
    mesh.position.set(a.x + c * x + s * z, a.y + y, a.z + c * z - s * x);
    mesh.rotation.y = a.yaw;
  }
  actor(shape: Sculpt, change: Motion, material = this.material) {
    const mesh = shape.mesh(this.scene, material, "animation");
    this.actors.push({ mesh, change });
    return mesh;
  }
  travelingShadow(mover: Mesh, radius: number) {
    const shadow = new Sculpt();
    shadow.quad(
      [-radius, 0, -radius],
      [radius, 0, -radius],
      [radius, 0, radius],
      [-radius, 0, radius],
      [0, 1, 0],
      ink,
      0.237,
    );
    this.shade ??= shadowMaterial(this.scene);
    this.actor(
      shadow,
      (m) => {
        const a = this.anchor;
        const along =
          (mover.position.x - a.x) * Math.sin(a.yaw) +
          (mover.position.z - a.z) * Math.cos(a.yaw);
        m.position.copyFrom(mover.position);
        m.position.y = a.y + along * a.slope + 0.107;
        m.rotation.set(-Math.atan(a.slope), a.yaw, 0);
        m.scaling.setAll(0.82 + (mover.position.y - a.y) * 0.012);
      },
      this.shade,
    );
  }
  build() {
    const mesh = this.scenery.mesh(this.scene, this.material, "landmark");
    this.place(mesh, 0, 0, 0);
    mesh.freezeWorldMatrix();
  }
  update(time: number, still: boolean) {
    const loop = this.race.loop;
    const near =
      wrap(this.at - this.race.player.bar.distance + 35, loop.length) < 203;
    for (const { mesh, change } of this.actors) {
      mesh.isVisible = near;
      if (near) change(mesh, time, still);
    }
  }
}

function cascade(stage: Stage, offset: number, w: number, water: Material) {
  const s = stage.scenery;
  const side = Math.sign(offset),
    base = side * (w + 7.8);
  const scale = Math.abs(base - offset) / 2.84;
  const h = scale * 2.98 - 0.44;
  stage.reserve(base, 10);
  s.box([base, -3, 0], [11.72, 6, scale * 4.76], 0x6ddae6, 0.6, 0.51);
  s.group(
    [base, -0.44, 0],
    [0, (side * Math.PI) / 2, 0],
    () => faucet(s),
    scale,
  );
  // The stream hits a speed pad. Keep the center transparent for the
  // trailing camera at the exact moment the bar crosses the spray.
  const stream = new Sculpt();
  stream.lathe(
    [0, 0, 0],
    [
      [0.04, 1.75],
      [0.35, 1.45],
      [1.19, 0.755],
      [h * 0.5, 0.911],
      [h, scale * 0.242],
    ],
    0x2bdfff,
    0.91,
    22,
  );
  for (let j = 0; j < 5; j++) {
    const angle = (j * TAU) / 5;
    const x = Math.cos(angle),
      z = Math.sin(angle);
    stream.tube(
      [
        [1.25 * x, 0.24, z * 1.25],
        [x * 0.75, 1.18, z * 0.75],
        [x, h, z],
      ],
      [0.18, 0.074, 0.11],
      0xeaffff,
      GLOW,
      6,
    );
  }
  stage.actor(
    stream,
    (m, t, still) => {
      stage.place(m, offset, 0, 0);
      if (!still) m.rotation.y += t * 1.17;
    },
    water,
  );
  const splash = new Sculpt();
  const rand = seedRandom(196);
  for (let i = 0; i < 24; i++) {
    const angle = (i * TAU) / 24,
      r = 1.66 + rand() * 0.45;
    const x = Math.cos(angle),
      z = Math.sin(angle);
    if (i % 2 === 0) suds(splash, x * r, 0.21, z * r, 0.17 + rand() * 0.19);
    const y = 0.51 + rand() * 1.374;
    splash.tube(
      [
        [x * 0.83, 0.11, z * 0.83],
        [x * 1.29, y * 0.57, z * 1.29],
        [x * 1.82, y * 0.79, z * 1.82],
      ],
      [0.19, 0.114, 0.017],
      i % 2 === 0 ? 0x8cefff : paper,
      0.77,
      6,
    );
    splash.ball(
      [x * 2.07, y + 0.07, z * 2.07],
      0.074 + rand() * 0.1,
      paper,
      0.82,
      8,
    );
  }
  stage.actor(splash, (m, t, still) => {
    stage.place(m, offset, 0, 0);
    if (!still) m.rotation.y += t * 0.773;
    m.scaling.y = still ? 1 : 1 + 0.14 * Math.sin(t * 14);
  });
}

function breakfast(stage: Stage, w: number) {
  const s = stage.scenery;
  const edge = w + 8.8;
  for (const side of [-1, 1]) {
    const x = edge * side;
    stage.reserve(x, 10);
    s.box([x, -4, 0], [15, 7, 11], 0xd67b39, 0.73);
    s.group([x, -0.53, 0], [0, side * 0.27, 0], () => toaster(s, false), 5.68);
    // A slice sails from one slot to the other. The whole span above
    // the guardrails stays clear, even at the apex of a ramp jump.
    const slice = new Sculpt();
    slice.group([0, -4.12, 0], [0, 0, 0], () => bread(slice, true), 4.5);
    slice.group([0, 1.957, -1.174], [0, 0, 0.28], () =>
      slice.box([0, 0, 0], [2.56, 1.63, 0.4], lemon, 0.194, 0.62),
    );
    for (const d of [-1, 1])
      slice.ball([d * 1.6, -0.18, -1.21], 0.266, ink, 0.55);
    slice.tube(
      [
        [-0.7, -0.87, -1.21],
        [-0.43, -1.22, -1.21],
        [0, -1.37, -1.21],
        [0.43, -1.22, -1.21],
        [0.7, -0.87, -1.21],
      ],
      0.108,
      ink,
      0.18,
    );
    const toast = stage.actor(slice, (m, t, still) => {
      const phase = still
        ? side === 1
          ? 0.18
          : 0.89
        : t * 0.421 + (side === 1 ? 0 : 0.5);
      const u = phase - Math.floor(phase);
      const f = Math.max(0, Math.min(1, (u - 0.13) / 0.74));
      const dir = Math.floor(phase) % 2 === 0 ? side : -side;
      stage.place(
        m,
        dir * edge * (1 - 2 * f),
        6.99 + f * (1 - f) * 22.8,
        side * 2.08,
      );
      m.rotation.z = dir * f * TAU;
    });
    stage.travelingShadow(toast, 5.48);
  }
}

function mailRun(stage: Stage, w: number) {
  const s = stage.scenery;
  for (const side of [-1, 1]) {
    const x = (w + 3.72) * side;
    stage.reserve(x, 5.5);
    s.lathe(
      [x, 0, 0],
      [
        [-5, 1.78],
        [0, 1.78],
        [0.2, 1.59],
        [10.2, 1.59],
        [10.39, 1.6],
      ],
      side > 0 ? blue : lemon,
      0.39,
      8,
    );
    s.cylinder([x, 10.5, 0], 1.667, 1.93, 0xffffff, 0.194, METAL, 16);
    for (const y of [9.9, 10.22, 10.77, 11.1])
      s.ring([x, y, 0], 1.693, 0.07, ink, 0.19, 16);
    s.cylinder([x, 12.21, 0], 1.569, 1.92, 0xff7274, 0.27, 0.47, 16);
  }
  const width = w + 6;
  s.box([0, 11.695, 0], [width * 2, 1.908, 2.43], lemon, 0.2);
  for (let i = -13; i <= 13; i++) {
    const h = i % 5 === 0 ? 1.23 : i % 2 ? 0.491 : 0.798;
    s.box(
      [(i * (width - 1)) / 13, 10.898 + h / 2, -1.225],
      [0.106, h, 0.03],
      0x963d26,
    );
  }
  const plane = new Sculpt();
  const nose: Point = [0, 0.63, -6.33];
  for (const side of [-1, 1]) {
    const edge: Point = [side * 6.22, 2.21, 4.09],
      fold: Point = [side * 1.18, 0.831, 2.18];
    plane.quad(nose, edge, fold, fold, [-0.26 * side, 1, -0.04], paper, 0.21);
    plane.quad(
      nose,
      fold,
      [0, -1.33, 4.28],
      [0, -1.33, 4.28],
      [side, -0.43, -0.15],
      0xaee1ff,
      0.21,
    );
    plane.tube([nose, edge], 0.067, 0x2378fe, 0.33, 5);
    plane.tube([nose, fold], 0.047, 0x467cf4, 0.22, 5);
  }
  plane.group([0, 0.47, 0.54], [0, 0, 0], () => duck(plane), 1.48);
  stage.actor(plane, (m, t, still) => {
    const a = still ? 0.2 : t * 1.467;
    stage.place(
      m,
      5.54 * Math.sin(a),
      8.14 + 0.328 * Math.sin(a * 2),
      4.98 + 1.632 * Math.cos(a),
    );
    m.scaling.setAll(0.724);
    m.rotation.y -= Math.cos(a) * 0.55;
    m.rotation.z = Math.sin(a) * 0.374;
    m.rotation.x = 0.127 * Math.cos(a * 2);
  });
}

function dryer(stage: Stage, w: number) {
  const s = stage.scenery;
  const radius = w + 3.48;
  const paint = [0x3a275e, 0x352054, 0x452e68, 0x2b3267];
  const y = 2.74;
  for (const side of [-1, 1]) {
    const x = (radius + 3.7) * side;
    stage.reserve(x, 8.4);
    s.box([x, 5.18, 0], [8.27, 24.77, 15.7], paper, 0.74, 0.48);
    s.box([x, 15.01, -7.94], [7.34, 2.927, 0.342], ink, 0.157);
    for (const offset of [-1.47, 1.47]) {
      s.group([x + offset, 15.11, -8.1], [Math.PI / 2, 0, 0], () =>
        s.cylinder([0, 0, 0], 0.826, 0.85, offset > 0 ? mint : 0xff3c93, 0.12),
      );
    }
  }
  s.box([0, 16.34, 0], [radius * 2 + 3, 2.395, 15.46], paper, 0.343);
  const cylinder = new Sculpt();
  for (let j = 0; j < 28; j++) {
    const a = (j / 28) * TAU;
    cylinder.group([0, 0, 0], [0, 0, a], () => {
      cylinder.box(
        [0, radius + 0.11, 0],
        [radius * 0.236, 0.46, 15.69],
        paint[j % 4]!,
      );
      for (let i = 0; i < 6; i++) {
        cylinder.egg(
          [0, radius - 0.13, -6.9 + 2.67 * i],
          [0.698, 0.065, 0.698],
          0x12174d,
          0.18,
          8,
        );
      }
      if (j % 4 === 0) {
        cylinder.box(
          [0, radius - 0.34, 0],
          [1.276, 0.41, 14.68],
          0x8ee3e5,
          0.147,
          0.28,
        );
        cylinder.box(
          [0, radius - 0.54, 0],
          [0.44, 0.095, 14.61],
          mint,
          0,
          GLOW,
        );
        cylinder.box(
          [0, radius, -7.88],
          [2.646, 0.75, 0.29],
          j % 8 ? 0xf62f9e : 0x28fce9,
          0.104,
          GLOW,
        );
      }
    });
  }
  for (const z of [-7.91, 7.91]) {
    s.group([0, y, z], [Math.PI / 2, 0, 0], () => {
      s.ring([0, 0, 0], radius + 1.135, 1.184, 0xccedff, METAL, 48);
      s.ring(
        [0, Math.sign(z) * 1.16, 0],
        radius + 0.887,
        0.215,
        0x2a224f,
        0.41,
        48,
      );
    });
  }
  stage.actor(cylinder, (m, t, still) => {
    stage.place(m, 0, y, 0);
    m.rotation.z = still ? 0 : t * 0.947;
  });
}

function playtime(stage: Stage, w: number) {
  const s = stage.scenery;
  const color = [blue, red, mint, lemon];
  for (const side of [-1, 1]) {
    const x = (w + 5.72) * side;
    stage.reserve(x, 6.83);
    for (let i = 0; i < 3; i++) {
      const shade = color[(i + (side === 1 ? 1 : 0)) % 4]!;
      s.box([x, -3.44 + i * 2.914, 0], [8.71, 2.9, 7.82], shade, 0.34, 0.51);
      if (i === 2)
        for (const u of [-1, 0, 1])
          for (const v of [-1, 1]) {
            s.cylinder(
              [x + u * 2.73, 4.227, v * 1.56],
              1.018,
              1,
              shade,
              0.12,
              0.57,
              12,
            );
          }
    }
  }
  const ball = new Sculpt();
  // Segmented beach ball stitched along meridians.
  const palette = [red, paper, lemon, paper, blue, paper, mint, paper];
  const n = 14;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j <= n; j++) {
      const lat = (j / n - 0.5) * Math.PI;
      for (let k = 0; k <= 6; k++) {
        const a = ((i + k / 6) * TAU) / 8;
        const normal: Point = [
          Math.cos(lat) * Math.cos(a),
          Math.sin(lat),
          Math.cos(lat) * Math.sin(a),
        ];
        const r = 3.31 + Math.sin((k * Math.PI) / 6) * 0.117;
        const idx = ball.size;
        ball.vertex(
          [normal[0] * r, normal[1] * r, normal[2] * r],
          normal,
          palette[i]!,
          0.57,
        );
        if (k && j) ball.join(idx - 8, idx - 7, idx, idx - 1);
      }
    }
  }
  for (const side of [-1, 1])
    ball.cylinder([0, side * 3.314, 0], 0.738, 0.106, blue, 0.051);
  const bouncer = stage.actor(ball, (m, t, still) => {
    const a = still ? 0.24 : t * 0.94;
    const u = a - Math.floor(a);
    const side = Math.floor(a) % 2 ? -1 : 1;
    stage.place(
      m,
      side * (2 * u - 1) * (w + 5.72),
      8.13 + u * (1 - u) * 11.01,
      0,
    );
    m.rotation.x = 1.17;
    m.rotation.z = a * 2.02;
  });
  stage.travelingShadow(bouncer, 4.77);
}

function equalizer(stage: Stage, w: number) {
  const s = stage.scenery;
  const pink = 0xff26b1,
    cyan = 0x21ffff;
  const width = w + 2.74;
  for (const side of [-1, 1]) {
    const x = width * side,
      paint = side < 0 ? cyan : pink;
    stage.reserve(x, 4.7);
    s.box([x, 4.1, 0], [3.31, 17.18, 3.8], 0x250a58, 0.56);
    for (const dx of [-1.32, 1.32])
      s.box([x + dx, 4.1, -1.94], [0.16, 16.46, 0.174], paint, 0.07, GLOW);
    for (let i = 0; i < 11; i++) {
      s.box(
        [x, 0.6 + i * 1.06, -1.93],
        [1.94, 0.38, 0.25],
        i % 2 ? pink : cyan,
        0.07,
        GLOW,
      );
    }
  }
  s.box([0, 11, 0], [width * 2 + 4, 6.98, 3.31], 0x140d37, 0.497);
  for (const y of [7.81, 14.22])
    s.box(
      [0, y, -1.714],
      [width * 2 + 3, 0.16, 0.09],
      y > 10 ? pink : cyan,
      0,
      GLOW,
    );
  for (let i = -7; i <= 7; i++) {
    const bar = new Sculpt();
    const x = i * 1.506;
    bar.box(
      [x, 2.65, 0],
      [1.169, 5.3, 0.17],
      i % 3 ? cyan : pink,
      0.08,
      GLOW,
      1,
    );
    bar.box([x, 5.662, 0], [1.17, 0.3, 0.17], paper, 0, GLOW);
    stage.actor(bar, (m, t, still) => {
      stage.place(m, 0, 8.18, -1.827);
      const beat = still ? 0 : (t * TAU * 141) / 60;
      m.scaling.y =
        0.56 +
        0.24 * Math.sin(beat + i * 0.79) +
        0.158 * Math.cos(i * 2.95 + beat * 0.5);
    });
  }
  // The dark crossbars leave gaps between the moving bands of LEDs.
  for (let j = 1; j <= 10; j++)
    s.box(
      [0, 8.034 + j * 0.558, -1.96],
      [2 * width + 3, 0.109, 0.157],
      0x140d37,
      0,
      GLOW,
    );
}

export class Attractions {
  readonly footprints: Footprint[] = [];
  private stages: Stage[] = [];
  constructor(scene: Scene, material: Material, race: Race, water?: Material) {
    const w = race.loop.width * 0.5,
      length = race.loop.length;
    const at = (fraction: number) => {
      const stage = new Stage(
        scene,
        material,
        this.footprints,
        race,
        length * fraction,
      );
      this.stages.push(stage);
      return stage;
    };
    switch (race.track.room) {
      case "bath":
        for (const f of race.features) {
          if (f.kind === "pad" && water && Math.abs(f.offset) > w * 0.41) {
            cascade(at((f.at - 3.33) / length), f.offset, w, water);
          }
        }
        break;
      case "kitchen":
        breakfast(at(0.439), w);
        break;
      case "office":
        mailRun(at(0.2), w);
        break;
      case "laundry":
        dryer(at(0.844), w);
        break;
      case "toys":
        playtime(at(0.474), w);
        break;
      case "arcade":
        equalizer(at(0.757), w);
        break;
    }
    for (const stage of this.stages) stage.build();
  }
  update(t: number, calm: boolean) {
    for (const stage of this.stages) stage.update(t, calm);
  }
}

import { Podium } from "./podium";
import { lens } from "./lens";
import { Scene } from "@babylonjs/core/scene";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Sculpt, seedRandom } from "./sculpt";
import type { Point } from "./sculpt";
import { candy, shadowMaterial, GLOW, CHECKS, FOAM, TILES } from "./finish";
import { type Livery, PINK, soapModel, suds } from "./racer";
import { bottle, duck, faucet, plant } from "./bath";

function bathroom(s: Sculpt) {
  s.quad(
    [-26, 0, -9],
    [26, 0, -9],
    [26, 0, 24],
    [-26, 0, 24],
    [0, 1, 0],
    0x0898dd,
    TILES,
    21,
    14,
  );
  s.quad(
    [-28, 0, 17],
    [28, 0, 17],
    [28, 27, 17],
    [-28, 27, 17],
    [0, 0, -1],
    0x029ddd,
    TILES,
    22,
    11,
  );
  s.box([0, 0.55, 15], [52, 1.12, 3], 0x98f2ff, 0.31);
  // A sunlit, mullioned window behind the tub.
  s.box([3, 7.2, 16.5], [13, 9, 0.63], 0xf6fff7, 0.27, 0.26);
  s.box([3, 7.2, 16.05], [12.28, 8.28, 0.3], 0xfffee6, 0, GLOW);
  for (const x of [-0.1, 3, 6.1])
    s.box([x, 7.2, 15.71], [0.27, 8.723, 0.27], 0xffffff, 0.052);
  s.box([3, 7.3, 15.75], [12.5, 0.241, 0.45], 0xffffff, 0.046);
  s.box([3, 2.58, 15.15], [13.8, 0.437, 1.77], 0xffffff, 0.17);
  s.group(
    [9.27, 0, 8.8],
    [0, -0.17, 0],
    () => bottle(s, 0x9967fa, 0x5132ad, true),
    1.51,
  );
  s.group(
    [7.74, 0, 9.21],
    [0, 0.18, 0],
    () => bottle(s, 0xff7258, 0xffda36, false),
    1.15,
  );
  s.group(
    [8.4, 0, 5.62],
    [0, 0.17, 0],
    () => bottle(s, 0x19e8ba, 0x018dbf, true),
    1.4,
  );
  s.group(
    [-6.4, 0, 8.29],
    [0, -0.8, 0],
    () => bottle(s, 0x35ddac, 0x2f88d2, true),
    1.73,
  );
  s.group(
    [-3.54, 0, 8.44],
    [0, 0.61, 0],
    () => bottle(s, 0x2d96ff, 0x54edfe, false),
    1.41,
  );
  s.group([-1.089, 0, 9], [0, 0.65, 0], () => faucet(s), 1.08);
  s.group([6.8, 2.8, 14.5], [0, 0.212, 0], () => plant(s, 0xff8161), 1.066);
  s.group([1.185, 0.035, 4.2], [0, 0.39, 0.08], () => duck(s, true), 1.815);
  // Checkered porcelain border recedes toward the edge of the bath.
  s.group([0, 0, 3.44], [0, -0.59, 0], () => {
    s.quad(
      [-22, 0.01, -0.53],
      [22, 0.01, -0.53],
      [22, 0.01, 0.53],
      [-22, 0.01, 0.53],
      [0, 1, 0],
      0x103f8f,
      CHECKS,
      125,
      3,
    );
    for (const z of [-0.6, 0.6])
      s.box([0, 0.013, z], [44, 0.011, 0.103], 0xffc00d);
  });
  const rand = seedRandom(723);
  for (let i = 0; i < 55; i++) {
    const x = rand() * 18 - 9,
      z = 5 + rand() * 1.55;
    suds(s, x, 0.158, z, 0.118 + rand() * 0.288);
  }
}

function wake(s: Sculpt) {
  const rand = seedRandom(848);
  for (let i = 0; i < 53; i++) {
    const t = i / 52;
    const x = 0.156 + 4.1 * t;
    const y = 0.134 + 0.062 * Math.sin(t * 27) + 0.42 * t;
    const z = -0.388 + (t - 0.17) ** 2 * 3.25;
    const r = 0.139 + rand() * 0.184;
    suds(s, x, y, z, r, true);
    s.egg(
      [x, y * 0.63, z - 0.5 * rand()],
      [r * 0.89, r * 0.54, r],
      0xf1fcff,
      FOAM,
    );
    s.ball(
      [x, y + 0.23 + rand() * 0.19, z],
      0.021 + rand() * 0.068,
      0xffffff,
      FOAM,
    );
  }
  for (let j = 0; j < 22; j++) {
    const path: Point[] = [],
      radii: number[] = [];
    const rise = j < 11 ? 0.08 + rand() * 0.48 : 1 + rand() * 1.45;
    const width = 0.06 + rand() * 0.153;
    const start = 1.34 + rand() * 0.96;
    const depth = rand() * 0.92;
    const advance = 1.56 + rand() * 2.52;
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      path.push([
        start + t * advance,
        0.19 + t * rise * (2.11 - t),
        depth + 1.6 * t * t,
      ]);
      radii.push(width * (1 - t * 0.93));
    }
    s.tube(path, radii, j % 3 === 0 ? 0x72eeff : 0xe2ffff, 0.93, 10);
    s.ball(path[12]!, 0.049 + rand() * 0.074, 0xecfeff, 0.68, 18);
  }
  for (let i = 0; i < 85; i++) {
    const x = 0.391 + rand() * 4.35;
    const height = Math.min(2.21, Math.abs(x - 1.365) * 1.25);
    s.ball(
      [x, 0.297 + height * rand(), 0.16 + rand() * 2.37],
      0.012 + rand() ** 2 * 0.088,
      0xebfbff,
      0.8,
      12,
    );
  }
}

export class Showcase {
  readonly scene: Scene;
  private camera: FreeCamera;
  private hero;
  private trail;
  private shadow;
  private room;
  private livery = PINK;
  private podium?: Podium;
  motion = true;
  angle = 0;
  setBar(livery: Livery) {
    if (livery === this.livery) return;
    const mat = this.hero.material!;
    this.hero.dispose();
    this.hero = soapModel(livery, true).mesh(this.scene, mat, "soap");
    this.livery = livery;
  }
  constructor(private engine: Engine) {
    const scene = (this.scene = new Scene(engine));
    scene.clearColor = new Color4(0.1, 0.81, 1, 1);
    scene.skipPointerMovePicking = true;
    const camera = (this.camera = new FreeCamera(
      "studio",
      new Vector3(0, 1.55, -5.52),
      scene,
    ));
    camera.fov = 0.766;
    camera.minZ = 0.08;
    lens(camera);
    const lighting = { haze: 0xcdfcff, fog: 0.021, fill: 0x586eb3 };
    const mat = candy(scene, lighting);
    const hall = new Sculpt();
    bathroom(hall);
    this.room = hall.mesh(
      scene,
      candy(scene, { ...lighting, focus: 1 }),
      "bathroom",
    );
    const foam = new Sculpt();
    wake(foam);
    this.trail = foam.mesh(scene, mat, "bow wave");
    this.hero = soapModel(PINK, true).mesh(scene, mat, "Rosie");
    const shade = new Sculpt();
    shade.quad(
      [-1.85, 0, -1.72],
      [1.85, 0, -1.72],
      [1.85, 0, 1.72],
      [-1.85, 0, 1.72],
      [0, 1, 0],
      0x002782,
      0.57,
    );
    this.shadow = shade.mesh(scene, shadowMaterial(scene), "shadow");
  }
  present(lineup: Livery[], trialMedal?: number) {
    this.clearPodium();
    this.podium = new Podium(
      this.scene,
      this.hero.material!,
      lineup,
      trialMedal,
    );
    this.hero.isVisible = false;
  }
  clearPodium() {
    this.podium?.dispose();
    this.podium = undefined;
    this.hero.isVisible = true;
    this.shadow.scaling.setAll(1);
  }
  render(time: number, garage = false) {
    const t = this.motion ? time : 0;
    const ratio = this.engine.getAspectRatio(this.camera);
    const camera = this.camera;
    camera.fov = Math.max(0.755, 2 * Math.atan(0.57 / ratio));
    if (this.podium) {
      camera.position.set(0, 1.88, -5.52);
      camera.setTarget(new Vector3(0.02, 1.13, 0));
      camera.rotation.z = 0;
      this.room.position.x = (ratio - 1.75) * 1.135;
      this.trail.isVisible = false;
      this.podium.pose(time, ratio, this.motion);
      this.shadow.position.set(Math.max(1.37, ratio) * 0.942, 0.016, 0);
      this.shadow.rotation.y = 0.2;
      this.shadow.scaling.set(1.39, 1, 0.85);
      this.scene.render();
      return;
    }
    camera.position.set(0, 1.798, -5.52);
    camera.setTarget(new Vector3(0.022, 1.434, 0));
    camera.rotation.z = -0.113;
    const x = Math.max(1.452, ratio) * (garage ? 0.974 : 0.895);
    const scale = garage ? 0.868 : 1;
    this.hero.position.set(x, 1.34 + 0.028 * Math.sin(t * 2.16), 0);
    this.hero.rotation.set(
      -0.306 + 0.014 * Math.sin(t * 1.42),
      0.689 + this.angle + 0.026 * Math.sin(t * 1.15),
      0.145 + 0.024 * Math.sin(t * 1.64),
    );
    this.hero.scaling.set(scale, 1.106 * scale, scale);
    this.shadow.position.set(x, 0.016, 0);
    this.shadow.rotation.y = this.hero.rotation.y;
    this.room.position.x = (ratio - 1.75) * 1.135;
    this.trail.position.set(x - 1.54, 0.012 * Math.cos(t * 3), 0);
    this.trail.isVisible = !garage;
    this.scene.render();
  }
}

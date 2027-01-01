import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import type { Engine } from "@babylonjs/core/Engines/engine";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { bathroom } from "./bathroom/plan";
import { rubberDuck } from "./bathroom/props";
import { CM, type Plan } from "./kit/plan";
import { furnish, lightUp, shade } from "./kit/scene";
import { lens } from "./lens";
import { dish, METALS, STEPS, steps } from "./podium";
import { type Livery, PINK, soapModel } from "./racer";
import { Sculpt, type Point } from "./sculpt";

/** The bathroom of The Plunge early in the morning, when the sun is so low that
 * it reaches the bath. */
const MORNING: Plan = {
  ...bathroom,
  sunshine: [3.7, 2.8, 1.8],
  furnish(hands) {
    bathroom.furnish(hands);
    // Floats where the camera sees it.
    hands.s.group(DUCK, [0, 2.2, 0.04], () => rubberDuck(hands.s), CM);
  },
  light: {
    ...bathroom.light,
    sun: { ...bathroom.light.sun, toward: [0.416, 0.193, 0.888] },
  },
};
/** On the tray across the bath, at the end without the book. */
const TRAY: Point = [-30.2, 21.64, -27.3];

const DUCK: Point = [-37, 12.7, -50];

interface Shot {
  /** What it shows, and where the camera is from there. */
  at: Point;
  from: Point;
  /** Where that is on the screen, from the middle to the right edge. */
  right: number;
  /** How far down the screen its middle is, in units. */
  rise: number;
  fov: number;
}
const MENU: Shot = {
  at: TRAY,
  from: [0.17, 5.2, 8.6],
  right: 0.42,
  rise: 1.4,
  fov: 0.75,
};
const GARAGE: Shot = { ...MENU, right: 0.5, rise: 0.7 };
const CEREMONY: Shot = {
  at: STEPS[0],
  from: [19, 9.2, -0.6],
  right: 0.44,
  rise: 0.5,
  fov: 0.66,
};
/** On a phone held upright the soap is in the middle, between the heading and
 * the buttons. */
const UPRIGHT: Record<"menu" | "garage" | "ceremony", Shot> = {
  menu: { ...MENU, right: 0, rise: 0.15, fov: 0.92 },
  garage: { ...GARAGE, right: 0, rise: -1.4, fov: 0.84 },
  ceremony: { ...CEREMONY, right: 0, rise: -6.5, fov: 1 },
};
const WIDE: typeof UPRIGHT = {
  menu: MENU,
  garage: GARAGE,
  ceremony: CEREMONY,
};
/** Half the height of a bar. */
const HALF = 0.58;

/** The room behind the menus, with a soap in it. */
export class Showcase {
  readonly scene: Scene;
  motion = true;
  /** Whether it's shown on a phone held upright. */
  upright = false;
  /** How far the player has turned the soap in the garage. */
  angle = 0;
  private readonly camera: FreeCamera;
  private readonly looks;
  private readonly rigs;
  private readonly shadows: Mesh[];
  private hero: Mesh;
  private livery = PINK;
  /** The soaps on the podium and their dishes. */
  private winners: Mesh[] = [];
  private dishes: Mesh[] = [];

  constructor(private engine: Engine) {
    const room = furnish(engine, MORNING);
    const scene = (this.scene = room.scene);
    const podium = new Sculpt();
    steps(podium);
    const places = [TRAY, ...STEPS];
    // The soaps move, so something smaller casts their shadows for them. It
    // also tells how bright it is there.
    const casters = places.map(([x, y, z]) => {
      const s = new Sculpt();
      s.egg([x, y + HALF, z], [0.88, 0.5, 0.88], 0, 0, 24);
      return s.mesh(scene, room.waiting, "caster");
    });
    const stand = podium.mesh(scene, room.waiting, "steps");
    const { looks, lights } = lightUp(
      room,
      MORNING,
      [stand, ...casters].map((mesh) => [mesh, "solid"]),
      [],
      true,
    );
    this.looks = looks;
    stand.material = looks.solid;
    this.rigs = casters.map((mesh, i) => {
      const material = looks.moving();
      material.setVector4("lit", above(mesh, lights[i + 1]!));
      mesh.dispose();
      return material;
    });
    this.shadows = places.map(([x, y, z]) => {
      const mesh = shade(scene, 0.5);
      mesh.position.set(x, y + 0.02, z);
      mesh.scaling.set(1.05, 1, 0.75);
      // As the cloths and the dishes lie.
      mesh.rotation.y = Math.PI / 2;
      return mesh;
    });
    this.hero = soapModel(PINK).mesh(scene, this.rigs[0]!, "soap");
    this.camera = new FreeCamera("studio", new Vector3(), scene);
    this.camera.minZ = 0.3;
    this.camera.maxZ = 480;
    lens(this.camera);
    this.clearPodium();
  }

  /** Whether the next picture is complete. The scene itself doesn't know when
   * its reflections are drawn. */
  get ready() {
    return (
      this.scene.isReady() &&
      this.scene.customRenderTargets.every((t) => t.refreshRate === 0)
    );
  }

  setBar(livery: Livery) {
    if (livery === this.livery) return;
    this.hero.dispose();
    this.hero = soapModel(livery).mesh(this.scene, this.rigs[0]!, "soap");
    this.livery = livery;
  }

  /** Puts up to three soaps on the podium. A lone one stands in a dish made of
   * the medal it won, from 0 for gold to 3 for none. */
  present(lineup: Livery[], trialMedal?: number) {
    this.clearPodium();
    for (const [i, livery] of lineup.entries()) {
      const material = this.rigs[i + 1]!;
      const s = new Sculpt();
      dish(s, METALS[trialMedal ?? i]!);
      const under = s.mesh(this.scene, material, "dish");
      under.position.set(...STEPS[i]!);
      this.dishes.push(under);
      this.winners.push(soapModel(livery).mesh(this.scene, material, "soap"));
      this.shadows[i + 1]!.isVisible = true;
    }
  }
  clearPodium() {
    for (const mesh of [...this.winners, ...this.dishes]) mesh.dispose();
    this.winners = [];
    this.dishes = [];
    for (const mesh of this.shadows.slice(1)) mesh.isVisible = false;
  }

  render(time: number, garage = false) {
    const t = this.motion ? time : 0;
    const shots = this.upright ? UPRIGHT : WIDE;
    const shot =
      shots[this.winners.length ? "ceremony" : garage ? "garage" : "menu"];
    this.frame(shot, t);
    // Turned to the camera, and a little to the side.
    const facing = ([x, , z]: Point) => Math.atan2(-x, -z);
    const [x, y, z] = TRAY;
    this.hero.position.set(x, y + HALF, z);
    this.hero.rotation.y =
      facing(shot.from) +
      (garage ? 0.5 + this.angle : 0.42 + 0.16 * Math.sin(t * 0.45));
    this.shadows[0]!.rotation.y = this.hero.rotation.y;
    for (const [i, bar] of this.winners.entries()) {
      const [x, y, z] = STEPS[i]!;
      bar.position.set(x, y + 0.2 + HALF, z);
      bar.rotation.y = facing(shot.from) + [0.12, 0.3, -0.3][i]!;
    }
    this.looks.flow(t);
    this.scene.render();
  }

  private frame({ at, from, right, rise, fov }: Shot, t: number) {
    const { camera } = this;
    const ratio = this.engine.getAspectRatio(camera);
    // A narrow window shows more above and below instead of less beside it.
    // Without anything beside the soap there's no need.
    const taller = right ? Math.max(1, 1.7 / ratio) : 1;
    camera.fov = 2 * Math.atan(Math.tan(fov / 2) * taller);
    const [x, y, z] = at;
    camera.position.set(
      x + from[0] + 0.16 * Math.sin(t * 0.21),
      y + from[1] + 0.1 * Math.sin(t * 0.29),
      z + from[2] + 0.12 * Math.sin(t * 0.17),
    );
    camera.setTarget(new Vector3(x, y + rise, z));
    camera.rotation.y -= Math.atan(right * ratio * Math.tan(camera.fov / 2));
    const far = Math.hypot(...from);
    this.looks.focus(far * 1.25, far * 9);
  }
}

/** The light on something: a part of what falls on its top, as its sides get
 * less. */
function above(mesh: Mesh, light: Float32Array) {
  const normals = mesh.getVerticesData(VertexBuffer.NormalKind)!;
  const sum = new Vector4();
  let count = 0;
  for (let i = 0; i * 3 < normals.length; i++) {
    if (normals[i * 3 + 1]! < 0.5) continue;
    sum.addInPlace(Vector4.FromArray(light, i * 4));
    count++;
  }
  return sum.scaleInPlace(0.66 / count);
}

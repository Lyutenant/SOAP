import type { Material } from "@babylonjs/core/Materials/material";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { frame, wrap } from "@soap/physics";
import type { Race } from "../../arcade/race";
import { Sculpt, type Point } from "../sculpt";
import { shade } from "./scene";
import { METAL } from "./surface";

const RADIUS = 1.2;
/** Height of the middle above the road, and how far it bobs. */
const HEIGHT = 1.6;
const BOB = 0.16;
const BRASS = 0xffcf5a;
/** Corners of the bolt, and half its thickness. */
const BOLT = [
  [0.17, 0.66],
  [-0.38, -0.08],
  [-0.05, -0.08],
  [-0.17, -0.66],
  [0.38, 0.08],
  [0.05, 0.08],
] as const;
const THICK = 0.09;
/** A popped bubble is back for the next lap once the bar is this far past, where
 * looking back can't show it. */
const BEHIND = 150;

function bolt() {
  const s = new Sculpt();
  const finish = METAL + 0.25;
  const corner = (i: number, z: number): Point => [...BOLT[i % 6]!, z];
  for (const z of [-THICK, THICK])
    for (const [a, b, c, d] of [
      [0, 1, 2, 5],
      [2, 3, 4, 5],
    ] as const)
      s.quad(
        corner(a, z),
        corner(b, z),
        corner(c, z),
        corner(d, z),
        [0, 0, z],
        BRASS,
        finish,
      );
  for (const [i, [x, y]] of BOLT.entries()) {
    const [u, v] = BOLT[(i + 1) % 6]!;
    s.quad(
      corner(i, -THICK),
      corner(i + 1, -THICK),
      corner(i + 1, THICK),
      corner(i, THICK),
      [y - v, u - x, 0],
      BRASS,
      finish,
    );
  }
  return s;
}

/** The boosts on the road: soap bubbles with a brass bolt inside. */
export class Bubbles {
  private readonly made: {
    index: number;
    shell: Mesh;
    bolt: Mesh;
    under: Mesh;
  }[];
  private readonly here = frame();

  /** `solid` and `film` take their light from the mesh, like the furniture. */
  constructor(
    scene: Scene,
    { features, loop }: Race,
    solid: Material,
    film: Material,
    lightAt: (distance: number, offset: number, channel: number) => number,
  ) {
    const dark = shade(scene, 0.3);
    this.made = features.flatMap(({ kind, at, offset }, index) => {
      if (kind !== "bubble") return [];
      const ball = new Sculpt();
      ball.ball([0, 0, 0], RADIUS, 0xffffff, 0, 28);
      const light = [0, 1, 2, 3].map((i) => lightAt(at, offset, i));
      const place = (shape: Sculpt, material: Material, name: string) => {
        const mesh = shape.mesh(scene, material, name);
        const lit = new Float32Array(mesh.getTotalVertices() * 4);
        for (let i = 0; i < lit.length; i++) lit[i] = light[i % 4]!;
        mesh.setVerticesData("lit", lit, false, 4);
        return mesh;
      };
      const under = dark.clone("shadow");
      under.scaling.setAll(0.7);
      const road = loop.path.sample(at, this.here, offset);
      const [up, ahead] = [road.up, road.forward].map((v) => new Vector3(...v));
      under.position = new Vector3(...road.at).addInPlace(up!.scale(0.18));
      under.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(
        Vector3.Cross(up!, ahead!),
        up!,
        ahead!,
      );
      return {
        index,
        shell: place(ball, film, "bubble"),
        bolt: place(bolt(), solid, "bolt"),
        under,
      };
    });
    // Only its copies are shown.
    dark.isVisible = false;
  }

  update(
    { loop, features, player }: Race,
    time: number,
    calm: boolean,
    eye: Vector3,
  ) {
    const { distance } = player.bar;
    for (const { index: i, shell, bolt, under } of this.made) {
      const { at, offset } = features[i]!;
      const ahead = wrap(at - distance + BEHIND, loop.length) - BEHIND;
      const lap = Math.round((distance + ahead - at) / loop.length);
      const whole = player.taken[i] !== Math.max(0, lap);
      shell.isVisible = bolt.isVisible = under.isVisible = whole;
      if (!whole) continue;
      const { at: road, up } = loop.path.sample(at, this.here, offset);
      const beat = calm ? 0 : time * 2.2 + i * 2.4;
      const high = HEIGHT + BOB * Math.sin(beat);
      shell.position.set(
        road[0] + up[0] * high,
        road[1] + up[1] * high,
        road[2] + up[2] * high,
      );
      bolt.position.copyFrom(shell.position);
      // With every boost stored it stays whole, and a low camera goes through.
      if (Vector3.Distance(shell.position, eye) < RADIUS + 0.4)
        shell.isVisible = bolt.isVisible = false;
      // Edge-on it couldn't be read, so it turns with the viewer.
      const { x, z } = bolt.position;
      bolt.rotation.y =
        Math.atan2(x - eye.x, z - eye.z) + 0.4 * Math.sin(beat * 0.7);
    }
  }
}

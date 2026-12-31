import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { HALF_WIDTH, type Frame, type Soap, type Vector } from "@soap/physics";
import { clamp } from "@soap/shared";
import { Sculpt, seedRandom } from "../sculpt";
import { LATHER } from "./surface";

/** Beads for the player's bar. Rivals make do with fewer. */
export const BEADS = 520;
/** Half the bar's length. */
const HALF_LENGTH = 1.25;
/** How often each bead flies again in a full slide, per second. */
const RATE = 950 / BEADS;
/** How sideways the bar is when foam starts to fly and when it's in full. */
const FROM = 0.2;
const FULL = 0.55;
/** Slower bars throw less. */
const FAST = 30;
/** Share of the bar's speed that a bead keeps. Without it the camera would
 * pass every bead before it could be seen. */
const CARRY = 0.72;
const FALL = 15;
/** Beads closer to the camera than this look smaller, or one could fill the
 * screen in Soap cam. */
const CLOSE = 4;
const WHITE = 0xffffff;

/** Position, velocity and the road's up, for each bead. */
interface Bead {
  age: number;
  life: number;
  size: number;
  at: Vector;
  move: Vector;
  up: Vector;
}

/** Lather thrown off the edge that a sliding bar pushes along the road. One
 * dynamic mesh. */
export class Foam {
  private readonly beads: Bead[];
  private readonly mesh: Mesh;
  private readonly unit: Float32Array;
  private readonly coords: Float32Array;
  private readonly rand = seedRandom(16);
  private head = 0;
  private owed = 0;

  constructor(scene: Scene, material: Material, count: number) {
    this.beads = Array.from({ length: count }, () => ({
      age: 0,
      life: 0,
      size: 0,
      at: [0, 0, 0],
      move: [0, 0, 0],
      up: [0, 0, 0],
    }));
    const shape = new Sculpt();
    shape.egg([0, 0, 0], [1, 1, 1], WHITE, LATHER, 8);
    const bead = shape.mesh(scene, material, "bead");
    this.unit = Float32Array.from(
      bead.getVerticesData(VertexBuffer.PositionKind)!,
    );
    const colors = bead.getVerticesData(VertexBuffer.ColorKind)!;
    const joins = bead.getIndices()!;
    const corners = this.unit.length / 3;
    bead.dispose();
    this.coords = new Float32Array(count * this.unit.length);
    const data = new VertexData();
    data.positions = this.coords;
    data.normals = repeat(this.unit, count);
    data.colors = repeat(colors, count);
    data.uvs = new Float32Array(count * corners * 2);
    data.indices = Array.from(
      { length: count * joins.length },
      (_, i) =>
        joins[i % joins.length]! + Math.floor(i / joins.length) * corners,
    );
    this.mesh = new Mesh("foam", scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.material = material;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.hasVertexAlpha = false;
  }

  clear() {
    // The next frame shrinks them all to nothing.
    for (const bead of this.beads)
      bead.life = Math.min(bead.life, bead.age + 1e-6);
    this.owed = 0;
  }

  /** `here` is the road under the bar, with the bar's own position, and `eye`
   * the camera. After the finish it only glides, and throws nothing. */
  update(
    soap: Soap,
    here: Frame,
    yaw: number,
    dt: number,
    calm: boolean,
    sliding: boolean,
    eye: Vector3,
  ) {
    const wide = clamp((soap.broadside - FROM) / (FULL - FROM), 0, 1);
    const wet =
      soap.gap || soap.flight || !sliding
        ? 0
        : wide * Math.min(1, soap.speed / FAST);
    this.owed += RATE * this.beads.length * wet * dt * (calm ? 0.4 : 1);
    for (; this.owed >= 1; this.owed--) this.throwBead(soap, here, yaw, wet);

    const { unit, coords, beads } = this;
    let flying = false;
    for (let i = 0; i < beads.length; i++) {
      const bead = beads[i]!;
      // A spent bead has shrunk to a point and can stay where it is.
      if (bead.age >= bead.life) continue;
      flying = true;
      bead.age = Math.min(bead.life, bead.age + dt);
      const { at, move, up } = bead;
      for (let j = 0; j < 3; j++) {
        move[j]! -= up[j]! * FALL * dt;
        at[j]! += move[j]! * dt;
      }
      const [x, y, z] = at;
      const near = Math.hypot(x - eye.x, y - eye.y, z - eye.z) / CLOSE;
      const size =
        bead.size * (1 - (bead.age / bead.life) ** 2) * Math.min(1, near);
      let v = i * unit.length;
      for (let j = 0; j < unit.length; j += 3) {
        coords[v++] = x + unit[j]! * size;
        coords[v++] = y + unit[j + 1]! * size;
        coords[v++] = z + unit[j + 2]! * size;
      }
    }
    this.mesh.isVisible = flying;
    if (flying) this.mesh.updateVerticesData(VertexBuffer.PositionKind, coords);
  }

  private throwBead(soap: Soap, here: Frame, yaw: number, wet: number) {
    const { rand } = this;
    const { along, slip } = soap;
    const bead = this.beads[this.head]!;
    this.head = (this.head + 1) % this.beads.length;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    // The long edge in front throws the foam.
    const edge = Math.sign(slip * cos - along * sin) || 1;
    const end = (rand() * 2 - 1) * HALF_LENGTH;
    const push = edge * (1 + rand() * 9) * wet;
    const lift = (1 + rand() * 7.5) * wet;
    const carry = CARRY + rand() * 0.2;
    bead.age = 0;
    bead.life = 0.3 + rand() * 0.4;
    bead.size = 0.07 + rand() * rand() * 0.34;
    for (let j = 0; j < 3; j++) {
      const right = here.right[j]!,
        forward = here.forward[j]!,
        up = here.up[j]!;
      const side = right * cos - forward * sin,
        nose = forward * cos + right * sin;
      bead.at[j] =
        here.at[j]! + nose * end + side * edge * HALF_WIDTH + up * 0.2;
      bead.move[j] =
        (forward * along + right * slip) * carry + side * push + up * lift;
      bead.up[j] = up;
    }
  }
}

function repeat(values: ArrayLike<number>, count: number) {
  return Float32Array.from(
    { length: count * values.length },
    (_, i) => values[i % values.length]!,
  );
}

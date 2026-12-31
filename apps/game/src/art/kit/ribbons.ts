import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Material } from "@babylonjs/core/Materials/material";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { frame, MARK_STEPS, type Marks, type Ride } from "@soap/physics";
import { FIELD_SIZE } from "../../arcade/race";

/** Places along each ribbon: the bar itself and every step before it. */
const PLACES = MARK_STEPS + 1;
/** High enough to clear a road that curves up. */
const LIFT = 0.06;
/** The player's own mark doesn't help, so it's fainter. */
const OWN = 0.55;
/** How quickly the mark that pulls the player lights up, per second. */
const GLOW_RATE = 12;

/** The marks that the soaps leave, one ribbon on the road behind each. All are
 * in one dynamic mesh. */
export class Ribbons {
  private readonly mesh: Mesh;
  private readonly positions = new Float32Array(FIELD_SIZE * PLACES * 6);
  private readonly normals = new Float32Array(FIELD_SIZE * PLACES * 6);
  private readonly coords = new Float32Array(FIELD_SIZE * PLACES * 4);
  /** Age, how much it pulls the player and how bold it is. */
  private readonly paint = new Float32Array(FIELD_SIZE * PLACES * 8);
  private readonly lit = new Float32Array(FIELD_SIZE * PLACES * 8);
  private readonly glow = new Float32Array(FIELD_SIZE);
  private readonly here = frame();

  constructor(
    scene: Scene,
    material: Material,
    private readonly ride: Ride,
    private readonly lightAt: (
      distance: number,
      offset: number,
      channel: number,
    ) => number,
  ) {
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.uvs = this.coords;
    data.colors = this.paint;
    const joins: number[] = [];
    for (let i = 0; i < FIELD_SIZE; i++)
      for (let k = 0; k < PLACES - 1; k++) {
        const a = 2 * (i * PLACES + k);
        joins.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    data.indices = joins;
    this.mesh = new Mesh("marks", scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.setVerticesData("lit", this.lit, true, 4);
    this.mesh.material = material;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    // Shadows and foam lie on top of it.
    this.mesh.alphaIndex = 0;
  }

  /** `bars` are where the soaps are shown, `alpha` is how far that is into the
   * last step and `rest` the time since the race ended. */
  update(
    marks: Marks,
    bars: readonly { distance: number; offset: number }[],
    alpha: number,
    rest: number,
    dt: number,
  ) {
    const { glow } = this;
    const { trails, leaders } = marks;
    this.paint.fill(0);
    for (let i = 0; i < FIELD_SIZE; i++) {
      const pull = leaders[0] === i && !rest ? 1 : 0;
      glow[i]! += (pull - glow[i]!) * (1 - Math.exp(-GLOW_RATE * dt));
      const trail = trails[i];
      if (!trail) continue;
      const bar = bars[i]!;
      for (let steps = 0; steps < PLACES; steps++) {
        const place = trail.ago(steps);
        const distance = steps ? trail.distances[place]! : bar.distance;
        const offset = steps ? trail.offsets[place]! : bar.offset;
        // A new soap has no past, so its ribbon starts folded up.
        if (Number.isNaN(distance)) {
          this.place(i, steps, bar.distance, bar.offset, 0, 1, 0);
          continue;
        }
        const age = steps ? steps - 1 + alpha + rest * 60 : 0;
        const half = trail.halves[place]!;
        this.place(
          i,
          steps,
          distance,
          offset,
          half,
          Math.min(1, age / MARK_STEPS),
          half ? (i ? 1 : OWN) : 0,
        );
      }
    }
    const { mesh } = this;
    mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    mesh.updateVerticesData(VertexBuffer.NormalKind, this.normals);
    mesh.updateVerticesData(VertexBuffer.UVKind, this.coords);
    mesh.updateVerticesData(VertexBuffer.ColorKind, this.paint);
    mesh.updateVerticesData("lit", this.lit);
  }

  private place(
    i: number,
    steps: number,
    distance: number,
    offset: number,
    half: number,
    age: number,
    bold: number,
  ) {
    const { at, right, up } = this.ride.path.sample(
      distance,
      this.here,
      offset,
    );
    const first = 2 * (i * PLACES + steps);
    for (let end = 0; end < 2; end++) {
      const v = first + end,
        side = 2 * end - 1;
      for (let j = 0; j < 3; j++) {
        this.positions[v * 3 + j] =
          at[j]! + right[j]! * side * half + up[j]! * LIFT;
        this.normals[v * 3 + j] = up[j]!;
      }
      this.coords[v * 2] = side;
      this.coords[v * 2 + 1] = distance;
      this.paint[v * 4] = age;
      this.paint[v * 4 + 1] = this.glow[i]!;
      this.paint[v * 4 + 2] = bold;
      for (let k = 0; k < 4; k++)
        this.lit[v * 4 + k] = this.lightAt(distance, offset, k);
    }
  }
}

import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

/**
 * The soapy film the bar leaves on the floor (owner request, plan 011):
 * a ribbon laid along the contact path that fades over a few seconds,
 * stronger where the player brakes (that is where the bar wears).
 *
 * Points live in fixed typed arrays, newest last; adding a point shifts
 * the arrays by one (copyWithin), so the index buffer never changes and
 * update() never allocates. Gaps (airborne, respawn) are points with
 * zero strength, so no quad bridges them visibly.
 */
export class SoapTrail {
  private readonly mesh: Mesh;
  private readonly material: StandardMaterial;
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly colors: Float32Array;
  /** Per point: age (s) and strength (0..1). */
  private readonly ages: Float32Array;
  private readonly strengths: Float32Array;
  private lastX = 0;
  private lastZ = 0;
  private hasLast = false;
  private color = new Color3(1, 1, 1);

  constructor(
    scene: Scene,
    private readonly maxPoints = 260,
    /** Meters between trail points. */
    private readonly spacing = 0.08,
    /** Seconds a mark takes to fade out completely. */
    private readonly lifetime = 5,
  ) {
    const n = maxPoints;
    this.positions = new Float32Array(n * 2 * 3);
    this.normals = new Float32Array(n * 2 * 3);
    this.colors = new Float32Array(n * 2 * 4);
    this.ages = new Float32Array(n).fill(lifetime);
    this.strengths = new Float32Array(n);
    for (let i = 0; i < n * 2; i++) {
      this.normals[i * 3 + 1] = 1;
    }
    const indices: number[] = [];
    for (let i = 0; i + 1 < n; i++) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.colors = this.colors;
    data.indices = indices;
    this.mesh = new Mesh("soap-trail", scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.hasVertexAlpha = true;
    this.mesh.useVertexColors = true;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    const material = new StandardMaterial("soap-trail-mat", scene);
    // Unlit film with a fixed tint: lit, it caught the themes' strong
    // suns as glaring highlights; unlit, it reads as a soft smear on any
    // floor and costs nothing per light.
    material.disableLighting = true;
    material.diffuseColor = new Color3(0.62, 0.62, 0.62);
    material.specularColor = Color3.Black();
    material.backFaceCulling = false;
    material.zOffset = -2;
    material.alpha = 0.999; // vertex alpha needs the alpha-blend path
    this.material = material;
    this.mesh.material = material;
  }

  /** Tint the film after the soap's skin (lighter, like a soap smear). */
  setColor(skin: Color3): void {
    this.color = Color3.Lerp(skin, Color3.White(), 0.72);
  }

  /** Break the ribbon (teleports, restarts) so no quad spans the jump. */
  cut(): void {
    this.hasLast = false;
  }

  /**
   * Per render frame. When `grounded`, lays points along `contact`
   * (floor hit point) spaced `spacing` apart, `width` wide across the
   * horizontal `forward` direction, lifted along `normal`.
   */
  update(
    dt: number,
    grounded: boolean,
    contact: Vector3,
    normal: Vector3,
    forward: Vector3,
    width: number,
    strength: number,
  ): void {
    const n = this.maxPoints;
    for (let i = 0; i < n; i++) {
      this.ages[i]! += dt;
    }
    if (!grounded) {
      this.hasLast = false;
    } else {
      const dx = contact.x - this.lastX;
      const dz = contact.z - this.lastZ;
      if (!this.hasLast) {
        // Start a fresh segment: a zero-strength anchor, then real points.
        this.push(contact, normal, forward, width, 0);
        this.lastX = contact.x;
        this.lastZ = contact.z;
        this.hasLast = true;
      } else if (dx * dx + dz * dz >= this.spacing * this.spacing) {
        this.push(contact, normal, forward, width, strength);
        this.lastX = contact.x;
        this.lastZ = contact.z;
      }
    }
    // Fade: alpha follows age; the newest point sits under the soap.
    const c = this.color;
    for (let i = 0; i < n; i++) {
      const life = Math.max(0, 1 - this.ages[i]! / this.lifetime);
      const alpha = this.strengths[i]! * life * life;
      for (let side = 0; side < 2; side++) {
        const k = (i * 2 + side) * 4;
        this.colors[k] = c.r;
        this.colors[k + 1] = c.g;
        this.colors[k + 2] = c.b;
        this.colors[k + 3] = alpha;
      }
    }
    this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.colors);
  }

  private push(
    contact: Vector3,
    normal: Vector3,
    forward: Vector3,
    width: number,
    strength: number,
  ): void {
    const n = this.maxPoints;
    this.positions.copyWithin(0, 6, n * 6);
    this.normals.copyWithin(0, 6, n * 6);
    this.ages.copyWithin(0, 1, n);
    this.strengths.copyWithin(0, 1, n);
    // Across-track direction: horizontal perpendicular of forward.
    let sx = forward.z;
    let sz = -forward.x;
    const l = Math.hypot(sx, sz) || 1;
    sx = (sx / l) * (width / 2);
    sz = (sz / l) * (width / 2);
    const lift = 0.002;
    const base = (n - 1) * 6;
    const px = contact.x + normal.x * lift;
    const py = contact.y + normal.y * lift;
    const pz = contact.z + normal.z * lift;
    this.positions[base] = px + sx;
    this.positions[base + 1] = py;
    this.positions[base + 2] = pz + sz;
    this.positions[base + 3] = px - sx;
    this.positions[base + 4] = py;
    this.positions[base + 5] = pz - sz;
    for (let v = 0; v < 2; v++) {
      this.normals[base + v * 3] = normal.x;
      this.normals[base + v * 3 + 1] = normal.y;
      this.normals[base + v * 3 + 2] = normal.z;
    }
    this.ages[n - 1] = 0;
    this.strengths[n - 1] = strength;
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.mesh.updateVerticesData(VertexBuffer.NormalKind, this.normals);
  }
}

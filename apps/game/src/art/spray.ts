import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";
import { pose, MINI_CHARGE, FULL_CHARGE } from "@soap/physics";
import type { Race, Moment } from "../arcade/race";
import { FOAM, GLOW } from "./finish";
import { Sculpt, seedRandom } from "./sculpt";

// One dynamic batch, shared by every wake and collision. Keep these little
// beads of lather in world space so they describe the path of a slide.
const count = 274;
const sides = 7;
const rings = 4;
const stride = (sides + 1) * (rings + 1);
const white = 0xf0ffff;
const gold = 0xffdd22;
const splat = {
  bath: 0x71eaff,
  kitchen: 0xff8b13,
  office: 0xff4337,
  laundry: 0xff71db,
  toys: 0xffb747,
  arcade: 0xff17c6,
};

export class Spray {
  private points = Array.from({ length: count }, () => ({
    age: 0,
    life: 0,
    x: 0,
    y: 0,
    z: 0,
    dx: 0,
    dy: 0,
    dz: 0,
    r: 0,
    color: white,
  }));
  private head = 0;
  private mesh: Mesh;
  private coords = new Float32Array(count * stride * 3);
  private colors = new Float32Array(count * stride * 4);
  private unit: Float32Array;
  private pos = pose();
  private rand = seedRandom(4176);
  private carry = 0;
  private dirty = false;
  constructor(
    scene: Scene,
    material: Material,
    private race: Race,
  ) {
    const shape = new Sculpt();
    shape.egg([0, 0, 0], [1, 1, 1], white, FOAM, sides);
    const template = shape.mesh(scene, material, "foam template");
    this.unit = Float32Array.from(
      template.getVerticesData(VertexBuffer.PositionKind)!,
    );
    const normals = new Float32Array(this.coords.length);
    const indices: number[] = [];
    const base = template.getIndices()!;
    for (let i = 0; i < count; i++) {
      normals.set(this.unit, i * this.unit.length);
      for (const index of base) indices.push(index + i * stride);
    }
    template.dispose();
    this.mesh = new Mesh("slipstream", scene);
    const data = new VertexData();
    data.positions = this.coords;
    data.normals = normals;
    data.colors = this.colors;
    data.indices = indices;
    data.uvs = new Float32Array(count * stride * 2);
    data.applyToMesh(this.mesh, true);
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.material = material;
    this.mesh.hasVertexAlpha = false;
  }

  private add(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    r: number,
    life: number,
    color: number,
  ) {
    const i = this.head;
    const p = this.points[i]!;
    this.head = (i + 1) % count;
    p.age = 0;
    p.life = life;
    p.x = x;
    p.y = y;
    p.z = z;
    p.dx = dx;
    p.dy = dy;
    p.dz = dz;
    p.r = r;
    if (this.colors[i * stride * 4 + 3] === 0 || p.color !== color) {
      p.color = color;
      for (let j = i * stride * 4, end = j + stride * 4; j < end; j += 4) {
        this.colors[j] = (color >> 16) / 255;
        this.colors[j + 1] = ((color >> 8) & 255) / 255;
        this.colors[j + 2] = (color & 255) / 255;
        this.colors[j + 3] = color === white ? FOAM : GLOW;
      }
      this.dirty = true;
    }
  }

  burst(event: Moment) {
    const bar = this.race.player.bar;
    const p = this.race.loop.sample(bar.distance, this.pos, bar.offset);
    const collision = event === "hit" || event === "bump" || event === "land";
    const color = collision ? white : event === "sticky" ? 0xd3448b : gold;
    for (let i = 0; i < (collision ? 30 : 16); i++) {
      const a = this.rand() * Math.PI * 2,
        power = this.rand() * 3.9 + 2.6;
      this.add(
        p.x + Math.cos(a),
        p.y + bar.altitude + 0.24,
        p.z + Math.sin(a),
        Math.cos(a) * power,
        2 + this.rand() * 4.41,
        Math.sin(a) * power,
        0.055 + this.rand() * 0.16,
        0.48 + this.rand() * 0.37,
        event === "hit" && i % 3 !== 0 ? splat[this.race.track.room] : color,
      );
    }
  }
  update(dt: number, calm: boolean) {
    this.carry += Math.min(dt, 0.084);
    while (this.carry > 1 / 60) {
      this.carry -= 1 / 60;
      for (const r of this.race.field) {
        const b = r.bar;
        if (b.speed < 4 || b.altitude > 0.4 || r.finish) continue;
        const player = r === this.race.player;
        if (!player && this.rand() > 0.26) continue;
        const turbo = b.turbo > 0;
        const p = this.race.loop.sample(
          b.distance - this.rand() * 0.43,
          this.pos,
          b.offset,
        );
        const angle = p.yaw + b.yaw;
        const sin = Math.sin(angle),
          cos = Math.cos(angle);
        for (
          let j = 0;
          j < (player && !calm && (b.drifting || turbo) ? 4 : 2);
          j++
        ) {
          const dir = j % 2 === 0 ? -1 : 1;
          const lateral = dir * (0.89 + this.rand() * 0.19);
          const up = this.rand() * (player ? 2.9 : 2.2) + 0.34;
          const drift = b.charge >= MINI_CHARGE;
          const color = turbo
            ? j < 2
              ? 0x39eaff
              : 0xfcfb78
            : drift
              ? b.charge >= FULL_CHARGE
                ? 0xff9d19
                : 0x00ccff
              : white;
          this.add(
            p.x + lateral * cos - sin * 0.67,
            p.y + 0.16,
            p.z - lateral * sin - cos * 0.67,
            lateral * cos * 2 - sin * 3,
            up,
            -lateral * sin * 2 - cos * 3,
            (player ? 0.081 : 0.067) + this.rand() * 0.102,
            0.25 + this.rand() * 0.322,
            color,
          );
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const bead = this.points[i]!;
      if (bead.age >= bead.life) continue;
      bead.age += dt;
      bead.x += bead.dx * dt;
      bead.z += bead.dz * dt;
      bead.dy -= 12.58 * dt;
      bead.y += bead.dy * dt;
      const size = bead.r * Math.max(0, 1 - (bead.age / bead.life) ** 1.57);
      let v = i * this.unit.length;
      for (let j = 0; j < this.unit.length; j += 3) {
        this.coords[v++] = bead.x + size * this.unit[j]!;
        this.coords[v++] = bead.y + size * this.unit[j + 1]!;
        this.coords[v++] = bead.z + size * this.unit[j + 2]!;
      }
    }
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.coords);
    if (this.dirty) {
      this.mesh.updateVerticesData(VertexBuffer.ColorKind, this.colors);
      this.dirty = false;
    }
  }
}

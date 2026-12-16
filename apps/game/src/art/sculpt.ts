import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";

export type Point = [number, number, number];
export type Paint = number | Point;
export const TAU = Math.PI * 2;
export const rgb = (c: Paint): Point =>
  typeof c === "number"
    ? [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]
    : c;
export function tint(c: Paint, light: number): Point {
  const [r, g, b] = rgb(c);
  return [r * light, g * light, b * light];
}
export function seedRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const zero: Point = [0, 0, 0];

// Assemble one indexed mesh per spatial chunk. Colors are authored in sRGB.
// The fourth channel carries a surface finish for the shared candy shader.
export class Sculpt {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private uvs: number[] = [];
  private indices: number[] = [];
  private matrix = Matrix.Identity();
  private normal = new Vector3();
  private position = new Vector3();

  constructor(private detail = 1) {}

  get size() {
    return this.positions.length / 3;
  }

  group(at: Point, rotation: Point, draw: () => void, scale = 1) {
    const parent = this.matrix;
    const mat = Matrix.RotationYawPitchRoll(
      rotation[1],
      rotation[0],
      rotation[2],
    );
    if (scale !== 1)
      Matrix.Scaling(scale, scale, scale).multiplyToRef(mat, mat);
    mat.setTranslationFromFloats(...at);
    this.matrix = mat.multiply(parent);
    draw();
    this.matrix = parent;
  }

  vertex(p: Point, n: Point, paint: Paint, finish = 0.28, u = 0, v = 0) {
    Vector3.TransformCoordinatesFromFloatsToRef(
      ...p,
      this.matrix,
      this.position,
    );
    Vector3.TransformNormalFromFloatsToRef(...n, this.matrix, this.normal);
    this.normal.normalize();
    this.positions.push(this.position.x, this.position.y, this.position.z);
    this.normals.push(this.normal.x, this.normal.y, this.normal.z);
    const [r, g, b] = rgb(paint);
    this.colors.push(r, g, b, finish);
    this.uvs.push(u, v);
  }
  join(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d);
  }
  quad(
    a: Point,
    b: Point,
    c: Point,
    d: Point,
    n: Point,
    paint: Paint,
    finish = 0.28,
    repeatX = 1,
    repeatY = 1,
  ) {
    const i = this.size;
    this.vertex(a, n, paint, finish, 0, 0);
    this.vertex(b, n, paint, finish, repeatX, 0);
    this.vertex(c, n, paint, finish, repeatX, repeatY);
    this.vertex(d, n, paint, finish, 0, repeatY);
    this.join(i, i + 1, i + 2, i + 3);
  }
  private grid(
    cols: number,
    rows: number,
    point: (col: number, row: number) => void,
    profile?: [number, number][],
    poles = false,
  ) {
    const first = this.size;
    const stride = cols + 1;
    for (let y = 0; y <= rows; y++) {
      const a = profile?.[y - 1],
        b = profile?.[y];
      const sharp = a && b && a[0] === b[0] && a[1] === b[1];
      const omitLower = a?.[1] === 0 || (poles && y === 1);
      const omitUpper = b?.[1] === 0 || (poles && y === rows);
      for (let x = 0; x <= cols; x++) {
        point(x, y);
        const i = first + y * stride + x;
        if (!x || !y || sharp) continue;
        if (!omitLower) this.indices.push(i - stride - 1, i - stride, i);
        if (!omitUpper) this.indices.push(i - stride - 1, i, i - 1);
      }
    }
  }

  // Subdivide only the bevels. Flat faces, even long ones, use a single span.
  box(
    center: Point,
    size: Point,
    paint: Paint,
    radius = 0,
    finish = 0.28,
    steps = 2,
  ) {
    const half = size.map((x) => x / 2) as Point;
    const r = Math.min(...half, radius);
    const body = half.map((h) => h - r) as Point;
    steps = Math.max(1, Math.round(steps * this.detail));
    const count = r ? steps * 2 + 1 : 1;
    const sample = (i: number, a: number) => {
      if (!r) return i === 0 ? -half[a]! : half[a]!;
      const t = i <= steps ? i : count - i;
      return (i <= steps ? -1 : 1) * (body[a]! + r * (1 - t / steps));
    };
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3,
        v = (axis + 2) % 3;
      for (const dir of [-1, 1]) {
        this.grid(count, count, (col, row) => {
          const p: Point = [0, 0, 0],
            n: Point = [0, 0, 0];
          p[axis] = half[axis]! * dir;
          p[u] = sample(col, u);
          p[v] = sample(row, v);
          if (r) {
            const len = Math.hypot(
              r,
              Math.max(0, Math.abs(p[u]!) - body[u]!),
              Math.max(0, Math.abs(p[v]!) - body[v]!),
            );
            for (let k = 0; k < 3; k++) {
              const core = clamp(p[k]!, -body[k]!, body[k]!);
              n[k] = (p[k]! - core) / len;
              p[k] = core + n[k]! * r;
            }
          } else n[axis] = dir;
          const s = p[u]! / size[u]! + 0.5,
            t = p[v]! / size[v]! + 0.5;
          this.vertex(
            [p[0] + center[0], p[1] + center[1], p[2] + center[2]],
            n,
            paint,
            finish,
            s,
            t,
          );
        });
      }
    }
  }

  egg([x, y, z]: Point, radii: Point, paint: Paint, finish = 0.38, sides = 16) {
    const [a, b, c] = radii;
    sides = Math.max(6, Math.round(sides * this.detail));
    const rings = Math.ceil(sides / 2);
    this.grid(
      sides,
      rings,
      (i, j) => {
        const h = j / rings,
          w = i / sides;
        const phi = Math.PI * (h - 0.5),
          r = Math.cos(phi);
        const dx = r * Math.cos(w * TAU),
          dz = r * Math.sin(w * TAU),
          dy = Math.sin(phi);
        this.vertex(
          [x + a * dx, y + b * dy, z + c * dz],
          [dx / a, dy / b, dz / c],
          paint,
          finish,
          w,
          h,
        );
      },
      undefined,
      true,
    );
  }
  ball(center: Point, r: number, paint: Paint, finish = 0.38, sides = 12) {
    this.egg(center, [r, r, r], paint, finish, sides);
  }

  // A surface of revolution around Y. Duplicate a ring to form a sharp crease.
  lathe(
    [x, y, z]: Point,
    profile: [number, number][],
    paint: Paint,
    finish = 0.34,
    sides = 24,
  ) {
    sides = Math.max(7, Math.round(sides * this.detail));
    const end = profile.length - 1;
    this.grid(
      sides,
      end,
      (i, j) => {
        const [h, r] = profile[j]!;
        const [a, b] = profile[Math.max(0, j - 1)]!;
        const [c, d] = profile[Math.min(end, j + 1)]!;
        const dx = Math.cos((i / sides) * TAU),
          dz = Math.sin((i / sides) * TAU);
        this.vertex(
          [x + dx * r, y + h, z + dz * r],
          [dx * (c - a), b - d, dz * (c - a)],
          paint,
          finish,
          i / sides,
          j / end,
        );
      },
      profile,
    );
  }
  cylinder(
    center: Point,
    radius: number,
    height: number,
    paint: Paint,
    bevel = 0,
    finish = 0.35,
    sides = 20,
  ) {
    const h = height / 2,
      r = radius,
      b = Math.min(bevel, h, r);
    const profile: [number, number][] =
      b > 0
        ? [
            [-h, 0],
            [-h, r - b],
            [-h + b * 0.26, r - b * 0.26],
            [-h + b, r],
            [h - b, r],
            [h - b * 0.26, r - b * 0.26],
            [h, r - b],
            [h, 0],
          ]
        : [
            [-h, 0],
            [-h, r],
            [-h, r],
            [h, r],
            [h, r],
            [h, 0],
          ];
    this.lathe(center, profile, paint, finish, sides);
  }

  tube(
    path: Point[],
    radii: number | number[],
    paint: Paint,
    finish = 0.32,
    sides = 9,
  ) {
    sides = Math.max(5, Math.round(sides * this.detail));
    let side = new Vector3(0, 1, 0);
    for (let j = 0; j < path.length; j++) {
      const p = path[j]!;
      const prev = path[Math.max(0, j - 1)]!,
        next = path[Math.min(path.length - 1, j + 1)]!;
      const tangent = new Vector3(
        next[0] - prev[0],
        next[1] - prev[1],
        next[2] - prev[2],
      ).normalize();
      if (Math.abs(Vector3.Dot(side, tangent)) > 0.99)
        side = new Vector3(1, 0, 0);
      const up = Vector3.Cross(tangent, side).normalize();
      side = Vector3.Cross(up, tangent);
      const radius = typeof radii === "number" ? radii : radii[j]!;
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * TAU,
          co = Math.cos(a),
          si = Math.sin(a);
        const x = co * side.x + si * up.x,
          y = co * side.y + si * up.y,
          z = co * side.z + si * up.z;
        const k = this.size;
        this.vertex(
          [p[0] + x * radius, p[1] + y * radius, p[2] + z * radius],
          [x, y, z],
          paint,
          finish,
          i / sides,
          j / (path.length - 1),
        );
        if (i && j) this.join(k - sides - 2, k - sides - 1, k, k - 1);
      }
    }
  }

  ring(
    center: Point,
    r: number,
    thickness: number,
    paint: Paint,
    finish = 0.45,
    steps = 28,
  ) {
    this.group(center, zero, () => {
      const path: Point[] = [];
      for (let i = 0; i <= steps; i++)
        path.push([
          r * Math.cos((TAU * i) / steps),
          0,
          r * Math.sin((TAU * i) / steps),
        ]);
      this.tube(path, thickness, paint, finish, 8);
    });
  }

  mesh(scene: Scene, material: Material, name: string) {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.colors = this.colors;
    data.indices = this.indices;
    data.uvs = this.uvs;
    data.applyToMesh(mesh);
    mesh.hasVertexAlpha = false;
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }
}

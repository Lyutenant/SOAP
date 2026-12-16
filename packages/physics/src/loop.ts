import type { Vec3 } from "@soap/shared";

export function wrap(value: number, length: number) {
  return value - Math.floor(value / length) * length;
}
export function turnDelta(from: number, to: number) {
  return wrap(to - from + Math.PI, Math.PI * 2) - Math.PI;
}
export function pose() {
  return { x: 0, y: 0, z: 0, yaw: 0, slope: 0, bend: 0 };
}
export type Pose = ReturnType<typeof pose>;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function catmull(a: number, b: number, c: number, d: number, t: number) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}

// Distance and signed offset are the collision space. A closed spline lifts
// those coordinates into the world for rendering. Its samples are evenly
// spaced, so querying a racer or a hazard has constant cost at any speed.
export class Loop {
  readonly length: number;
  readonly path: Pose[] = [];
  readonly step: number;

  constructor(
    points: readonly Vec3[],
    readonly width: number,
  ) {
    const dense: Pose[] = [];
    const distances: number[] = [];
    let length = 0;
    for (let j = 0; j < points.length; j++) {
      const a = points[wrap(j - 1, points.length)]!,
        b = points[j]!;
      const c = points[(j + 1) % points.length]!,
        d = points[(j + 2) % points.length]!;
      for (let k = 0; k < 96; k++) {
        const t = k / 96;
        const p = pose();
        p.x = catmull(a[0], b[0], c[0], d[0], t);
        p.z = catmull(a[1], b[1], c[1], d[1], t);
        p.y = catmull(a[2], b[2], c[2], d[2], t);
        const prev = dense.at(-1);
        if (prev) length += Math.hypot(p.x - prev.x, p.z - prev.z);
        dense.push(p);
        distances.push(length);
      }
    }
    const start = dense[0]!,
      end = dense.at(-1)!;
    length += Math.hypot(start.x - end.x, start.z - end.z);
    dense.push(start);
    distances.push(length);
    this.length = length;
    const n = Math.ceil(length * 2);
    this.step = length / n;
    let k = 1;
    for (let i = 0; i < n; i++) {
      const s = i * this.step;
      while (distances[k]! < s) k++;
      const a = dense[k - 1]!,
        b = dense[k]!;
      const t = (s - distances[k - 1]!) / (distances[k]! - distances[k - 1]!);
      const p = pose();
      p.x = mix(a.x, b.x, t);
      p.y = mix(a.y, b.y, t);
      p.z = mix(a.z, b.z, t);
      this.path.push(p);
    }
    for (let i = 0; i < n; i++) {
      const a = this.path[wrap(i - 2, n)]!,
        b = this.path[(i + 2) % n]!,
        p = this.path[i]!;
      p.yaw = Math.atan2(b.x - a.x, b.z - a.z);
      p.slope = (b.y - a.y) / (4 * this.step);
    }
    for (let i = 0; i < n; i++) {
      const a = this.path[wrap(i - 7, n)]!,
        b = this.path[(i + 7) % n]!;
      this.path[i]!.bend = turnDelta(a.yaw, b.yaw) / (14 * this.step);
    }
  }

  sample(distance: number, out: Pose, offset = 0) {
    const f = wrap(distance, this.length) / this.step;
    const i = Math.floor(f),
      t = f - i;
    const a = this.path[i % this.path.length]!,
      b = this.path[(i + 1) % this.path.length]!;
    out.yaw = a.yaw + turnDelta(a.yaw, b.yaw) * t;
    out.x = mix(a.x, b.x, t) + Math.cos(out.yaw) * offset;
    out.y = mix(a.y, b.y, t);
    out.z = mix(a.z, b.z, t) - Math.sin(out.yaw) * offset;
    out.slope = mix(a.slope, b.slope, t);
    out.bend = mix(a.bend, b.bend, t);
    return out;
  }
}

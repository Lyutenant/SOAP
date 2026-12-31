import { wrap } from "./road";

/** X, Z, height and bank in degrees. A positive bank lowers the right side. */
export type ControlPoint = readonly [number, number, number, number];
/** Part of a road, from one control point to another, by index. */
export type Stretch = readonly [number, number];

export type Vector = [number, number, number];

/** A place on the road and which way the road faces there. */
export function frame() {
  return {
    at: [0, 0, 0] as Vector,
    forward: [0, 0, 1] as Vector,
    right: [1, 0, 0] as Vector,
    up: [0, 1, 0] as Vector,
    /** Curvature within the road's surface. Positive turns right. */
    bend: 0,
  };
}
export type Frame = ReturnType<typeof frame>;

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const between = (a: Vector, b: Vector): Vector => [
  b[0] - a[0],
  b[1] - a[1],
  b[2] - a[2],
];
function unit(a: Vector): Vector {
  const length = Math.hypot(...a);
  return [a[0] / length, a[1] / length, a[2] / length];
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function catmull(a: number, b: number, c: number, d: number, t: number) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}

/**
 * A closed road that can climb and lean. Distance and signed offset are the
 * collision space, and this places them in the world for drawing. Distance
 * follows the surface. Samples are evenly spaced, so a query costs the same
 * anywhere. Banking is measured from level, so a road can't be vertical.
 */
export class Path {
  readonly length: number;
  readonly step: number;
  readonly frames: Frame[] = [];
  /** Distance of each control point. */
  readonly marks: number[] = [];

  constructor(points: readonly ControlPoint[]) {
    const dense: { at: Vector; bank: number; distance: number }[] = [];
    let length = 0;
    const add = (at: Vector, bank: number) => {
      const last = dense.at(-1);
      if (last) length += Math.hypot(...between(last.at, at));
      dense.push({ at, bank, distance: length });
    };
    for (let j = 0; j < points.length; j++) {
      const a = points[wrap(j - 1, points.length)]!,
        b = points[j]!;
      const c = points[(j + 1) % points.length]!,
        d = points[(j + 2) % points.length]!;
      const along = (i: 0 | 1 | 2 | 3, t: number) =>
        catmull(a[i], b[i], c[i], d[i], t);
      for (let k = 0; k < 96; k++) {
        const t = k / 96;
        add([along(0, t), along(2, t), along(1, t)], along(3, t));
        if (k === 0) this.marks.push(length);
      }
    }
    add(dense[0]!.at, dense[0]!.bank);
    this.length = length;

    const n = Math.ceil(length * 2);
    this.step = length / n;
    const banks: number[] = [];
    let k = 1;
    for (let i = 0; i < n; i++) {
      const distance = i * this.step;
      while (dense[k]!.distance < distance) k++;
      const a = dense[k - 1]!,
        b = dense[k]!;
      const t = (distance - a.distance) / (b.distance - a.distance);
      const f = frame();
      for (let j = 0; j < 3; j++) f.at[j] = mix(a.at[j]!, b.at[j]!, t);
      this.frames.push(f);
      banks.push((mix(a.bank, b.bank, t) * Math.PI) / 180);
    }
    const near = (i: number) => this.frames[wrap(i, n)]!;
    for (let i = 0; i < n; i++) {
      const f = this.frames[i]!;
      f.forward = unit(between(near(i - 2).at, near(i + 2).at));
      const right = unit(cross([0, 1, 0], f.forward));
      const up = cross(f.forward, right);
      const cos = Math.cos(banks[i]!),
        sin = Math.sin(banks[i]!);
      for (let j = 0; j < 3; j++) f.right[j] = right[j]! * cos - up[j]! * sin;
      f.up = cross(f.forward, f.right);
    }
    for (let i = 0; i < n; i++) {
      const f = this.frames[i]!;
      const turn = between(near(i - 7).forward, near(i + 7).forward);
      f.bend = dot(turn, f.right) / (14 * this.step);
    }
  }

  sample(distance: number, out: Frame, offset = 0) {
    const f = wrap(distance, this.length) / this.step;
    const i = Math.floor(f),
      t = f - i;
    const a = this.frames[i % this.frames.length]!,
      b = this.frames[(i + 1) % this.frames.length]!;
    // Neighbours are half a metre apart, so blending keeps the directions
    // square to within a rounding error.
    for (let j = 0; j < 3; j++) {
      out.forward[j] = mix(a.forward[j]!, b.forward[j]!, t);
      out.right[j] = mix(a.right[j]!, b.right[j]!, t);
      out.up[j] = mix(a.up[j]!, b.up[j]!, t);
      out.at[j] = mix(a.at[j]!, b.at[j]!, t) + out.right[j]! * offset;
    }
    out.bend = mix(a.bend, b.bend, t);
    return out;
  }

  /** Whether a distance lies between two control points. */
  within(distance: number, [from, to]: Stretch) {
    const d = wrap(distance, this.length);
    return d >= this.marks[from]! && d < this.marks[to]!;
  }

  /** The stretch that a distance lies in, if any. */
  find(distance: number, stretches: readonly Stretch[]) {
    for (const stretch of stretches)
      if (this.within(distance, stretch)) return stretch;
    return undefined;
  }
}

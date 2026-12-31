import { describe, expect, it } from "vitest";
import { frame, Path, type ControlPoint, type Vector } from ".";

/** A round trip over a hill, leaning up to 50° into its bends. */
const path = new Path(
  Array.from({ length: 24 }, (_, i): ControlPoint => {
    const turn = (i * Math.PI) / 12;
    return [
      90 * Math.sin(turn),
      70 * Math.cos(turn),
      25 * Math.sin(2 * turn),
      50 * Math.sin(turn),
    ];
  }),
);
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const gap = (a: Vector, b: Vector) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("path", () => {
  it("keeps the road's directions square and one metre long", () => {
    for (let d = 0; d < path.length; d += 0.37) {
      const { forward, right, up } = path.sample(d, frame());
      for (const v of [forward, right, up])
        expect(Math.abs(dot(v, v) - 1)).toBeLessThan(0.01);
      expect(Math.abs(dot(forward, right))).toBeLessThan(0.01);
      expect(Math.abs(dot(forward, up))).toBeLessThan(0.01);
      expect(Math.abs(dot(right, up))).toBeLessThan(0.01);
      expect(up[1]).toBeGreaterThan(0);
    }
  });
  it("measures distance along the surface, on climbs too", () => {
    for (let d = 0; d < path.length; d += 1.23) {
      const a = path.sample(d, frame()),
        b = path.sample(d + 1, frame());
      expect(gap(a.at, b.at)).toBeCloseTo(1, 2);
    }
  });
  it("lowers the right side of a positive bank", () => {
    const { right, forward } = path.sample(path.marks[6]!, frame());
    // The slope takes a share of it.
    const level = Math.hypot(forward[0], forward[2]);
    expect(right[1]).toBeCloseTo(-Math.sin((50 * Math.PI) / 180) * level, 2);
  });
  it("joins the end of the lap to the start", () => {
    const a = path.sample(path.length - 0.01, frame(), 3),
      b = path.sample(0.01, frame(), 3);
    expect(gap(a.at, b.at)).toBeLessThan(0.05);
    expect(gap(a.up, b.up)).toBeLessThan(0.01);
    const before = path.sample(-11, frame()),
      after = path.sample(path.length - 11, frame());
    expect(gap(before.at, after.at)).toBeLessThan(1e-9);
  });
  it("bends evenly round a level circle, and to the right", () => {
    const circle = new Path(
      Array.from({ length: 24 }, (_, i): ControlPoint => {
        const turn = (i * Math.PI) / 12;
        return [80 * Math.sin(turn), 80 * Math.cos(turn), 5, 0];
      }),
    );
    expect(circle.length).toBeCloseTo(160 * Math.PI, 0);
    for (let d = 0; d < circle.length; d += 1.7) {
      const { at, up, bend } = circle.sample(d, frame(), 4);
      // Four metres to the right is four metres nearer to the middle.
      expect(Math.hypot(at[0], at[2])).toBeCloseTo(76, 0);
      expect(at[1]).toBeCloseTo(5);
      expect(up[1]).toBeCloseTo(1);
      expect(Math.abs(bend - 1 / 80)).toBeLessThan(0.001);
    }
  });
});

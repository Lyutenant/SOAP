import { describe, expect, it } from "vitest";
import { Loop, pose, turnDelta, wrap } from "./loop";

const points: [number, number, number][] = [
  [0, 0, 0],
  [0, 70, 0],
  [0, 140, 0],
  [40, 180, 5],
  [80, 140, 4],
  [80, 0, 0],
  [40, -70, 3],
  [0, -70, 0],
];
const loop = new Loop(points, 19);

describe("circuit coordinates", () => {
  it("samples across the join and handles negative grid positions", () => {
    expect(wrap(-2, 10)).toBe(8);
    const p = loop.sample(-11, pose(), 2);
    const q = loop.sample(loop.length - 11, pose(), 2);
    expect(p.x).toBeCloseTo(q.x);
    expect(p.y).toBeCloseTo(q.y);
    expect(p.z).toBeCloseTo(q.z);
    expect(loop.sample(13, pose(), 3).x).toBeCloseTo(3);
    expect(turnDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
  });
  it("measures distance rather than raw spline parameter", () => {
    for (let i = 0; i < loop.length; i += 1.23) {
      const a = loop.sample(i, pose()),
        b = loop.sample(i + 1, pose());
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(1, 2);
    }
  });
});

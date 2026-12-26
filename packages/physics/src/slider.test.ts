import { describe, expect, it } from "vitest";
import { Loop, pose, turnDelta, wrap } from "./loop";
import { Slider, racingInput, bump, FULL_CHARGE, MINI_CHARGE } from "./slider";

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
// The same circuit with every right-hand bend turned into a left.
const mirrored = new Loop(
  points.map(([x, z, y]) => [-x, z, y]),
  19,
);
const STRAIGHT = 20;
const BEND = 190;
const input = { ...racingInput(), throttle: 1 };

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
describe("arcade soap", () => {
  it("is responsive to a short tap, carries lateral speed, then settles", () => {
    const b = new Slider();
    b.speed = 30;
    for (let j = 0; j < 6; j++) b.step(loop, { ...input, steer: 1 });
    expect(b.steer).toBeGreaterThan(0.6);
    expect(b.slip).toBeGreaterThan(1);
    const before = b.offset;
    for (let j = 0; j < 54; j++) b.step(loop, input);
    expect(b.offset).toBeGreaterThan(before + 0.6);
    expect(b.offset).toBeLessThan(2);
    expect(b.slip).toBeLessThan(0.3);
  });
  it("requires charge and a release before awarding drift boost", () => {
    const b = new Slider();
    b.speed = 30;
    b.distance = BEND;
    const slide = { ...input, drift: true, steer: 1 };
    for (let j = 0; j < 26; j++) b.step(loop, slide);
    expect(b.charge).toBeGreaterThanOrEqual(MINI_CHARGE);
    expect(b.turbo).toBe(0);
    b.step(loop, input);
    expect(b.released).toBe(1);
    expect(b.speed).toBeGreaterThan(30);
    expect(b.charge).toBe(0);
    b.step(loop, input);
    expect(b.released).toBe(0);
  });
  it("charges only when steering into a real bend, equally on both sides", () => {
    const charge = (track: Loop, distance: number, steer: number) => {
      const b = new Slider();
      b.speed = 30;
      b.distance = distance;
      for (let j = 0; j < 26; j++)
        b.step(track, { ...input, drift: true, steer });
      expect(b.drifting).toBe(true);
      return b.charge;
    };
    expect(charge(loop, STRAIGHT, 1)).toBe(0);
    expect(charge(loop, STRAIGHT, -1)).toBe(0);
    expect(charge(loop, BEND, -1)).toBe(0);
    const right = charge(loop, BEND, 1);
    expect(right).toBeGreaterThan(MINI_CHARGE);
    expect(charge(mirrored, BEND, -1)).toBeCloseTo(right);
  });
  it("braking cancels a charged slide and stabilizes the bar", () => {
    const b = new Slider();
    b.speed = 34;
    b.charge = FULL_CHARGE;
    b.step(loop, { ...input, brake: true });
    expect(b.charge).toBe(0);
    expect(b.turbo).toBe(0);
    expect(b.speed).toBeLessThan(34);
  });
  it("spends only one charge for a held Shift key", () => {
    const b = new Slider();
    b.boosts = 3;
    for (let j = 0; j < 75; j++) b.step(loop, { ...input, boost: true });
    expect(b.boosts).toBe(2);
    b.step(loop, input);
    b.step(loop, { ...input, boost: true });
    expect(b.boosts).toBe(1);
  });
  it("releases the wall and can always recover without losing progress", () => {
    const b = new Slider();
    b.speed = 29;
    b.offset = 8.4;
    b.slip = 13;
    b.step(loop, input);
    expect(b.wallHit).toBe(true);
    expect(b.slip).toBeLessThan(0);
    const d = b.distance;
    b.recenter();
    expect(b.offset).toBe(0);
    expect(b.distance).toBe(d);
    for (let j = 0; j < 55; j++) b.step(loop, input);
    expect(b.speed).toBeGreaterThan(22);
  });
  it("separates side by side contact even when one bar is pinned to a rail", () => {
    const a = new Slider(),
      b = new Slider();
    a.offset = loop.width * 0.5 - 1.02;
    b.offset = a.offset - 0.5;
    a.distance = loop.length;
    for (let i = 0; i < 6; i++) bump(a, b, loop.length, loop.width);
    expect(a.offset).toBeCloseTo(loop.width * 0.5 - 1.02);
    expect(a.offset - b.offset).toBeCloseTo(2.32);
    expect(a.distance).toBe(loop.length);
    expect(b.distance).toBe(0);
  });
  it("awards one landing boost for a timely trick and ignores late presses", () => {
    for (const tick of [4, 38]) {
      const a = new Slider();
      a.speed = 31;
      a.jump();
      let landed = 0;
      for (let i = 0; i < 60; i++) {
        a.step(loop, { ...input, drift: tick === i, steer: -1 });
        if (i === tick && tick === 4) expect(a.trickDirection).toBe(-1);
        if (a.landedTrick) landed++;
      }
      expect(landed).toBe(tick === 4 ? 1 : 0);
      expect(a.turbo > 0).toBe(tick === 4);
      expect(a.trickStart).toBe(0);
    }
  });
  it("arcs over rivals and returns to ground", () => {
    const b = new Slider(),
      r = new Slider();
    b.jump();
    for (let j = 0; j < 28; j++) b.step(loop, input);
    expect(b.altitude).toBeGreaterThan(3);
    r.distance = b.distance;
    expect(bump(b, r, loop.length, loop.width)).toBe(false);
    for (let j = 0; j < 29; j++) b.step(loop, input);
    expect(b.altitude).toBe(0);
    r.distance = b.distance + loop.length;
    r.offset = b.offset + 0.5;
    r.slip = -2;
    b.slip = 2;
    expect(bump(b, r, loop.length, loop.width)).toBe(true);
    expect(b.slip + r.slip).toBeCloseTo(0);
  });
});

import { describe, expect, it } from "vitest";
import {
  Marks,
  MARK_STEPS,
  Path,
  racingInput,
  Ride,
  Soap,
  type ControlPoint,
} from ".";

const handling = { speed: 50, grip: 2.8, burst: 1 };
const ring = Array.from({ length: 24 }, (_, i): ControlPoint => {
  const turn = (i * Math.PI) / 12;
  return [200 * Math.sin(turn), 200 * Math.cos(turn), 0, 0];
});
const W = { ...racingInput(), throttle: 1 };

/** A level ring with a jet and a leap, and a soap that slides along it. */
function start(distance = 600, offset = 3) {
  const ride = new Ride(new Path(ring), 22, [[2, 4]], [[8, 9]]);
  const marks = new Marks(ride, 2);
  const leader = new Soap(handling);
  Object.assign(leader, { distance, offset });
  const slide = (steps: number, metres = 0.8) => {
    for (let i = 0; i < steps; i++) {
      leader.distance += metres;
      marks.lay(0, leader);
    }
  };
  return { ride, marks, leader, slide };
}
const at = (distance: number, offset: number) =>
  Object.assign(new Soap(handling), { distance, offset });

describe("marks", () => {
  it("last one second", () => {
    const { marks, slide } = start();
    slide(1);
    const place = 600.8;
    slide(MARK_STEPS - 1);
    expect(marks.lane(0, place)).toBeCloseTo(3);
    slide(1);
    expect(marks.lane(0, place)).toBeCloseTo(3);
    slide(1);
    expect(marks.lane(0, place)).toBeUndefined();
  });
  it("follow the soap from side to side", () => {
    const { marks, leader, slide } = start(600, -4);
    slide(2);
    leader.offset = -2;
    slide(1);
    expect(marks.lane(0, 601.2)).toBeCloseTo(-4);
    expect(marks.lane(0, 602)).toBeCloseTo(-3);
    // There's nothing ahead of the soap.
    expect(marks.lane(0, 602.5)).toBeUndefined();
  });
  it("help others that touch them, but never the soap that left them", () => {
    const { marks, leader, slide } = start();
    slide(40);
    expect(marks.find(1, at(620, 3))).toBe(true);
    expect(marks.leaders[1]).toBe(0);
    expect(marks.find(1, at(620, 4.6))).toBe(true);
    expect(marks.find(1, at(620, 5))).toBe(false);
    expect(marks.leaders[1]).toBe(-1);
    expect(marks.find(0, leader)).toBe(false);
    expect(marks.find(0, at(620, 3))).toBe(false);
  });
  it("work across the line and for a soap that is a lap down", () => {
    const { ride, marks, slide } = start();
    const { length } = ride;
    slide(20);
    expect(marks.lane(0, 610 - length)).toBeCloseTo(3);
    expect(marks.lane(0, 610 + length)).toBeCloseTo(3);
    const late = start(length - 10);
    late.slide(30);
    expect(late.marks.lane(0, length + 5)).toBeCloseTo(3);
    expect(late.marks.lane(0, 5)).toBeCloseTo(3);
  });
  it("aren't left on a jet, in a leap, under a tap or after the finish", () => {
    const { path } = start().ride;
    for (const point of [2, 8]) {
      const { marks, slide } = start(path.marks[point]! - 10);
      slide(30);
      expect(marks.lane(0, path.marks[point]! - 5)).toBeCloseTo(3);
      expect(marks.lane(0, path.marks[point]! + 5)).toBeUndefined();
    }
    const { marks, leader, slide } = start();
    slide(30);
    for (let i = 0; i < MARK_STEPS - 5; i++) marks.lay(0, leader, true);
    expect(marks.lane(0, 623)).toBeCloseTo(3);
    for (let i = 0; i < 10; i++) marks.lay(0, leader, true);
    expect(marks.lane(0, 623)).toBeUndefined();
  });
  it("neither come from a soap off a ramp nor pull one", () => {
    const { marks, leader, slide } = start();
    slide(10);
    leader.jump();
    slide(10);
    leader.flight = 0;
    slide(10);
    expect(marks.lane(0, 604)).toBeCloseTo(3);
    expect(marks.lane(0, 612)).toBeUndefined();
    expect(marks.lane(0, 620)).toBeCloseTo(3);
    const above = at(604, 3);
    expect(marks.find(1, above)).toBe(true);
    above.jump();
    expect(marks.find(1, above)).toBe(false);
  });
  it("go when a soap is put back", () => {
    const { marks, slide } = start();
    slide(30);
    marks.wipe(0);
    expect(marks.lane(0, 610)).toBeUndefined();
  });
  it("push a soap only while it accelerates", () => {
    const { ride } = start();
    const speed = (throttle: number, towed: boolean) => {
      const bar = at(600, 0);
      bar.along = 50;
      for (let i = 0; i < 60; i++) {
        bar.offset = bar.slip = 0;
        ride.step(bar, { ...W, throttle }, towed);
      }
      return bar.along;
    };
    expect(speed(1, true)).toBeGreaterThan(speed(1, false) + 3);
    expect(speed(1, true)).toBeLessThan(speed(1, false) + 9);
    expect(speed(0, true)).toBe(speed(0, false));
  });
});

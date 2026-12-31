import { describe, expect, it } from "vitest";
import {
  LEAP_SPEED,
  Path,
  racingInput,
  Ride,
  Soap,
  type ControlPoint,
  type RacingInput,
} from ".";

const input = (change: Partial<RacingInput> = {}): RacingInput => ({
  ...racingInput(),
  ...change,
});
const handling = { speed: 50, grip: 2.8, burst: 1 };
const ring = Array.from({ length: 24 }, (_, i): ControlPoint => {
  const turn = (i * Math.PI) / 12;
  return [200 * Math.sin(turn), 200 * Math.cos(turn), 0, 0];
});

describe("ride", () => {
  it("adds nothing to a bar on level road, until it slides", () => {
    // Too gentle a bend to slide in.
    const ride = new Ride(new Path(ring), 22);
    const bar = new Soap(handling),
      other = new Soap(handling);
    for (let i = 0; i < 700; i++) {
      const now = input({
        throttle: i % 200 < 170 ? 1 : 0,
        steer: i % 40 < 6 ? (i % 80 < 40 ? 1 : -1) : 0,
      });
      ride.step(bar, now);
      other.step(ride, now);
    }
    expect(other.distance).toBeGreaterThan(200);
    expect(bar.distance).toBeCloseTo(other.distance, 0);
    expect(bar.offset).toBeCloseTo(other.offset, 0);
    expect(bar.speed).toBeCloseTo(other.speed, 0);
  });
  it("flies over a gap without grip, drive or rails", () => {
    const ride = new Ride(new Path(ring), 22, [], [[4, 6]]);
    const bar = new Soap(handling);
    bar.distance = ride.path.marks[4]! - 0.2;
    bar.along = 5;
    bar.slip = 30;
    let steps = 0;
    ride.step(bar, input({ throttle: 1, steer: 1, drift: true }));
    expect(bar.gap).toBe(false);
    while (!bar.gap) ride.step(bar, input({ throttle: 1, drift: true }));
    while (bar.distance < ride.path.marks[6]! && steps++ < 600) {
      ride.step(bar, input({ throttle: 1, steer: 1, drift: true }));
      expect(bar.along).toBeGreaterThan(LEAP_SPEED - 2);
      expect(bar.gap).toBe(true);
      // The jump of a ramp is something else. It would lift the bar.
      expect(bar.altitude).toBe(0);
      expect(bar.wallHit).toBe(false);
      expect(Math.abs(bar.offset)).toBeLessThan(11);
    }
    ride.step(bar, input());
    expect(bar.gap).toBe(false);
  });
  it("puts a bar back at the edge of a gap, on the same lap", () => {
    const ride = new Ride(new Path(ring), 22, [], [[4, 6]]);
    const bar = new Soap(handling);
    bar.distance = ride.length + ride.path.marks[5]!;
    ride.step(bar, input());
    expect(bar.gap).toBe(true);
    ride.recover(bar);
    expect(bar.gap).toBe(false);
    expect(bar.distance).toBeCloseTo(
      ride.length + ride.path.marks[4]! - 0.5,
      6,
    );
    bar.distance = 100;
    bar.offset = 6;
    ride.recover(bar);
    expect(bar.distance).toBe(100);
    expect(bar.offset).toBe(0);
  });
  /** Slides over a gap and tells what the bar did on the way. `from` and `to` are
   * the metres after the edge between which Space is held. */
  const leap = (from: number, to: number) => {
    const ride = new Ride(new Path(ring), 22, [], [[4, 6]]);
    const bar = new Soap(handling);
    const edge = ride.path.marks[4]!;
    Object.assign(bar, { distance: edge - 3, along: 45 });
    const turns: number[] = [];
    let landed = 0;
    while (bar.distance < edge + 130) {
      const flown = bar.distance - edge;
      const drift = flown >= from && flown < to;
      ride.step(bar, input({ throttle: 1, drift }));
      if (ride.path.find(bar.distance, ride.leaps))
        turns.push(ride.rolled(bar));
      else expect(ride.rolled(bar)).toBe(0);
      if (bar.landedTrick) landed++;
    }
    return { turns, landed, turbo: bar.turbo, bar };
  };
  it("rolls over a gap for a held Space, and boosts the landing once", () => {
    const { turns, landed, bar } = leap(-3, 130);
    expect(landed).toBe(1);
    expect(bar.trickStart).toBe(0);
    for (const [i, turn] of turns.entries())
      expect(turn).toBeGreaterThanOrEqual(turns[i - 1] ?? 0);
    expect(turns.at(-1)).toBeGreaterThan(0.97);
    expect(turns.at(-1)).toBeLessThanOrEqual(1);
  });
  it("still rolls when Space comes a little late, but not too late", () => {
    expect(leap(40, 45).landed).toBe(1);
    expect(leap(70, 100).landed).toBe(0);
    expect(leap(-9, -8).landed).toBe(0);
  });
  it("rolls once off a ramp, from takeoff to landing", () => {
    const ride = new Ride(new Path(ring), 22);
    const bar = new Soap(handling);
    Object.assign(bar, { distance: 100, along: 45 });
    bar.jump();
    let turn = 0,
      landed = 0;
    while (bar.flight) {
      const before = turn;
      ride.step(bar, input({ throttle: 1, drift: true }));
      if (bar.landedTrick) landed++;
      if (bar.flight) turn = ride.rolled(bar);
      expect(turn).toBeGreaterThanOrEqual(before);
    }
    expect(turn).toBeGreaterThan(0.97);
    expect(landed).toBe(1);
    expect(ride.rolled(bar)).toBe(0);
  });
  it("forgets a roll when the bar is put back", () => {
    const ride = new Ride(new Path(ring), 22, [], [[4, 6]]);
    const bar = new Soap(handling);
    Object.assign(bar, { distance: ride.path.marks[4]! + 5, along: 45 });
    ride.step(bar, input({ drift: true }));
    ride.step(bar, input());
    expect(ride.rolled(bar)).toBeGreaterThan(0);
    ride.recover(bar);
    ride.step(bar, input());
    expect(bar.landedTrick).toBe(false);
  });
});

describe("things on a ride", () => {
  const ride = new Ride(new Path(ring), 22);
  /** Just under a second from 180 km/h, with something done to the bar on the
   * way. Nobody steers, so any later it could be at a rail. */
  const slide = (touch: (bar: Soap, step: number) => void) => {
    const bar = new Soap(handling);
    bar.along = 50;
    let slowest = 50,
      fastest = 50,
      widest = 0;
    for (let i = 0; i < 50; i++) {
      touch(bar, i);
      ride.step(bar, input({ throttle: 1 }));
      slowest = Math.min(slowest, bar.speed);
      fastest = Math.max(fastest, bar.speed);
      widest = Math.max(widest, bar.broadside);
    }
    return { slowest, fastest, widest, distance: bar.distance };
  };
  const free = slide(() => {});
  it("slow a bar down without stopping it", () => {
    const paste = slide((bar, i) => i || ride.smear(bar));
    const hit = slide((bar, i) => i || ride.strike(bar, 1));
    for (const { slowest, distance } of [paste, hit]) {
      // It drops from 180 km/h to between 70 and 125.
      expect(slowest).toBeGreaterThan(20);
      expect(slowest).toBeLessThan(35);
      expect(distance).toBeLessThan(free.distance - 9);
    }
    expect(paste.widest).toBeLessThan(0.05);
    // A hit also turns it, but it doesn't spin.
    expect(hit.widest).toBeGreaterThan(0.1);
    expect(hit.widest).toBeLessThan(0.6);
  });
  it("hold a sliding bar in the paste as much as a straight one", () => {
    const run = (yaw: number) => {
      const bar = new Soap(handling);
      Object.assign(bar, { along: 50, yaw });
      ride.smear(bar);
      const before = bar.speed;
      ride.step(bar, input());
      return before - bar.speed;
    };
    expect(run(0.7)).toBeGreaterThan(run(0));
  });
  it("carry a bar on in the water of a tap", () => {
    const { fastest, distance } = slide((bar, i) => {
      if (i < 40) ride.carry(bar);
    });
    expect(fastest).toBeGreaterThan(55);
    expect(fastest).toBeLessThan(65);
    expect(distance).toBeGreaterThan(free.distance + 3);
  });
});

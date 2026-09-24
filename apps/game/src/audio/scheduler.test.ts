import { describe, expect, it } from "vitest";
import { secondsPerStep, StepScheduler, swingOffset } from "./scheduler";

const collect = (
  scheduler: StepScheduler,
  now: number,
  horizon: number,
): [number, number][] => {
  const out: [number, number][] = [];
  scheduler.advance(now, horizon, (step, time) => out.push([step, time]));
  return out;
};

describe("secondsPerStep", () => {
  it("gives 16th notes at 120 BPM as 125 ms", () => {
    expect(secondsPerStep(120, 4)).toBeCloseTo(0.125, 12);
    expect(secondsPerStep(90, 4)).toBeCloseTo(1 / 6, 12);
  });
});

describe("swingOffset", () => {
  it("delays only odd steps", () => {
    expect(swingOffset(0, 0.1, 0.2)).toBe(0);
    expect(swingOffset(1, 0.1, 0.2)).toBeCloseTo(0.02, 12);
    expect(swingOffset(4, 0.1, 0.2)).toBe(0);
  });
});

describe("StepScheduler", () => {
  it("schedules exactly the steps inside the lookahead window", () => {
    const s = new StepScheduler(0.125);
    s.start(1);
    expect(collect(s, 1, 1.3)).toEqual([
      [0, 1],
      [1, 1.125],
      [2, 1.25],
    ]);
    // Next tick continues where it left off, without duplicates.
    expect(collect(s, 1.05, 1.4)).toEqual([[3, 1.375]]);
    expect(collect(s, 1.06, 1.4)).toEqual([]);
  });

  it("does not drift over many ticks", () => {
    const step = secondsPerStep(128, 4);
    const s = new StepScheduler(step);
    s.start(0);
    let last = 0;
    let lastStep = 0;
    for (let now = 0; now < 60; now += 0.025) {
      s.advance(now, now + 0.1, (i, time) => {
        last = time;
        lastStep = i;
      });
    }
    expect(last).toBeCloseTo(lastStep * step, 9);
  });

  it("skips missed steps after a stall instead of bursting", () => {
    const s = new StepScheduler(0.1);
    s.start(0);
    collect(s, 0, 0.1);
    // Timer starved for ~5 s: only near-future steps fire, and bar
    // position is kept (step index reflects elapsed time).
    const fired = collect(s, 5.02, 5.12);
    expect(fired.length).toBeLessThanOrEqual(2);
    expect(fired[0]?.[0]).toBe(51);
    expect(fired[0]?.[1]).toBeCloseTo(5.1, 9);
  });

  it("applies swing to odd steps' times", () => {
    const s = new StepScheduler(0.1, 0.25);
    s.start(0);
    const fired = collect(s, 0, 0.25);
    const times = fired.map(([, t]) => t);
    expect(times).toHaveLength(3);
    [0, 0.125, 0.2].forEach((expected, i) => {
      expect(times[i]).toBeCloseTo(expected, 12);
    });
  });
});

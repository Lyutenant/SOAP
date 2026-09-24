import { describe, expect, it } from "vitest";
import {
  DEFAULT_RACING_LINE_OPTIONS,
  planRacingLine,
  routeStations,
} from "./racingLine";

const offsets = Array.from({ length: 21 }, (_, j) => (j - 10) * 0.05);
const stations = routeStations(
  [
    [0, 0, 0],
    [0, 0, 6],
  ],
  0.1,
);
const flat = () => stations.map(() => offsets.map(() => 0));

describe("routeStations", () => {
  it("spaces stations along the centerline with left-pointing normals", () => {
    expect(stations).toHaveLength(61);
    expect(stations[10]!.z).toBeCloseTo(1);
    expect(stations[10]!.s).toBeCloseTo(1);
    // Traveling +z, left is +x (Y-up, right-handed).
    expect(stations[10]!.nx).toBeCloseTo(1);
    expect(stations[10]!.nz).toBeCloseTo(0);
  });
});

describe("planRacingLine", () => {
  it("keeps to the centerline on open floor", () => {
    const line = planRacingLine(stations, offsets, flat(), [], []);
    expect(line).not.toBeNull();
    expect(line!.every((offset) => Math.abs(offset) < 1e-9)).toBe(true);
  });

  it("goes round a raised obstacle, never over it, with clearance", () => {
    const heights = flat();
    // A 0.2 m tall block on the centerline, z 2.5-3.0, x -0.2..0.2.
    for (let i = 25; i <= 30; i += 1) {
      for (let j = 6; j <= 14; j += 1) {
        heights[i]![j] = 0.2;
      }
    }
    const line = planRacingLine(stations, offsets, heights, [], []);
    expect(line).not.toBeNull();
    for (let i = 25; i <= 30; i += 1) {
      expect(Math.abs(line![i]!)).toBeGreaterThan(0.2);
    }
  });

  it("passes through every gate span", () => {
    const line = planRacingLine(
      stations,
      offsets,
      flat(),
      [{ station: 40, minOffset: 0.3, maxOffset: 0.45 }],
      [],
    );
    expect(line![40]).toBeGreaterThanOrEqual(0.3);
    expect(line![40]).toBeLessThanOrEqual(0.45);
  });

  it("detours through pickups", () => {
    const line = planRacingLine(stations, offsets, flat(), [], [[0.3, 0.1, 3]]);
    expect(line![30]).toBeCloseTo(0.3, 1);
  });

  it("returns null when a wall closes the route", () => {
    const heights = flat();
    heights[20] = offsets.map(() => 0.4);
    expect(planRacingLine(stations, offsets, heights, [], [])).toBeNull();
  });

  it("allows drops but not climbs beyond the step limit", () => {
    const heights = flat();
    for (let i = 30; i < heights.length; i += 1) {
      heights[i] = offsets.map(() => -0.3);
    }
    expect(planRacingLine(stations, offsets, heights, [], [])).not.toBeNull();
    const up = flat();
    for (let i = 30; i < up.length; i += 1) {
      up[i] = offsets.map(() => DEFAULT_RACING_LINE_OPTIONS.climb * 2);
    }
    expect(planRacingLine(stations, offsets, up, [], [])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import type { SoapInput } from "@soap/physics";
import type { Vec3Tuple } from "@soap/track-schema";
import {
  Autopilot,
  DEFAULT_AUTOPILOT_CONFIG,
  RoutePath,
  bestOpenAngle,
  isDirectionClear,
  signedAngleXZ,
  travelDirection,
  type AutopilotState,
} from "./autopilot";

const clearRays = () => DEFAULT_AUTOPILOT_CONFIG.rayAngles.map(() => Infinity);

function state(
  position: [number, number, number],
  heading: [number, number],
  velocity: [number, number, number],
  clearance: number[] = clearRays(),
  nextGate = 0,
): AutopilotState {
  return {
    position: { x: position[0], y: position[1], z: position[2] },
    heading: { x: heading[0], z: heading[1] },
    velocity: { x: velocity[0], y: velocity[1], z: velocity[2] },
    nextGate,
    clearance,
  };
}

const input = (): SoapInput => ({ steer: 0, throttle: 0, brake: 0 });
const straight: Vec3Tuple[] = [
  [0, 0, 0],
  [0, 0, 40],
];

describe("signedAngleXZ", () => {
  it("is positive toward +x when facing +z (left in the Y-up right-handed world)", () => {
    expect(signedAngleXZ(0, 1, 1, 0)).toBeCloseTo(Math.PI / 2);
    expect(signedAngleXZ(0, 1, -1, 0)).toBeCloseTo(-Math.PI / 2);
    expect(signedAngleXZ(0, 1, 0, 1)).toBeCloseTo(0);
  });
});

describe("RoutePath", () => {
  const l = new RoutePath([
    [0, 0, 0],
    [0, 0, 10],
    [-10, 0, 10],
  ]);

  it("measures arc length and projects points onto the nearest segment", () => {
    expect(l.length).toBeCloseTo(20);
    const hit = l.project({ x: 0.5, y: 0, z: 4 }, 0, 1, {
      segment: 0,
      distance: 0,
      offset: 0,
    });
    expect(hit.segment).toBe(0);
    expect(hit.distance).toBeCloseTo(4);
    expect(hit.offset).toBeCloseTo(0.5);
    const late = l.project({ x: -6, y: 0, z: 10.3 }, 0, 1, {
      segment: 0,
      distance: 0,
      offset: 0,
    });
    expect(late.segment).toBe(1);
    expect(late.distance).toBeCloseTo(16);
  });

  it("looks up points by arc length, clamped to the ends", () => {
    const out = { x: 0, y: 0, z: 0 };
    l.pointAt(15, out);
    expect([out.x, out.z]).toEqual([-5, 10]);
    l.pointAt(99, out);
    expect([out.x, out.z]).toEqual([-10, 10]);
  });

  it("reports the turn inside a window, and none on a straight", () => {
    expect(l.turnAngle(5, 12)).toBeCloseTo(Math.PI / 2);
    expect(l.turnAngle(0, 9)).toBe(0);
  });
});

describe("travelDirection", () => {
  it("follows the velocity when moving, the heading when nearly stopped", () => {
    const out = { x: 0, z: 0 };
    travelDirection({ x: 0, z: 1 }, { x: 3, z: 0 }, out);
    expect([out.x, out.z]).toEqual([1, 0]);
    travelDirection({ x: 0, z: 2 }, { x: 0.1, z: 0 }, out);
    expect([out.x, out.z]).toEqual([0, 1]);
  });
});

describe("ray clearance", () => {
  const angles = [-0.6, -0.3, 0, 0.3, 0.6];

  it("needs the nearest ray free to reach and its neighbors to the fraction", () => {
    expect(isDirectionClear(angles, [9, 9, 9, 9, 9], 2, 0)).toBe(true);
    expect(isDirectionClear(angles, [9, 9, 1, 9, 9], 2, 0)).toBe(false);
    expect(isDirectionClear(angles, [9, 1.5, 9, 9, 9], 2, 0, 0.5)).toBe(true);
    expect(isDirectionClear(angles, [9, 0.5, 9, 9, 9], 2, 0, 0.5)).toBe(false);
    // Outside the fan counts as clear: a turn the edge rays guard.
    expect(isDirectionClear(angles, [0, 0, 0, 0, 0], 2, 1.2)).toBe(true);
  });

  it("picks the open ray nearest the target, sticking with a committed side", () => {
    // Obstacle dead ahead, both sides open: the target (slightly right) wins.
    const clearance = [9, 9, 0.5, 9, 9];
    expect(bestOpenAngle(angles, clearance, 2, -0.05)).toBe(-0.6);
    // Committed to the left side, it stays there.
    expect(bestOpenAngle(angles, clearance, 2, -0.05, 0.6, 1)).toBe(0.6);
    // Nothing open: the roomiest ray.
    expect(bestOpenAngle(angles, [0.2, 0.4, 0.1, 1.5, 0.3], 2, 0)).toBe(0.3);
  });
});

describe("Autopilot", () => {
  it("turns toward the target: target left → steer left (negative)", () => {
    const left = new Autopilot(
      {
        centerline: [
          [1, 0, 0],
          [1, 0, 40],
        ],
        trackWidth: 2,
      },
      [],
    );
    const out = left.update(
      state([0, 0, 1], [0, 1], [0, 0, 2]),
      1 / 60,
      input(),
    );
    expect(out.steer).toBeLessThan(0);
    const right = new Autopilot(
      {
        centerline: [
          [-1, 0, 0],
          [-1, 0, 40],
        ],
        trackWidth: 2,
      },
      [],
    );
    expect(
      right.update(state([0, 0, 1], [0, 1], [0, 0, 2]), 1 / 60, input()).steer,
    ).toBeGreaterThan(0);
  });

  it("drives straight and brake-free along a clear straight", () => {
    const bot = new Autopilot({ centerline: straight, trackWidth: 2 }, [], {
      ...DEFAULT_AUTOPILOT_CONFIG,
      useBoost: false,
    });
    const out = bot.update(
      state([0, 0, 5], [0, 1], [0, 0, 4]),
      1 / 60,
      input(),
    );
    expect(Math.abs(out.steer)).toBeLessThan(0.05);
    expect(out.brake).toBe(0);
  });

  it("brakes for a sharp corner ahead", () => {
    const bot = new Autopilot(
      {
        centerline: [
          [0, 0, 0],
          [0, 0, 10],
          [-10, 0, 10],
        ],
        trackWidth: 2,
      },
      [],
    );
    const out = bot.update(
      state([0, 0, 8], [0, 1], [0, 0, 6]),
      1 / 60,
      input(),
    );
    expect(out.brake).toBeGreaterThan(0);
  });

  it("brakes and steers at once: the brake is independent of the steer", () => {
    const bot = new Autopilot(
      {
        centerline: [
          [0, 0, 0],
          [0, 0, 9],
          [-10, 0, 9],
        ],
        trackWidth: 2,
      },
      [],
      { ...DEFAULT_AUTOPILOT_CONFIG, useBoost: false },
    );
    // Well over the corner limit and already turning in: full lock and
    // a hard brake together (the brake-steer model had to trade them).
    const out = bot.update(
      state([0, 0, 8.5], [0, 1], [0, 0, 7]),
      1 / 60,
      input(),
    );
    expect(out.steer).toBe(1);
    expect(out.brake).toBe(1);
  });

  it("spends a boost only on a long clear straight, one tap at a time", () => {
    const bot = new Autopilot({ centerline: straight, trackWidth: 2 }, []);
    const s = state([0, 0, 2], [0, 1], [0, 0, 3.5]);
    expect(bot.update(s, 1 / 60, input()).throttle).toBe(1);
    expect(bot.update(s, 1 / 60, input()).throttle).toBe(0);
  });

  it("steers for the open side when the way ahead is blocked, and slows", () => {
    const bot = new Autopilot({ centerline: straight, trackWidth: 2 }, []);
    // Rays sorted right (negative) to left: block the center and the
    // right, leave the left open.
    const clearance = DEFAULT_AUTOPILOT_CONFIG.rayAngles.map((angle) =>
      angle <= 0.2 ? 0.4 : Infinity,
    );
    const out = bot.update(
      state([0, 0, 5], [0, 1], [0, 0, 3], clearance),
      1 / 60,
      input(),
    );
    expect(out.steer).toBeLessThan(0);
    expect(out.brake).toBeGreaterThan(0);
    expect(out.throttle).toBe(0);
  });

  it("turns back for a gate it missed instead of driving on", () => {
    const bot = new Autopilot({ centerline: straight, trackWidth: 2 }, [
      [0, 0, 10],
    ]);
    // Past the gate at z 10 without having passed it (nextGate 0).
    const out = bot.update(
      state([0, 0, 13], [0, 1], [0, 0, 2], clearRays(), 0),
      1 / 60,
      input(),
    );
    expect(Math.abs(out.steer)).toBe(1);
  });
});

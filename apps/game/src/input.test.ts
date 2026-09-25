import { describe, expect, it } from "vitest";
import type { SoapInput } from "@soap/physics";
import { PHYSICS_STEP_SECONDS } from "@soap/physics";
import {
  BRAKE_DEAD_ZONE,
  PlayerInput,
  STEER_DEAD_ZONE,
  STEER_EXPO,
  STEER_RAMP_SECONDS,
  STEER_RETURN_SECONDS,
  rampDigitalSteer,
  resolvePadPosition,
  resolveSoapInput,
  steerCurve,
} from "./input";

const resolve = (
  digitalSteer: number,
  throttle: boolean,
  brake: boolean,
  analogSteer = 0,
  analogBrake = 0,
): SoapInput =>
  resolveSoapInput(digitalSteer, throttle, brake, analogSteer, analogBrake, {
    steer: 0,
    throttle: 0,
    brake: 0,
  });

describe("resolveSoapInput", () => {
  it("passes the ramped digital steer, throttle and brake through", () => {
    expect(resolve(-1, false, false).steer).toBe(-1);
    expect(resolve(0.4, false, false).steer).toBe(0.4);
    expect(resolve(0, true, false)).toEqual({
      steer: 0,
      throttle: 1,
      brake: 0,
    });
    expect(resolve(0, false, true)).toEqual({
      steer: 0,
      throttle: 0,
      brake: 1,
    });
  });

  it("steering never brakes: full lock leaves the brake at zero", () => {
    expect(resolve(1, false, false).brake).toBe(0);
    expect(resolve(0, false, false, -1, 0).brake).toBe(0);
  });

  it("writes into the provided object without replacing it", () => {
    const out: SoapInput = { steer: 0, throttle: 0, brake: 0 };
    expect(resolveSoapInput(1, true, false, 0, 0, out)).toBe(out);
    expect(out).toEqual({ steer: 1, throttle: 1, brake: 0 });
  });

  it("merges analog forces: steer sums and clamps, brake takes the max", () => {
    expect(resolve(0, false, false, -0.4, 0.3)).toEqual({
      steer: -0.4,
      throttle: 0,
      brake: 0.3,
    });
    // Keyboard right + analog right saturates at full steer.
    expect(resolve(1, false, false, 0.7, 0).steer).toBe(1);
    // Digital brake outweighs a lighter analog brake and vice versa.
    expect(resolve(0, false, true, 0, 0.3).brake).toBe(1);
    expect(resolve(0, false, false, 0, 0.6).brake).toBe(0.6);
    // Out-of-range values are clamped, not trusted.
    expect(resolve(3, false, false, 5, -2)).toEqual({
      steer: 1,
      throttle: 0,
      brake: 0,
    });
  });
});

describe("steerCurve", () => {
  it("is dead around the center and full lock at the edge", () => {
    expect(steerCurve(0)).toBe(0);
    expect(steerCurve(STEER_DEAD_ZONE - 0.001)).toBe(0);
    expect(steerCurve(-(STEER_DEAD_ZONE - 0.001))).toBe(-0);
    expect(steerCurve(1)).toBeCloseTo(1, 12);
    expect(steerCurve(-1)).toBeCloseTo(-1, 12);
  });

  it("follows the expo curve (1-k)x + kx³ past the dead zone", () => {
    const x = 0.5;
    const deflection = STEER_DEAD_ZONE + x * (1 - STEER_DEAD_ZONE);
    expect(steerCurve(deflection)).toBeCloseTo(
      (1 - STEER_EXPO) * x + STEER_EXPO * x ** 3,
      12,
    );
    expect(steerCurve(-deflection)).toBeCloseTo(-steerCurve(deflection), 12);
  });

  it("is finer than linear near the center and monotonic to the edge", () => {
    // Halfway out commands well under half lock: fine control.
    expect(steerCurve(0.5)).toBeLessThan(0.4);
    expect(steerCurve(0.5)).toBeGreaterThan(0.2);
    let last = 0;
    for (let d = 0; d <= 1.0001; d += 0.01) {
      const y = steerCurve(Math.min(d, 1));
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
  });
});

describe("resolvePadPosition", () => {
  it("center and the top glide band are neutral", () => {
    expect(resolvePadPosition(0.5, 0)).toEqual({ steer: 0, brake: 0 });
    expect(
      resolvePadPosition(0.5 + STEER_DEAD_ZONE / 2 - 0.01, 0.1).steer,
    ).toBe(0);
    expect(resolvePadPosition(0.5, BRAKE_DEAD_ZONE - 0.01).brake).toBe(0);
  });

  it("horizontal position steers without braking; depth brakes without steering", () => {
    // Full left edge in the top band: full lock, zero brake.
    const edge = resolvePadPosition(0, 0.05);
    expect(edge.steer).toBeCloseTo(-1, 12);
    expect(edge.brake).toBe(0);
    // Bottom center: full brake, zero steer.
    expect(resolvePadPosition(0.5, 1)).toEqual({ steer: 0, brake: 1 });
  });

  it("edges and bottom saturate at full force", () => {
    expect(resolvePadPosition(1, 1).steer).toBeCloseTo(1, 12);
    expect(resolvePadPosition(1, 1).brake).toBe(1);
    // Positions outside the rect clamp instead of overshooting.
    const outside = resolvePadPosition(-0.5, 1.5);
    expect(outside.steer).toBeCloseTo(-1, 12);
    expect(outside.brake).toBe(1);
  });

  it("the brake rises linearly from the glide band to the bottom", () => {
    const mid = (BRAKE_DEAD_ZONE + 1) / 2;
    expect(resolvePadPosition(0.5, mid).brake).toBeCloseTo(0.5, 12);
    expect(resolvePadPosition(0.5, 0.9).brake).toBeGreaterThan(
      resolvePadPosition(0.5, 0.6).brake,
    );
  });
});

describe("rampDigitalSteer", () => {
  const steps = (seconds: number) => Math.round(seconds / PHYSICS_STEP_SECONDS);
  const hold = (
    from: number,
    left: boolean,
    right: boolean,
    count: number,
  ): number => {
    let steer = from;
    for (let i = 0; i < count; i += 1) {
      steer = rampDigitalSteer(steer, left, right, PHYSICS_STEP_SECONDS);
    }
    return steer;
  };

  it("ramps to full lock over STEER_RAMP_SECONDS instead of snapping", () => {
    const first = rampDigitalSteer(0, false, true, PHYSICS_STEP_SECONDS);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(0.25);
    expect(hold(0, false, true, steps(STEER_RAMP_SECONDS) - 2)).toBeLessThan(1);
    expect(hold(0, false, true, steps(STEER_RAMP_SECONDS) + 1)).toBe(1);
    expect(hold(0, true, false, steps(STEER_RAMP_SECONDS) + 1)).toBe(-1);
  });

  it("returns to center faster than it ramps out", () => {
    expect(STEER_RETURN_SECONDS).toBeLessThan(STEER_RAMP_SECONDS);
    expect(hold(1, false, false, steps(STEER_RETURN_SECONDS) + 1)).toBe(0);
    // Reversing passes through center at the return rate first.
    const reversing = hold(1, true, false, steps(STEER_RETURN_SECONDS) + 1);
    expect(reversing).toBeLessThanOrEqual(0);
    expect(hold(1, true, false, steps(0.3))).toBe(-1);
  });

  it("both sides held cancel to center — no longer a brake", () => {
    expect(hold(0, true, true, 10)).toBe(0);
    expect(hold(0.8, true, true, steps(STEER_RETURN_SECONDS) + 1)).toBe(0);
  });
});

describe("PlayerInput keyboard steering", () => {
  const key = (type: string, code: string) =>
    Object.assign(new Event(type), { code, repeat: false });

  it("A ramps the steer left per fixed step; S is a full brake; A+D is no brake", () => {
    const target = new EventTarget();
    const input = new PlayerInput();
    input.attachKeyboard(target as unknown as Window);
    target.dispatchEvent(key("keydown", "KeyA"));
    const first = input.update().steer;
    expect(first).toBeLessThan(0);
    expect(first).toBeGreaterThan(-0.25);
    for (let i = 0; i < 10; i += 1) {
      input.update();
    }
    expect(input.update()).toEqual({ steer: -1, throttle: 0, brake: 0 });
    target.dispatchEvent(key("keydown", "KeyD"));
    for (let i = 0; i < 10; i += 1) {
      input.update();
    }
    expect(input.update()).toEqual({ steer: 0, throttle: 0, brake: 0 });
    target.dispatchEvent(key("keydown", "Space"));
    expect(input.update().brake).toBe(1);
    input.clear();
    expect(input.update()).toEqual({ steer: 0, throttle: 0, brake: 0 });
  });
});

describe("PlayerInput boost taps", () => {
  const key = (type: string, code: string) =>
    Object.assign(new Event(type), { code, repeat: false });

  it("a tap between two steps is still one boost press", () => {
    const target = new EventTarget();
    const input = new PlayerInput();
    input.attachKeyboard(target as unknown as Window);
    target.dispatchEvent(key("keydown", "KeyW"));
    target.dispatchEvent(key("keyup", "KeyW"));
    expect(input.update().throttle).toBe(0);
    expect(input.consumeBoostPress()).toBe(true);
    expect(input.consumeBoostPress()).toBe(false);
  });

  it("release and re-press between two steps is a new press", () => {
    const target = new EventTarget();
    const input = new PlayerInput();
    input.attachKeyboard(target as unknown as Window);
    target.dispatchEvent(key("keydown", "KeyW"));
    input.update();
    expect(input.consumeBoostPress()).toBe(true);
    target.dispatchEvent(key("keyup", "KeyW"));
    target.dispatchEvent(key("keydown", "KeyW"));
    expect(input.update().throttle).toBe(1);
    expect(input.consumeBoostPress()).toBe(true);
  });

  it("clear() drops a pending tap", () => {
    const target = new EventTarget();
    const input = new PlayerInput();
    input.attachKeyboard(target as unknown as Window);
    target.dispatchEvent(key("keydown", "ArrowUp"));
    target.dispatchEvent(key("keyup", "ArrowUp"));
    input.clear();
    expect(input.consumeBoostPress()).toBe(false);
  });
});

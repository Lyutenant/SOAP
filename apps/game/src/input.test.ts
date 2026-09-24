import { describe, expect, it } from "vitest";
import type { SoapInput } from "@soap/physics";
import {
  BRAKE_DEAD_ZONE,
  PlayerInput,
  STEER_DEAD_ZONE,
  resolvePadPosition,
  resolveSoapInput,
} from "./input";

const resolve = (
  left: boolean,
  right: boolean,
  throttle: boolean,
  brake: boolean,
  analogSteer = 0,
  analogBrake = 0,
): SoapInput =>
  resolveSoapInput(left, right, throttle, brake, analogSteer, analogBrake, {
    steer: 0,
    throttle: 0,
    brake: 0,
  });

describe("resolveSoapInput", () => {
  it("steers toward the held side", () => {
    expect(resolve(true, false, false, false).steer).toBe(-1);
    expect(resolve(false, true, false, false).steer).toBe(1);
  });

  it("passes throttle and brake through", () => {
    expect(resolve(false, false, true, false)).toEqual({
      steer: 0,
      throttle: 1,
      brake: 0,
    });
    expect(resolve(false, false, false, true)).toEqual({
      steer: 0,
      throttle: 0,
      brake: 1,
    });
  });

  it("both sides held is a straight brake", () => {
    expect(resolve(true, true, false, false)).toEqual({
      steer: 0,
      throttle: 0,
      brake: 1,
    });
  });

  it("the combo brake leaves single-side steering untouched", () => {
    expect(resolve(true, false, false, false)).toEqual({
      steer: -1,
      throttle: 0,
      brake: 0,
    });
    expect(resolve(false, true, false, false)).toEqual({
      steer: 1,
      throttle: 0,
      brake: 0,
    });
  });

  it("writes into the provided object without replacing it", () => {
    const out: SoapInput = { steer: 0, throttle: 0, brake: 0 };
    expect(resolveSoapInput(false, true, true, false, 0, 0, out)).toBe(out);
    expect(out).toEqual({ steer: 1, throttle: 1, brake: 0 });
  });

  it("merges analog forces: steer sums and clamps, brake takes the max", () => {
    expect(resolve(false, false, false, false, -0.4, 0.3)).toEqual({
      steer: -0.4,
      throttle: 0,
      brake: 0.3,
    });
    // Keyboard right + analog right saturates at full steer.
    expect(resolve(false, true, false, false, 0.7, 0).steer).toBe(1);
    // Digital brake outweighs a lighter analog brake and vice versa.
    expect(resolve(false, false, false, true, 0, 0.3).brake).toBe(1);
    expect(resolve(false, false, false, false, 0, 0.6).brake).toBe(0.6);
    // Out-of-range analog values are clamped, not trusted.
    expect(resolve(false, false, false, false, 5, -2)).toEqual({
      steer: 1,
      throttle: 0,
      brake: 0,
    });
  });
});

describe("resolvePadPosition", () => {
  it("center and top band are the neutral dead zone", () => {
    expect(resolvePadPosition(0.5, 0)).toEqual({ steer: 0, brake: 0 });
    expect(resolvePadPosition(0.5 + STEER_DEAD_ZONE / 2 - 0.01, 0.1)).toEqual({
      steer: 0,
      brake: 0,
    });
    expect(resolvePadPosition(0.5, BRAKE_DEAD_ZONE - 0.01).brake).toBe(0);
  });

  it("edges and bottom saturate at full force", () => {
    expect(resolvePadPosition(0, 1)).toEqual({ steer: -1, brake: 1 });
    expect(resolvePadPosition(1, 1)).toEqual({ steer: 1, brake: 1 });
    // Positions outside the rect clamp instead of overshooting.
    expect(resolvePadPosition(-0.5, 1.5)).toEqual({ steer: -1, brake: 1 });
  });

  it("mid positions grade continuously between dead zone and edge", () => {
    const mid = resolvePadPosition(0.8, 0.6);
    expect(mid.steer).toBeGreaterThan(0);
    expect(mid.steer).toBeLessThan(1);
    expect(mid.brake).toBeGreaterThan(0);
    expect(mid.brake).toBeLessThan(1);
    // Farther out is always stronger.
    expect(resolvePadPosition(0.9, 0.8).steer).toBeGreaterThan(mid.steer);
    expect(resolvePadPosition(0.9, 0.8).brake).toBeGreaterThan(mid.brake);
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

import { describe, expect, it } from "vitest";
import type { SoapInput } from "@soap/physics";
import { resolveSoapInput } from "./input";

const resolve = (
  left: boolean,
  right: boolean,
  throttle: boolean,
  brake: boolean,
  comboBrake: boolean,
): SoapInput =>
  resolveSoapInput(left, right, throttle, brake, comboBrake, {
    steer: 0,
    throttle: 0,
    brake: 0,
  });

describe("resolveSoapInput", () => {
  it("steers toward the held side", () => {
    expect(resolve(true, false, false, false, false).steer).toBe(-1);
    expect(resolve(false, true, false, false, false).steer).toBe(1);
  });

  it("passes throttle and brake through", () => {
    expect(resolve(false, false, true, false, false)).toEqual({
      steer: 0,
      throttle: 1,
      brake: 0,
    });
    expect(resolve(false, false, false, true, false)).toEqual({
      steer: 0,
      throttle: 0,
      brake: 1,
    });
  });

  it("default mode: both sides cancel to nothing (pinned regression)", () => {
    expect(resolve(true, true, false, false, false)).toEqual({
      steer: 0,
      throttle: 0,
      brake: 0,
    });
  });

  it("comboBrake: both sides held is a straight brake", () => {
    expect(resolve(true, true, false, false, true)).toEqual({
      steer: 0,
      throttle: 0,
      brake: 1,
    });
  });

  it("comboBrake leaves single-side steering untouched", () => {
    expect(resolve(true, false, false, false, true)).toEqual({
      steer: -1,
      throttle: 0,
      brake: 0,
    });
    expect(resolve(false, true, false, false, true)).toEqual({
      steer: 1,
      throttle: 0,
      brake: 0,
    });
  });

  it("writes into the provided object without replacing it", () => {
    const out: SoapInput = { steer: 0, throttle: 0, brake: 0 };
    expect(resolveSoapInput(false, true, true, false, false, out)).toBe(out);
    expect(out).toEqual({ steer: 1, throttle: 1, brake: 0 });
  });
});

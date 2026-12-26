import { describe, expect, it } from "vitest";
import { PHYSICS_STEP_HZ, PHYSICS_STEP_SECONDS } from "./index";

describe("physics constants", () => {
  it("steps at 60 Hz", () => {
    expect(PHYSICS_STEP_HZ).toBe(60);
    expect(PHYSICS_STEP_SECONDS).toBeCloseTo(1 / 60, 10);
  });
});

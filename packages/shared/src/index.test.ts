import { describe, expect, it } from "vitest";
import { clamp } from "./index";

describe("clamp", () => {
  it("returns the value when inside the range", () => {
    expect(clamp(0.5, 0, 1)).toBe(0.5);
  });

  it("clamps below the minimum", () => {
    expect(clamp(-2, 0, 1)).toBe(0);
  });

  it("clamps above the maximum", () => {
    expect(clamp(2, 0, 1)).toBe(1);
  });
});

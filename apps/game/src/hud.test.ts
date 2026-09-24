import { describe, expect, it } from "vitest";
import { soapHue } from "./hud";

describe("soapHue", () => {
  it("shifts from mint through lemon to coral as the bar wears", () => {
    expect(soapHue(1)).toBe(160);
    expect(soapHue(0.5)).toBeGreaterThan(40);
    expect(soapHue(0.5)).toBeLessThan(120);
    expect(soapHue(0.1)).toBe(8);
    expect(soapHue(0)).toBe(8);
  });

  it("is monotonic in the remaining bar", () => {
    let last = -1;
    for (let f = 0; f <= 1.0001; f += 0.05) {
      const hue = soapHue(f);
      expect(hue).toBeGreaterThanOrEqual(last);
      last = hue;
    }
  });
});

import { describe, expect, it } from "vitest";
import { formatDelta, formatTime } from "./format";

describe("formatTime", () => {
  it("formats minutes, seconds and centiseconds", () => {
    expect(formatTime(0)).toBe("0:00.00");
    expect(formatTime(5.4)).toBe("0:05.40");
    expect(formatTime(83.456)).toBe("1:23.46");
  });

  it("carries a rounded 60 seconds into the minute", () => {
    expect(formatTime(59.999)).toBe("1:00.00");
  });

  it("clamps junk to zero", () => {
    expect(formatTime(-3)).toBe("0:00.00");
    expect(formatTime(Number.NaN)).toBe("0:00.00");
  });
});

describe("formatDelta", () => {
  it("signs faster and slower times", () => {
    expect(formatDelta(-0.84)).toBe("−0.84");
    expect(formatDelta(1.2)).toBe("+1.20");
  });

  it("shows a tie as ±0.00", () => {
    expect(formatDelta(0.001)).toBe("±0.00");
  });

  it("switches to minutes for large deltas", () => {
    expect(formatDelta(75)).toBe("+1:15.00");
  });
});

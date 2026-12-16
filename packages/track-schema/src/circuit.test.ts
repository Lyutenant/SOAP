import { describe, it, expect } from "vitest";
import { parseCircuits } from "./circuit";

const track = {
  id: "ring",
  title: "Ring",
  room: "bath",
  laps: 3,
  width: 18,
  targets: [40, 48, 58],
  points: [
    [0, 0, 0],
    [0, 32, 0],
    [24, 54, 0],
    [56, 38, 2],
    [56, 0, 0],
    [32, -21, 0],
  ],
  features: [],
};

describe("built-in circuits", () => {
  it("validates a minimal loop and a populated loop", () => {
    expect(parseCircuits([track])[0]?.id).toBe("ring");
    expect(
      parseCircuits([
        {
          ...track,
          features: [
            ["pad", 25, 0.2],
            ["ramp", 821, 0.5],
          ],
        },
      ])[0]?.features.length,
    ).toBe(2);
  });
  it("rejects unsafe or ambiguous content with a path", () => {
    expect(() => parseCircuits([{ ...track, script: "run()" }])).toThrow("/0");
    expect(() => parseCircuits([{ ...track, title: "<script>" }])).toThrow(
      "/0/title",
    );
    expect(() => parseCircuits([{ ...track, id: "../../malformed" }])).toThrow(
      "/0/id",
    );
    expect(() => parseCircuits([track, track])).toThrow("/1/id");
    expect(() =>
      parseCircuits([{ ...track, features: [["remote", 56, 0]] }]),
    ).toThrow("/0/features/0/0");
    expect(() =>
      parseCircuits([{ ...track, features: [["pad", 98, -2]] }]),
    ).toThrow("/0/features/0/2");
  });
  it("blocks invalid geometry before scene construction", () => {
    expect(() => parseCircuits([{ ...track, targets: [40, 40, 60] }])).toThrow(
      "/0/targets",
    );
    expect(() => parseCircuits([{ ...track, width: 0 }])).toThrow("/0/width");
    expect(() =>
      parseCircuits([{ ...track, points: [...track.points, [1, 1, 0]] }]),
    ).toThrow("/0/points/6");
    expect(() =>
      parseCircuits([{ ...track, points: [...track.points, [0, -31, 34]] }]),
    ).toThrow("/0/points/5");
  });
});

import { describe, expect, it } from "vitest";
import { MenuLoadError, parseTrackIndex, parseTrackMeta } from "./catalog";

describe("parseTrackIndex", () => {
  it("accepts a non-empty list of unique ids", () => {
    expect(parseTrackIndex(["bathroom-01", "test-flat"])).toEqual([
      "bathroom-01",
      "test-flat",
    ]);
  });

  it.each([
    ["not an array", { tracks: [] }],
    ["empty", []],
    ["duplicates", ["a", "a"]],
    ["path traversal", ["../secret"]],
    ["non-strings", [1, 2]],
  ])("rejects %s", (_label, value) => {
    expect(() => parseTrackIndex(value)).toThrow(MenuLoadError);
  });
});

describe("parseTrackMeta", () => {
  it("reads name, author, description and medals", () => {
    expect(
      parseTrackMeta("sink", {
        metadata: { name: "Sink Run", author: "SOAP", description: "Wet." },
        medals: { gold: 20, silver: 25, bronze: 30 },
      }),
    ).toEqual({
      id: "sink",
      name: "Sink Run",
      author: "SOAP",
      description: "Wet.",
      medals: { gold: 20, silver: 25, bronze: 30 },
    });
  });

  it("degrades to the id for missing or junk manifests", () => {
    expect(parseTrackMeta("x", null)).toEqual({
      id: "x",
      name: "x",
      author: "",
      description: "",
      medals: null,
    });
    expect(
      parseTrackMeta("x", { metadata: { name: 42 }, medals: "gold" }).name,
    ).toBe("x");
  });

  it("cuts very long text", () => {
    const meta = parseTrackMeta("x", {
      metadata: { name: "n".repeat(500), description: "d".repeat(500) },
    });
    expect(meta.name.length).toBeLessThanOrEqual(80);
    expect(meta.description.length).toBeLessThanOrEqual(180);
  });
});

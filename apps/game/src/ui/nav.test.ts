import { describe, expect, it } from "vitest";
import { menuHref, nextTrackId, trackHref } from "./nav";

describe("trackHref", () => {
  it("sets the track and keeps other flags", () => {
    expect(trackHref("?debug=1&countdown=0", "office-01")).toBe(
      "?debug=1&countdown=0&track=office-01",
    );
    expect(trackHref("?track=a", "b")).toBe("?track=b");
    expect(trackHref("", "a")).toBe("?track=a");
  });
});

describe("menuHref", () => {
  it("drops only the track and lands on the track list", () => {
    expect(menuHref("/", "?track=a&debug=1")).toBe("/?debug=1#tracks");
    expect(menuHref("/soap/", "?track=a")).toBe("/soap/#tracks");
  });
});

describe("nextTrackId", () => {
  it("walks the index and wraps", () => {
    expect(nextTrackId(["a", "b", "c"], "a")).toBe("b");
    expect(nextTrackId(["a", "b", "c"], "c")).toBe("a");
  });

  it("has nowhere to go with a single track", () => {
    expect(nextTrackId(["a"], "a")).toBeNull();
    expect(nextTrackId([], "a")).toBeNull();
  });

  it("starts at the first track when the current one is unlisted", () => {
    expect(nextTrackId(["a", "b"], "zzz")).toBe("a");
  });
});

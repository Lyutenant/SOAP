import { describe, expect, it } from "vitest";
import type { DriveAudioState } from "../audio";
import type { GameSnapshot } from "../game";
import { driveStateFrom, isNewBest, sfxForEvent } from "./gameAudio";

const snapshot = (phase: GameSnapshot["phase"]): GameSnapshot => ({
  phase,
  elapsed: 3,
  passed: 0,
  total: 2,
  best: null,
  massFraction: 1,
  charges: 2,
  speed: 4,
  brake: 0.5,
  steer: -0.25,
  grounded: true,
  surface: "wet",
  countdown: 0,
});

describe("sfxForEvent", () => {
  it("maps race events to one-shots", () => {
    expect(sfxForEvent({ type: "countdown", value: 3 })).toBe("countdown-tick");
    expect(sfxForEvent({ type: "go" })).toBe("countdown-go");
    expect(
      sfxForEvent({ type: "checkpoint", index: 1, total: 2, split: 4 }),
    ).toBe("checkpoint");
    expect(sfxForEvent({ type: "pickup", charges: 3 })).toBe("pickup");
    expect(sfxForEvent({ type: "boost", charges: 1 })).toBe("boost");
    expect(sfxForEvent({ type: "respawn", reason: "fall" })).toBe("respawn");
    expect(sfxForEvent({ type: "respawn", reason: "worn" })).toBe("wear-out");
    expect(
      sfxForEvent({ type: "finish", seconds: 9, best: 9, previousBest: null }),
    ).toBe("finish");
    expect(sfxForEvent({ type: "impact", strength: 1 })).toBeNull();
    expect(sfxForEvent({ type: "restart" })).toBeNull();
  });
});

describe("isNewBest", () => {
  it("is true for a first finish or a faster time", () => {
    expect(isNewBest({ seconds: 10, previousBest: null })).toBe(true);
    expect(isNewBest({ seconds: 9, previousBest: 10 })).toBe(true);
    expect(isNewBest({ seconds: 10, previousBest: 10 })).toBe(false);
    expect(isNewBest({ seconds: 11, previousBest: 10 })).toBe(false);
  });
});

describe("driveStateFrom", () => {
  it("copies racing state into the reused object", () => {
    const out: DriveAudioState = {
      speed: 0,
      brake: 0,
      steer: 0,
      grounded: false,
      surface: null,
    };
    expect(driveStateFrom(snapshot("racing"), out)).toBe(out);
    expect(out).toEqual({
      speed: 4,
      brake: 0.5,
      steer: -0.25,
      grounded: true,
      surface: "wet",
    });
  });

  it("silences the drive layer outside racing", () => {
    const out: DriveAudioState = {
      speed: 0,
      brake: 0,
      steer: 0,
      grounded: true,
      surface: null,
    };
    expect(driveStateFrom(snapshot("countdown"), out)).toBeNull();
    expect(driveStateFrom(snapshot("finished"), out)).toBeNull();
  });
});

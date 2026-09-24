import { describe, expect, it } from "vitest";
import {
  computeDriveTargets,
  createDriveTargets,
  impactShape,
  RateGate,
  type DriveTargets,
} from "./mapping";
import type { DriveAudioState } from "./types";

const drive = (overrides: Partial<DriveAudioState> = {}): DriveTargets =>
  computeDriveTargets(
    {
      speed: 4,
      brake: 0,
      steer: 0,
      grounded: true,
      surface: "neutral",
      ...overrides,
    },
    createDriveTargets(),
  );

const LEVELS = [
  "hissGain",
  "grindGain",
  "wetGain",
  "stickyGain",
  "shimmerGain",
] as const;

describe("computeDriveTargets", () => {
  it("null silences every layer", () => {
    const t = computeDriveTargets(null, createDriveTargets());
    for (const key of LEVELS) expect(t[key]).toBe(0);
  });

  it("writes into and returns the supplied object", () => {
    const out = createDriveTargets();
    expect(computeDriveTargets(null, out)).toBe(out);
  });

  it("a resting soap is silent", () => {
    const t = drive({ speed: 0, brake: 1 });
    expect(t.hissGain).toBe(0);
    expect(t.grindGain).toBe(0);
  });

  it("hiss grows louder and brighter with speed", () => {
    const slow = drive({ speed: 2 });
    const cruise = drive({ speed: 4 });
    const boost = drive({ speed: 6.5 });
    expect(slow.hissGain).toBeLessThan(cruise.hissGain);
    expect(cruise.hissGain).toBeLessThan(boost.hissGain);
    expect(slow.hissFreq).toBeLessThan(boost.hissFreq);
  });

  it("grind needs brake, and scales with it", () => {
    expect(drive({ brake: 0 }).grindGain).toBe(0);
    expect(drive({ brake: 0.5 }).grindGain).toBeLessThan(
      drive({ brake: 1 }).grindGain,
    );
  });

  it("airborne fades all contact layers", () => {
    for (const surface of ["neutral", "wet", "sticky", "boost"] as const) {
      const t = drive({ grounded: false, brake: 1, surface });
      for (const key of LEVELS) expect(t[key]).toBe(0);
    }
  });

  it("each surface adds only its own layer", () => {
    const neutral = drive({ surface: null });
    expect(neutral.wetGain + neutral.stickyGain + neutral.shimmerGain).toBe(0);
    const wet = drive({ surface: "wet" });
    expect(wet.wetGain).toBeGreaterThan(0);
    expect(wet.hissGain).toBeLessThan(neutral.hissGain);
    const sticky = drive({ surface: "sticky", brake: 1 });
    expect(sticky.stickyGain).toBeGreaterThan(0);
    expect(sticky.grindFreq).toBeLessThan(drive({ brake: 1 }).grindFreq);
    const boost = drive({ surface: "boost" });
    expect(boost.shimmerGain).toBeGreaterThan(0);
    expect(drive({ surface: "boost", speed: 6.5 }).shimmerFreq).toBeGreaterThan(
      boost.shimmerFreq,
    );
  });

  it("pans the grind a little toward the steer side", () => {
    expect(drive({ steer: 1 }).pan).toBeGreaterThan(0);
    expect(drive({ steer: -1 }).pan).toBeLessThan(0);
    expect(Math.abs(drive({ steer: 5 }).pan)).toBeLessThanOrEqual(0.5);
  });

  it("clamps garbage input to finite, bounded values", () => {
    const t = drive({ speed: Number.NaN, brake: 7, steer: Infinity });
    for (const value of Object.values(t)) {
      expect(Number.isFinite(value)).toBe(true);
    }
    const fast = drive({ speed: 100, brake: 1 });
    for (const key of LEVELS) expect(fast[key]).toBeLessThanOrEqual(0.5);
  });
});

describe("impactShape", () => {
  it("harder hits are louder, longer and lower", () => {
    const soft = impactShape(0.1);
    const hard = impactShape(1);
    expect(hard.gain).toBeGreaterThan(soft.gain);
    expect(hard.decay).toBeGreaterThan(soft.decay);
    expect(hard.pitch).toBeLessThan(soft.pitch);
  });

  it("clamps out-of-range strengths", () => {
    expect(impactShape(5)).toEqual(impactShape(1));
    expect(impactShape(-1)).toEqual(impactShape(0));
    expect(impactShape(Number.NaN)).toEqual(impactShape(0));
  });
});

describe("RateGate", () => {
  it("fires at most once per interval", () => {
    const gate = new RateGate(0.08);
    expect(gate.tryFire(1)).toBe(true);
    expect(gate.tryFire(1.05)).toBe(false);
    expect(gate.tryFire(1.079)).toBe(false);
    expect(gate.tryFire(1.08)).toBe(true);
    expect(gate.tryFire(1.2)).toBe(true);
  });
});

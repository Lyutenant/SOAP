import { describe, expect, it } from "vitest";
import { midiToFreq, noteToMidi } from "./notes";
import { createRng } from "./prng";

describe("midiToFreq", () => {
  it("tunes A4 to 440 Hz and doubles per octave", () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(81)).toBeCloseTo(880, 9);
    expect(midiToFreq(57)).toBeCloseTo(220, 9);
  });

  it("puts middle C at ~261.63 Hz", () => {
    expect(midiToFreq(60)).toBeCloseTo(261.626, 3);
  });
});

describe("noteToMidi", () => {
  it("parses naturals, sharps and flats", () => {
    expect(noteToMidi("C4")).toBe(60);
    expect(noteToMidi("A4")).toBe(69);
    expect(noteToMidi("F#3")).toBe(54);
    expect(noteToMidi("Bb5")).toBe(82);
    expect(noteToMidi("C-1")).toBe(0);
  });

  it("rejects malformed names instead of guessing", () => {
    expect(() => noteToMidi("H4")).toThrow();
    expect(() => noteToMidi("C")).toThrow();
    expect(() => noteToMidi("c4")).toThrow();
  });
});

describe("createRng", () => {
  it("is deterministic per seed and stays in [0, 1)", () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);
    const seqA = Array.from({ length: 50 }, a);
    expect(Array.from({ length: 50 }, b)).toEqual(seqA);
    expect(Array.from({ length: 50 }, c)).not.toEqual(seqA);
    for (const x of seqA) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

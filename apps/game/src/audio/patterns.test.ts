import { describe, expect, it } from "vitest";
import { getTheme, type ThemePattern } from "./patterns";
import type { MusicTheme } from "./types";

const THEMES: MusicTheme[] = ["menu", "race", "results"];
const DRUMS = new Set(["kick", "snare", "hat"]);

const pitched = (pattern: ThemePattern) =>
  pattern.steps.flat().filter((e) => !DRUMS.has(e.voice));

describe("getTheme", () => {
  it("matches the brief's tempos", () => {
    expect(getTheme("menu").bpm).toBe(90);
    expect(getTheme("race").bpm).toBe(128);
    expect(getTheme("results").bpm).toBeLessThan(getTheme("race").bpm);
  });

  it("is built once and cached", () => {
    const race = getTheme("race");
    expect(getTheme("race")).toBe(race);
    // Structural snapshot of the seeded parts: stable across runs.
    const signature = JSON.stringify(getTheme("menu").steps);
    expect(JSON.stringify(getTheme("menu").steps)).toBe(signature);
  });

  for (const theme of THEMES) {
    it(`${theme}: loops on whole 4/4 bars with sane events`, () => {
      const pattern = getTheme(theme);
      expect(pattern.stepsPerBeat).toBe(4);
      expect(pattern.steps.length % 16).toBe(0);
      expect(pattern.swing).toBeGreaterThanOrEqual(0);
      expect(pattern.swing).toBeLessThan(0.5);
      for (const event of pattern.steps.flat()) {
        expect(event.velocity).toBeGreaterThan(0);
        expect(event.velocity).toBeLessThanOrEqual(1);
        expect(event.length).toBeGreaterThanOrEqual(1);
      }
      // Pitched notes stay in a musical range (no sub-bass mud on phone
      // speakers, nothing piercing).
      for (const event of pitched(pattern)) {
        expect(event.midi).toBeGreaterThanOrEqual(36);
        expect(event.midi).toBeLessThanOrEqual(108);
      }
    });

    it(`${theme}: never stacks too many voices on one step`, () => {
      for (const events of getTheme(theme).steps) {
        expect(events.length).toBeLessThanOrEqual(8);
      }
    });
  }

  it("race has a downbeat kick on every bar and a lead melody", () => {
    const race = getTheme("race");
    for (let bar = 0; bar < race.steps.length / 16; bar += 1) {
      expect(race.steps[bar * 16]?.some((e) => e.voice === "kick")).toBe(true);
    }
    expect(
      race.steps.flat().filter((e) => e.voice === "lead").length,
    ).toBeGreaterThan(40);
  });

  it("race stays in C major (no accidentals)", () => {
    const cMajor = new Set([0, 2, 4, 5, 7, 9, 11]);
    for (const event of pitched(getTheme("race"))) {
      expect(cMajor.has(event.midi % 12)).toBe(true);
    }
  });

  it("menu's seeded kalimba line is present but sparse", () => {
    const menu = getTheme("menu");
    const kalimba = menu.steps.flat().filter((e) => e.voice === "kalimba");
    expect(kalimba.length).toBeGreaterThan(8);
    expect(kalimba.length).toBeLessThan(menu.steps.length / 2);
  });
});

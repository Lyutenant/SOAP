import { noteToMidi } from "./notes";
import { createRng } from "./prng";
import type { MusicTheme } from "./types";

/** Synth voices the music sequencer can trigger (see voices.ts). */
export type Voice =
  | "kalimba"
  | "bell"
  | "pad"
  | "bass"
  | "lead"
  | "pluck"
  | "kick"
  | "snare"
  | "hat";

/** One note on one step. Drums ignore `midi`. */
export interface NoteEvent {
  readonly voice: Voice;
  readonly midi: number;
  /** 0..1 loudness. */
  readonly velocity: number;
  /** Length in steps (sustain for pads/bass, ring hint for plucks). */
  readonly length: number;
}

/** A fully expanded, looping theme: `steps[i]` fires on step i. */
export interface ThemePattern {
  readonly bpm: number;
  readonly stepsPerBeat: number;
  readonly swing: number;
  readonly steps: readonly (readonly NoteEvent[])[];
}

/** 16th-note grid, 16 steps per 4/4 bar. */
const STEPS_PER_BEAT = 4;
const BAR = 16;

class PatternBuilder {
  readonly steps: NoteEvent[][];

  constructor(bars: number) {
    this.steps = Array.from({ length: bars * BAR }, () => []);
  }

  add(
    step: number,
    voice: Voice,
    midi: number,
    velocity: number,
    length = 1,
  ): void {
    const slot = this.steps[step];
    if (slot === undefined) {
      throw new Error(`Step ${step} outside pattern`);
    }
    slot.push({ voice, midi, velocity, length });
  }

  /** Add a phrase of `[step, note, lengthSteps]` starting at `barIndex`. */
  phrase(
    barIndex: number,
    voice: Voice,
    velocity: number,
    notes: readonly (readonly [number, string, number])[],
  ): void {
    for (const [step, note, length] of notes) {
      this.add(
        barIndex * BAR + step,
        voice,
        noteToMidi(note),
        velocity,
        length,
      );
    }
  }
}

const chord = (...names: string[]): number[] => names.map(noteToMidi);

/**
 * Race: bright, bouncy ~128 BPM in C major. I–V–vi–IV with an
 * offbeat pluck skank, octave-hopping bass, light kit and a hooky
 * marimba-ish lead; the second half answers the first with glassy
 * bell sparkles and a turnaround back to C.
 */
function buildRace(): ThemePattern {
  const b = new PatternBuilder(8);
  const rng = createRng(0x5_0a9);
  const chords = [
    chord("C4", "E4", "G4"),
    chord("B3", "D4", "G4"),
    chord("C4", "E4", "A4"),
    chord("C4", "F4", "A4"),
  ];
  const roots = ["C3", "G2", "A2", "F2"].map(noteToMidi);

  for (let bar = 0; bar < 8; bar += 1) {
    const base = bar * BAR;
    const harmony = bar % 4;
    // Bar 8 turns around on G for the second half.
    const root = (step: number) =>
      bar === 7 && step >= 8 ? noteToMidi("G2") : (roots[harmony] ?? 48);
    const stab = (step: number) =>
      bar === 7 && step >= 8
        ? chord("B3", "D4", "G4")
        : (chords[harmony] ?? []);

    // Bouncy bass: root, pickup, octave hop, fifth-ish lift.
    for (const [step, octave, len, vel] of [
      [0, 0, 2, 0.9],
      [3, 0, 1, 0.55],
      [6, 12, 1, 0.6],
      [8, 0, 2, 0.85],
      [11, 0, 1, 0.5],
      [14, 12, 2, 0.6],
    ] as const) {
      b.add(base + step, "bass", root(step) + octave, vel, len);
    }

    // Kit: kick on 1 and 3 (+ a push into bar-halves), clap on 2 and 4,
    // accented offbeat hats with ghosted 16ths.
    b.add(base, "kick", 0, 0.95);
    b.add(base + 8, "kick", 0, 0.85);
    if (bar % 2 === 1) b.add(base + 10, "kick", 0, 0.5);
    b.add(base + 4, "snare", 0, 0.7);
    b.add(base + 12, "snare", 0, 0.7);
    for (let s = 0; s < BAR; s += 2) {
      b.add(base + s, "hat", 0, s % 4 === 2 ? 0.5 : 0.18);
    }

    // Offbeat chord skank (upper two chord tones keep it light).
    for (const s of [2, 6, 10, 14]) {
      for (const midi of stab(s).slice(1)) {
        b.add(base + s, "pluck", midi, 0.4);
      }
    }

    // Second half: glassy sparkles on chord tones, chosen by seed.
    if (bar >= 4) {
      for (const s of [6, 14]) {
        if (rng() < 0.6) {
          const tones = stab(s);
          const pick = tones[Math.floor(rng() * tones.length)] ?? 72;
          b.add(base + s, "bell", pick + 24, 0.3);
        }
      }
    }
  }

  const hookC: [number, string, number][] = [
    [0, "E5", 2],
    [2, "G5", 2],
    [4, "C6", 3],
    [8, "G5", 2],
    [10, "E5", 2],
    [12, "D5", 2],
    [14, "E5", 2],
  ];
  const hookG: [number, string, number][] = [
    [0, "D5", 2],
    [2, "G5", 2],
    [4, "B5", 3],
    [8, "A5", 2],
    [10, "G5", 2],
    [12, "D5", 4],
  ];
  const hookAm: [number, string, number][] = [
    [0, "C5", 2],
    [2, "E5", 2],
    [4, "A5", 3],
    [8, "G5", 2],
    [10, "E5", 2],
    [12, "C5", 2],
    [14, "D5", 2],
  ];
  b.phrase(0, "lead", 0.8, hookC);
  b.phrase(1, "lead", 0.8, hookG);
  b.phrase(2, "lead", 0.8, hookAm);
  b.phrase(3, "lead", 0.8, [
    [0, "C5", 2],
    [2, "F5", 2],
    [4, "A5", 4],
    [10, "G5", 2],
    [12, "F5", 2],
    [14, "E5", 2],
  ]);
  b.phrase(4, "lead", 0.8, hookC);
  b.phrase(5, "lead", 0.8, hookG);
  b.phrase(6, "lead", 0.8, hookAm);
  b.phrase(7, "lead", 0.8, [
    [0, "A5", 2],
    [2, "G5", 2],
    [4, "F5", 2],
    [6, "E5", 2],
    [8, "D5", 4],
    [12, "G4", 2],
    [14, "B4", 2],
  ]);

  return { bpm: 128, stepsPerBeat: STEPS_PER_BEAT, swing: 0, steps: b.steps };
}

/**
 * Menu: relaxed ~90 BPM lo-fi. Descending maj7/m7 pads, swung soft
 * kit, and a wandering kalimba line generated from a fixed seed so it
 * sounds improvised but is identical every time.
 */
function buildMenu(): ThemePattern {
  const b = new PatternBuilder(8);
  const rng = createRng(0xb0bb1e);
  const pads = [
    chord("F3", "A3", "C4", "E4"),
    chord("E3", "G3", "B3", "D4"),
    chord("D3", "F3", "A3", "C4"),
    chord("C3", "E3", "G3", "B3"),
  ];
  const roots = ["F2", "E2", "D2", "C2"].map(noteToMidi);
  // C-major pentatonic-ish tines, kalimba register.
  const scale = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6"].map(
    noteToMidi,
  );
  let degree = 2;

  for (let bar = 0; bar < 8; bar += 1) {
    const base = bar * BAR;
    const harmony = bar % 4;
    for (const midi of pads[harmony] ?? []) {
      b.add(base, "pad", midi, 0.55, BAR);
    }
    const root = roots[harmony] ?? 38;
    b.add(base, "bass", root + 12, 0.7, 6);
    b.add(base + 10, "bass", root + 12, 0.5, 4);

    b.add(base, "kick", 0, 0.55);
    b.add(base + 7, "kick", 0, 0.3);
    b.add(base + 10, "kick", 0, 0.4);
    b.add(base + 4, "snare", 0, 0.28);
    b.add(base + 12, "snare", 0, 0.28);
    for (const s of [2, 6, 10, 14]) b.add(base + s, "hat", 0, 0.14);

    // Kalimba: a gentle random walk over the scale, mostly stepwise.
    for (const s of [0, 3, 6, 8, 10, 13]) {
      if (rng() < 0.55) {
        degree += Math.floor(rng() * 5) - 2;
        degree = Math.max(0, Math.min(scale.length - 1, degree));
        b.add(base + s, "kalimba", scale[degree] ?? 72, 0.5 + rng() * 0.3, 3);
      }
    }
    // Occasional high "bubble" plink at the end of a bar.
    if (rng() < 0.35) b.add(base + 15, "bell", noteToMidi("G6"), 0.2);
  }

  return {
    bpm: 90,
    stepsPerBeat: STEPS_PER_BEAT,
    swing: 0.2,
    steps: b.steps,
  };
}

/**
 * Results: a short warm 4-bar loop, ~100 BPM — soft pads under a
 * rising kalimba arpeggio with a bell on each downbeat.
 */
function buildResults(): ThemePattern {
  const b = new PatternBuilder(4);
  const harmonies = [
    chord("C4", "E4", "G4", "B4"),
    chord("A3", "C4", "E4", "G4"),
    chord("F3", "A3", "C4", "E4"),
    chord("G3", "B3", "D4", "F4"),
  ];
  const roots = ["C3", "A2", "F2", "G2"].map(noteToMidi);
  const arp = [0, 1, 2, 3, 2, 1, 2, 3];

  for (let bar = 0; bar < 4; bar += 1) {
    const base = bar * BAR;
    const tones = harmonies[bar] ?? [];
    for (const midi of tones) b.add(base, "pad", midi, 0.5, BAR);
    b.add(base, "bass", roots[bar] ?? 48, 0.65, 8);
    b.add(base + 8, "bass", roots[bar] ?? 48, 0.45, 6);
    b.add(base, "kick", 0, 0.4);
    b.add(base + 8, "snare", 0, 0.2);
    b.add(base, "bell", (tones[3] ?? 71) + 12, 0.3);
    arp.forEach((index, i) => {
      b.add(base + i * 2, "kalimba", (tones[index] ?? 60) + 12, 0.45, 2);
    });
  }

  return { bpm: 100, stepsPerBeat: STEPS_PER_BEAT, swing: 0.1, steps: b.steps };
}

const cache = new Map<MusicTheme, ThemePattern>();

/** The expanded pattern for a theme (built once, then cached). */
export function getTheme(theme: MusicTheme): ThemePattern {
  let pattern = cache.get(theme);
  if (pattern === undefined) {
    pattern =
      theme === "race"
        ? buildRace()
        : theme === "menu"
          ? buildMenu()
          : buildResults();
    cache.set(theme, pattern);
  }
  return pattern;
}

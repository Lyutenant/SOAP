import type { Room } from "@soap/track-schema";

// Pitches are semitones above the tonic. A motif is a list of sixteenth
// notes within a bar. Each scene supplies its own response and rhythm.
export type Part = Room | "menu" | "results";
const chordBook = {
  I: [0, 4, 7, 11],
  ii: [2, 5, 9, 12],
  iii: [4, 7, 11, 14],
  IV: [-7, -3, 0, 4],
  V: [-5, -1, 2, 5],
  vi: [-3, 0, 4, 7],
  sus: [-5, 0, 2, 5],
  six: [0, 4, 7, 9],
};
export interface Score {
  bpm: number;
  tonic: number;
  swing: number;
  chords: (keyof typeof chordBook)[];
  bass: number[];
  kick: number[];
  hits: number[];
  tune: number[];
  voice: "bell" | "keys";
}

export const score: Record<Part, Score> = {
  menu: {
    bpm: 104,
    tonic: 53,
    swing: 0.172,
    voice: "keys",
    chords: ["I", "vi", "IV", "V", "I", "vi", "ii", "sus"],
    kick: [0, 8],
    bass: [0, 3, 7, 10, 14],
    hits: [0, 6, 9, 12],
    tune: [12, 16, 19, 21, 19, 14, 16, 12, 9, 12, 16, 19, 14, 9, 7, 9],
  },
  bathroom: {
    bpm: 128,
    tonic: 48,
    swing: 0.097,
    voice: "bell",
    chords: ["I", "vi", "IV", "V", "six", "iii", "ii", "V"],
    kick: [0, 6, 8, 14],
    bass: [0, 3, 7, 10, 14],
    hits: [0, 6, 9, 12],
    tune: [
      16, 19, 21, 19, 16, 12, 9, 12, 17, 16, 12, 9, 11, 14, 19, 14, 12, 12, 16,
      21, 19, 16, 14, 11, 9, 14, 17, 21, 19, 14, 12, 11,
    ],
  },
  kitchen: {
    bpm: 124,
    tonic: 53,
    swing: 0.042,
    voice: "keys",
    chords: ["six", "ii", "V", "I", "IV", "iii", "ii", "V"],
    kick: [0, 7, 8, 14],
    bass: [0, 6, 8, 11, 15],
    hits: [0, 3, 6, 10, 12],
    tune: [
      19, 16, 12, 9, 12, 14, 17, 21, 17, 14, 11, 14, 19, 14, 11, 12, 16, 19, 21,
      19,
    ],
  },
  office: {
    bpm: 132,
    tonic: 50,
    swing: 0.128,
    voice: "keys",
    chords: ["vi", "IV", "I", "V", "ii", "vi", "sus", "V"],
    kick: [0, 5, 8, 13],
    bass: [0, 3, 6, 8, 11, 14],
    hits: [0, 2, 5, 8, 11, 14],
    tune: [
      12, 9, 12, 16, 14, 12, 12, 17, 16, 12, 9, 7, 16, 19, 16, 12, 14, 16, 14,
      11, 14, 19, 17, 14,
    ],
  },
  results: {
    bpm: 117,
    tonic: 53,
    swing: 0.134,
    voice: "bell",
    chords: ["IV", "V", "I", "six"],
    kick: [0, 6, 8],
    bass: [0, 4, 8, 11, 14],
    hits: [0, 4, 7, 10],
    tune: [12, 17, 21, 24, 14, 19, 23, 26, 24, 19, 16, 12, 16, 19, 21, 19],
  },
};
export function harmony(part: Score, bar: number) {
  return chordBook[part.chords[bar % part.chords.length]!];
}

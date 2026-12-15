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
  minor: [0, 3, 7, 10],
  flatVI: [-4, 0, 3, 7],
  flatVII: [-2, 2, 5, 8],
  iv: [-7, -4, 0, 3],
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
  voice: "bell" | "marimba" | "keys" | "pulse" | "pluck";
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
  bath: {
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
    voice: "marimba",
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
    bpm: 131,
    tonic: 50,
    swing: 0.26,
    voice: "keys",
    chords: ["ii", "V", "I", "vi", "ii", "V", "six", "six"],
    kick: [0, 7, 10],
    bass: [0, 4, 8, 12],
    hits: [2, 6, 8, 14],
    tune: [
      14, 17, 21, 24, 23, 19, 17, 14, 16, 19, 16, 12, 9, 16, 12, 9, 14, 17, 16,
      14, 11, 14, 17, 19, 16, 14, 12, 7, 9, 12, 16, 19,
    ],
  },
  laundry: {
    bpm: 126,
    tonic: 55,
    swing: 0.036,
    voice: "pluck",
    chords: ["vi", "IV", "I", "V", "vi", "IV", "ii", "sus"],
    kick: [0, 4, 8, 12],
    bass: [2, 6, 10, 14],
    hits: [0, 4, 7, 12, 15],
    tune: [
      16, 12, 19, 16, 12, 17, 12, 21, 17, 12, 16, 12, 19, 21, 19, 14, 11, 19,
      14, 11,
    ],
  },
  toys: {
    bpm: 136,
    tonic: 51,
    swing: 0.19,
    voice: "marimba",
    chords: ["six", "six", "IV", "V", "vi", "iii", "IV", "V"],
    kick: [0, 6, 8],
    bass: [0, 3, 6, 8, 12, 14],
    hits: [0, 3, 5, 8, 10, 14],
    tune: [
      12, 19, 16, 21, 19, 16, 12, 19, 16, 9, 12, 16, 17, 21, 24, 21, 17, 12, 14,
      19, 23, 19, 17, 14,
    ],
  },
  arcade: {
    bpm: 141,
    tonic: 48,
    swing: 0,
    voice: "pulse",
    chords: [
      "minor",
      "flatVI",
      "flatVII",
      "minor",
      "iv",
      "flatVI",
      "minor",
      "flatVII",
    ],
    kick: [0, 4, 8, 12, 15],
    bass: [0, 2, 4, 6, 8, 10, 12, 14],
    hits: [0, 3, 6, 8, 12, 14],
    tune: [
      12, 19, 15, 24, 22, 19, 20, 15, 12, 15, 19, 20, 22, 17, 14, 22, 17, 14,
      12, 15, 19, 24, 19, 15,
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

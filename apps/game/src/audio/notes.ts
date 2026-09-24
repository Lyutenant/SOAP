/** Equal-tempered frequency of a MIDI note number (A4 = 69 = 440 Hz). */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PITCH_CLASS: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/**
 * Parse scientific pitch notation ("C4" = 60, "F#3", "Bb5") to a MIDI
 * number. Used only while building music patterns, so malformed names
 * throw instead of silently producing a wrong note.
 */
export function noteToMidi(name: string): number {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  const letter = match?.[1];
  const octave = match?.[3];
  if (letter === undefined || octave === undefined) {
    throw new Error(`Invalid note name: ${name}`);
  }
  const accidental = match?.[2] === "#" ? 1 : match?.[2] === "b" ? -1 : 0;
  return (Number(octave) + 1) * 12 + (PITCH_CLASS[letter] ?? 0) + accidental;
}

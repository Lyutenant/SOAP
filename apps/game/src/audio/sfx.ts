import { impactShape } from "./mapping";
import { midiToFreq } from "./notes";
import { bubble, noiseBurst, tone, type SynthKit } from "./synth";
import type { SfxEvent } from "./types";

/** Glassy bell ping used by most positive cues. */
function glass(
  kit: SynthKit,
  time: number,
  midi: number,
  gain: number,
  decay = 0.9,
): void {
  const f = midiToFreq(midi);
  tone(kit, time, { freq: f, attack: 0.002, decay, gain, echo: true });
  tone(kit, time, {
    freq: f * 2.76,
    attack: 0.001,
    decay: decay * 0.3,
    gain: gain * 0.35,
  });
}

/** Airy band-passed noise sweep. */
function whoosh(
  kit: SynthKit,
  time: number,
  from: number,
  to: number,
  length: number,
  gain: number,
): void {
  noiseBurst(kit, time, {
    attack: length * 0.35,
    decay: length * 0.65,
    gain,
    filter: { type: "bandpass", freq: from, freqEnd: to, q: 1.2 },
  });
}

/** Tiny ±2% pitch variation so repeats feel alive. */
const wobble = (kit: SynthKit) => 1 + (kit.rand() - 0.5) * 0.04;

/** Synthesize one named sound effect starting at `time`. */
export function playSfx(kit: SynthKit, event: SfxEvent, time: number): void {
  switch (event) {
    case "boost": {
      whoosh(kit, time, 500, 4200, 0.45, 0.3);
      // Rising pentatonic sparkle.
      [84, 88, 91, 96].forEach((midi, i) => {
        glass(kit, time + 0.05 + i * 0.045, midi, 0.08, 0.5);
      });
      break;
    }
    case "pickup": {
      const w = wobble(kit);
      bubble(kit, time, 420 * w, 0.18);
      [79, 84, 88, 91].forEach((midi, i) => {
        glass(kit, time + 0.03 + i * 0.05, midi, 0.1, 0.55);
      });
      break;
    }
    case "checkpoint":
      glass(kit, time, 84, 0.2, 1.0);
      glass(kit, time + 0.09, 91, 0.2, 1.3);
      tone(kit, time, {
        freq: midiToFreq(72),
        attack: 0.005,
        decay: 0.6,
        gain: 0.08,
      });
      break;
    case "respawn":
      bubble(kit, time, 300, 0.25);
      tone(kit, time + 0.08, {
        type: "triangle",
        freq: 900,
        freqEnd: 280,
        attack: 0.005,
        decay: 0.26,
        gain: 0.16,
        echo: true,
      });
      bubble(kit, time + 0.2, 520, 0.08);
      break;
    case "wear-out":
      // A pop, then a sad deflating "pfwoo" sliding down, then a last tiny pop.
      bubble(kit, time, 260, 0.22);
      tone(kit, time + 0.05, {
        type: "triangle",
        freq: 520,
        freqEnd: 120,
        glide: 0.8,
        attack: 0.03,
        hold: 0.3,
        decay: 0.5,
        gain: 0.2,
        filter: { type: "lowpass", freq: 2200, freqEnd: 300, q: 2 },
      });
      noiseBurst(kit, time + 0.05, {
        attack: 0.05,
        decay: 0.6,
        gain: 0.06,
        filter: { type: "lowpass", freq: 1200, freqEnd: 200 },
      });
      bubble(kit, time + 0.95, 180, 0.1);
      break;
    case "countdown-tick":
      glass(kit, time, 81, 0.16, 0.3);
      break;
    case "countdown-go":
      [84, 88, 91].forEach((midi) => glass(kit, time, midi, 0.13, 0.9));
      tone(kit, time, {
        freq: midiToFreq(72),
        attack: 0.004,
        decay: 0.7,
        gain: 0.1,
      });
      whoosh(kit, time, 800, 3500, 0.35, 0.12);
      break;
    case "finish": {
      // Ta-da-da-DAAA: marimba triplet up to a ringing octave over a warm swell.
      [72, 76, 79].forEach((midi, i) => {
        glass(kit, time + i * 0.1, midi, 0.16, 0.4);
      });
      glass(kit, time + 0.32, 84, 0.22, 1.2);
      for (const midi of [60, 64, 67, 72]) {
        tone(kit, time + 0.3, {
          type: "triangle",
          freq: midiToFreq(midi),
          attack: 0.15,
          hold: 0.5,
          decay: 0.6,
          gain: 0.05,
          filter: { type: "lowpass", freq: 1800 },
        });
      }
      [91, 96].forEach((midi, i) => {
        glass(kit, time + 0.6 + i * 0.08, midi, 0.07, 0.6);
      });
      break;
    }
    case "new-best": {
      // Quick sparkly pentatonic run, a bubble fizz, then a shimmer chord.
      const run = [84, 86, 88, 91, 93, 96, 98, 100, 103];
      run.forEach((midi, i) => glass(kit, time + i * 0.035, midi, 0.07, 0.45));
      for (let i = 0; i < 4; i += 1) {
        bubble(kit, time + 0.05 + i * 0.07, 500 + kit.rand() * 500, 0.05);
      }
      [88, 91, 96].forEach((midi) => glass(kit, time + 0.36, midi, 0.09, 1.3));
      break;
    }
    case "ui-tap":
      bubble(kit, time, 600 * wobble(kit), 0.14);
      break;
    case "ui-back":
      tone(kit, time, {
        freq: 900,
        freqEnd: 480,
        glide: 0.05,
        attack: 0.002,
        decay: 0.07,
        gain: 0.13,
      });
      break;
  }
}

/** Soft low thump plus a tiny bubble, scaled by hit strength. */
export function playImpact(
  kit: SynthKit,
  strength: number,
  time: number,
): void {
  const shape = impactShape(strength);
  const w = wobble(kit);
  tone(kit, time, {
    freq: shape.pitch * w,
    freqEnd: 45,
    glide: shape.decay * 0.8,
    attack: 0.003,
    decay: shape.decay,
    gain: shape.gain,
  });
  // Upper "tock" so the hit reads on phone speakers.
  tone(kit, time, {
    type: "triangle",
    freq: shape.pitch * 2.2 * w,
    freqEnd: shape.pitch * 1.4,
    attack: 0.002,
    decay: 0.05,
    gain: shape.gain * 0.35,
  });
  noiseBurst(kit, time, {
    attack: 0.002,
    decay: 0.05,
    gain: shape.gain * 0.25,
    filter: { type: "lowpass", freq: 900 },
  });
  bubble(kit, time + 0.03, 380 * w, shape.bubbleGain);
}

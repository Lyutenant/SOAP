import { midiToFreq } from "./notes";
import type { Voice } from "./patterns";
import { noiseBurst, tone, type SynthKit } from "./synth";

/**
 * Play one sequencer note. Every voice is a couple of oscillators or a
 * noise burst — cheap enough for phones — voiced soft and round: sines
 * and triangles, low-passed, no raw saws or squares. Bass and kick
 * carry upper harmonics because phone speakers can't reproduce their
 * fundamentals.
 */
export function playVoice(
  kit: SynthKit,
  voice: Voice,
  midi: number,
  time: number,
  duration: number,
  velocity: number,
): void {
  const f = midiToFreq(midi);
  const v = velocity;
  switch (voice) {
    case "kalimba":
      // Tine: fundamental plus a short inharmonic "tink" overtone.
      tone(kit, time, {
        freq: f,
        attack: 0.003,
        decay: 0.9,
        gain: 0.2 * v,
        echo: true,
      });
      tone(kit, time, {
        freq: f * 5.4,
        attack: 0.001,
        decay: 0.07,
        gain: 0.05 * v,
      });
      break;
    case "bell":
      // Glassy: bell-like partial ratios, fast-fading upper ones.
      tone(kit, time, {
        freq: f,
        attack: 0.002,
        decay: 1.2,
        gain: 0.13 * v,
        echo: true,
      });
      tone(kit, time, {
        freq: f * 2.76,
        attack: 0.001,
        decay: 0.35,
        gain: 0.05 * v,
      });
      break;
    case "pad": {
      // Two detuned triangles, dark and slow — the lo-fi bed.
      const spec = {
        type: "triangle" as const,
        freq: f,
        attack: 0.4,
        hold: Math.max(0, duration - 0.4),
        decay: 0.9,
        gain: 0.045 * v,
        filter: { type: "lowpass" as const, freq: 1100 },
      };
      tone(kit, time, { ...spec, detune: -7 });
      tone(kit, time, { ...spec, detune: 7 });
      break;
    }
    case "bass":
      tone(kit, time, {
        type: "triangle",
        freq: f,
        attack: 0.005,
        hold: duration * 0.55,
        decay: 0.18,
        gain: 0.3 * v,
        filter: { type: "lowpass", freq: 900, freqEnd: 350 },
      });
      tone(kit, time, {
        freq: f * 2,
        attack: 0.005,
        decay: 0.12,
        gain: 0.08 * v,
      });
      break;
    case "lead":
      // Marimba-ish bloop: slight upward scoop into pitch, woody 4th partial.
      tone(kit, time, {
        freq: f * 0.97,
        freqEnd: f,
        glide: 0.025,
        attack: 0.004,
        decay: 0.22 + duration * 0.6,
        gain: 0.17 * v,
        echo: true,
      });
      tone(kit, time, {
        freq: f * 4,
        attack: 0.002,
        decay: 0.05,
        gain: 0.035 * v,
      });
      break;
    case "pluck":
      tone(kit, time, {
        type: "triangle",
        freq: f,
        attack: 0.003,
        decay: 0.16,
        gain: 0.09 * v,
        filter: { type: "lowpass", freq: 2400, freqEnd: 500 },
      });
      break;
    case "kick":
      tone(kit, time, {
        freq: 165,
        freqEnd: 48,
        glide: 0.09,
        attack: 0.002,
        decay: 0.22,
        gain: 0.5 * v,
      });
      noiseBurst(kit, time, {
        attack: 0.001,
        decay: 0.012,
        gain: 0.05 * v,
        filter: { type: "highpass", freq: 2500 },
      });
      break;
    case "snare":
      // Soft clap: band-limited noise with a small tonal body.
      noiseBurst(kit, time, {
        attack: 0.002,
        decay: 0.12,
        gain: 0.2 * v,
        filter: { type: "bandpass", freq: 1800, q: 0.8 },
      });
      tone(kit, time, {
        freq: 220,
        freqEnd: 170,
        attack: 0.002,
        decay: 0.06,
        gain: 0.08 * v,
      });
      break;
    case "hat":
      noiseBurst(kit, time, {
        attack: 0.001,
        decay: 0.035,
        gain: 0.1 * v,
        filter: { type: "highpass", freq: 7500 },
      });
      break;
  }
}

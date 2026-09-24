import { createRng } from "./prng";

/**
 * Everything a one-shot voice needs: where to play (`out`), the shared
 * tile-echo send, a looping white-noise buffer and a seeded random
 * source for small humanizing variations.
 */
export interface SynthKit {
  readonly ctx: BaseAudioContext;
  readonly out: AudioNode;
  readonly echo: AudioNode;
  readonly noise: AudioBuffer;
  readonly rand: () => number;
}

/** Envelope floor for exponential ramps (they cannot reach zero). */
const SILENT = 0.0001;

export interface FilterSpec {
  type: BiquadFilterType;
  freq: number;
  /** Optional sweep target reached at the end of the envelope. */
  freqEnd?: number;
  q?: number;
}

export interface EnvelopeSpec {
  attack: number;
  /** Seconds held at peak before the decay starts. */
  hold?: number;
  decay: number;
  /** Peak gain. */
  gain: number;
  /** Also feed the tile-echo send. */
  echo?: boolean;
  filter?: FilterSpec;
}

export interface ToneSpec extends EnvelopeSpec {
  type?: OscillatorType;
  freq: number;
  /** Pitch sweep target, reached after `glide` seconds. */
  freqEnd?: number;
  glide?: number;
  detune?: number;
}

export interface NoiseSpec extends EnvelopeSpec {
  filter: FilterSpec;
}

/** Build the gain envelope (and optional filter) and return its input. */
function envelope(kit: SynthKit, start: number, spec: EnvelopeSpec) {
  const { ctx } = kit;
  const hold = spec.hold ?? 0;
  const peakAt = start + spec.attack;
  const end = peakAt + hold + spec.decay;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(spec.gain, peakAt);
  if (hold > 0) {
    env.gain.setValueAtTime(spec.gain, peakAt + hold);
  }
  env.gain.exponentialRampToValueAtTime(SILENT, end);
  env.connect(kit.out);
  if (spec.echo === true) {
    env.connect(kit.echo);
  }
  let input: AudioNode = env;
  if (spec.filter !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = spec.filter.type;
    filter.Q.value = spec.filter.q ?? 0.7;
    filter.frequency.setValueAtTime(spec.filter.freq, start);
    if (spec.filter.freqEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(spec.filter.freqEnd, end);
    }
    filter.connect(env);
    input = filter;
  }
  return { input, env, end };
}

/** Schedule one enveloped oscillator note. Nodes self-disconnect. */
export function tone(kit: SynthKit, start: number, spec: ToneSpec): void {
  const { input, env, end } = envelope(kit, start, spec);
  const osc = kit.ctx.createOscillator();
  osc.type = spec.type ?? "sine";
  osc.frequency.setValueAtTime(spec.freq, start);
  if (spec.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      spec.freqEnd,
      start + (spec.glide ?? end - start),
    );
  }
  if (spec.detune !== undefined) {
    osc.detune.value = spec.detune;
  }
  osc.connect(input);
  osc.onended = () => env.disconnect();
  osc.start(start);
  osc.stop(end + 0.02);
}

/** Schedule one enveloped, filtered burst of the shared noise buffer. */
export function noiseBurst(
  kit: SynthKit,
  start: number,
  spec: NoiseSpec,
): void {
  const { input, env, end } = envelope(kit, start, spec);
  const src = kit.ctx.createBufferSource();
  src.buffer = kit.noise;
  src.loop = true;
  src.connect(input);
  src.onended = () => env.disconnect();
  // Random read offset so repeated bursts don't sound identical.
  src.start(start, kit.rand() * kit.noise.duration);
  src.stop(end + 0.02);
}

/**
 * Classic bubble "blip": a sine whose pitch shoots upward as it
 * decays — the signature sound of this game's palette.
 */
export function bubble(
  kit: SynthKit,
  start: number,
  freq: number,
  gain: number,
  echo = false,
): void {
  tone(kit, start, {
    freq,
    freqEnd: freq * 2.6,
    glide: 0.06,
    attack: 0.002,
    decay: 0.07,
    gain,
    echo,
  });
}

/** Two seconds of mono white noise from a fixed seed. */
export function createNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rng = createRng(0x50a9);
  for (let i = 0; i < data.length; i += 1) {
    data[i] = rng() * 2 - 1;
  }
  return buffer;
}

import type { DriveTargets } from "./mapping";

/** Smoothing time constants (s) for setTargetAtTime. */
const GAIN_TC = 0.06;
const FREQ_TC = 0.08;
/** Changes smaller than this (relative) skip the AudioParam update. */
const EPSILON = 0.002;

/**
 * The continuous soap-contact sound: a fixed graph built once at
 * unlock, driven afterwards only by AudioParam ramps.
 *
 *   noiseA ─ bandpass ─ hissGain ────────────────────────┐
 *   noiseB ┬ bandpass ─ grain(AM by LFO) ─ grindGain ─ pan ┤
 *          ├ bandpass(freq wobbled by LFO) ─ wetGain ────────┤─ bus
 *          └ lowpass(resonant) ─ stickyGain ────────────────┤
 *   sine×2 ─ tremolo ─ shimmerGain ─────────────────────────┘
 *
 * ~20 nodes total; the looping sources run for the context's life, so
 * `apply` does no allocation — it only compares numbers and ramps.
 */
export class DriveLayer {
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly params: AudioParam[];
  private readonly last: Float64Array;

  private readonly hissGain: GainNode;
  private readonly hissFilter: BiquadFilterNode;
  private readonly grindGain: GainNode;
  private readonly grindFilter: BiquadFilterNode;
  private readonly grindLfo: OscillatorNode;
  private readonly pan: StereoPannerNode | null;
  private readonly wetGain: GainNode;
  private readonly wetFilter: BiquadFilterNode;
  private readonly stickyGain: GainNode;
  private readonly shimmerGain: GainNode;
  private readonly shimmerA: OscillatorNode;
  private readonly shimmerB: OscillatorNode;

  constructor(
    private readonly ctx: BaseAudioContext,
    noise: AudioBuffer,
    out: AudioNode,
  ) {
    const noiseA = this.loop(noise, 0);
    const noiseB = this.loop(noise, noise.duration / 2);

    this.hissFilter = this.filter("bandpass", 800, 0.7);
    this.hissGain = this.gain(0);
    noiseA.connect(this.hissFilter).connect(this.hissGain).connect(out);

    // Grind: band noise chopped by a fast LFO → gritty, grainy scrape.
    this.grindFilter = this.filter("bandpass", 400, 1.4);
    const grain = this.gain(0.6);
    this.grindLfo = this.osc("triangle", 14);
    this.grindLfo.connect(this.gain(0.4)).connect(grain.gain);
    this.grindGain = this.gain(0);
    this.pan =
      typeof ctx.createStereoPanner === "function"
        ? ctx.createStereoPanner()
        : null;
    noiseB.connect(this.grindFilter).connect(grain).connect(this.grindGain);
    if (this.pan !== null) {
      this.grindGain.connect(this.pan).connect(out);
    } else {
      this.grindGain.connect(out);
    }

    // Wet: a band whose center wobbles at an uneven rate → slosh/gurgle.
    this.wetFilter = this.filter("bandpass", 700, 2.5);
    const slosh = this.osc("sine", 5.3);
    slosh.connect(this.gain(380)).connect(this.wetFilter.frequency);
    const slosh2 = this.osc("sine", 8.9);
    slosh2.connect(this.gain(160)).connect(this.wetFilter.frequency);
    this.wetGain = this.gain(0);
    noiseB.connect(this.wetFilter).connect(this.wetGain).connect(out);

    // Sticky: low resonant, muffled scrape.
    const stickyFilter = this.filter("lowpass", 320, 4);
    this.stickyGain = this.gain(0);
    noiseB.connect(stickyFilter).connect(this.stickyGain).connect(out);

    // Boost: two detuned glassy sines with a fast tremolo shimmer.
    this.shimmerA = this.osc("sine", 900);
    this.shimmerB = this.osc("sine", 1350);
    const tremolo = this.gain(0.5);
    this.osc("sine", 13).connect(this.gain(0.5)).connect(tremolo.gain);
    this.shimmerGain = this.gain(0);
    this.shimmerA.connect(tremolo);
    this.shimmerB.connect(tremolo);
    tremolo.connect(this.shimmerGain).connect(out);

    this.params = [
      this.hissGain.gain,
      this.hissFilter.frequency,
      this.grindGain.gain,
      this.grindFilter.frequency,
      this.grindLfo.frequency,
      this.pan?.pan ?? this.gain(0).gain,
      this.wetGain.gain,
      this.wetFilter.frequency,
      this.stickyGain.gain,
      this.shimmerGain.gain,
      this.shimmerA.frequency,
      this.shimmerB.frequency,
    ];
    this.last = new Float64Array(this.params.length).fill(Number.NaN);
  }

  /** Ramp every param toward `t`. Allocation-free. */
  apply(t: DriveTargets, now: number): void {
    this.ramp(0, t.hissGain, now, GAIN_TC);
    this.ramp(1, t.hissFreq, now, FREQ_TC);
    this.ramp(2, t.grindGain, now, GAIN_TC);
    this.ramp(3, t.grindFreq, now, FREQ_TC);
    this.ramp(4, t.grindRate, now, FREQ_TC);
    this.ramp(5, t.pan, now, FREQ_TC);
    this.ramp(6, t.wetGain, now, GAIN_TC);
    this.ramp(7, t.wetFreq, now, FREQ_TC);
    this.ramp(8, t.stickyGain, now, GAIN_TC);
    this.ramp(9, t.shimmerGain, now, GAIN_TC);
    // Shimmer rises a fifth-ish above its partner for a glassy interval.
    this.ramp(10, t.shimmerFreq, now, 0.25);
    this.ramp(11, t.shimmerFreq * 1.498, now, 0.25);
  }

  /** Stop all sources and detach; the layer is unusable afterwards. */
  dispose(): void {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
      source.disconnect();
    }
  }

  private ramp(index: number, value: number, now: number, tc: number): void {
    const previous = this.last[index] ?? Number.NaN;
    const settled =
      Math.abs(value - previous) <= EPSILON * Math.max(1, Math.abs(value));
    // Always land exactly on silence so no faint residue hisses in menus.
    if (settled && !(value === 0 && previous !== 0)) {
      return;
    }
    this.last[index] = value;
    this.params[index]?.setTargetAtTime(value, now, tc);
  }

  private loop(buffer: AudioBuffer, offset: number): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start(0, offset);
    this.sources.push(src);
    return src;
  }

  private osc(type: OscillatorType, freq: number): OscillatorNode {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.start();
    this.sources.push(osc);
    return osc;
  }

  private gain(value: number): GainNode {
    const gain = this.ctx.createGain();
    gain.gain.value = value;
    return gain;
  }

  private filter(
    type: BiquadFilterType,
    freq: number,
    q: number,
  ): BiquadFilterNode {
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    return filter;
  }
}

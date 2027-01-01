import { score, harmony, type Part, type Score } from "./score";
import type { Soap } from "@soap/physics";
import type { Moment } from "./race";
import type { Options } from "./profile";

/** What the things in a room sound like. */
export type Sound =
  | "splash"
  | "squelch"
  | "thud"
  | "squeak"
  | "clang"
  | "clack"
  | "whirr"
  | "rip";
/** What rushes round a bar on its way up, and what carries it on. */
export type Flow = "water" | "steam" | "rollers" | "wind";
/** How high each one hisses. */
const HISS: Record<Flow, number> = {
  water: 1500,
  steam: 5200,
  rollers: 3100,
  wind: 820,
};
type Cue =
  | Exclude<Moment, "pad" | "sticky" | "hit">
  | Sound
  | "select"
  | "move"
  | "back"
  | "count"
  | "go"
  | "win"
  | "pause"
  | "unlock";
/** Where the hum of a mark starts and where it ends up. */
const HUM_LOW = 98;
const HUM_HIGH = 262;
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Buses {
  fx: GainNode;
  music: GainNode;
  noise: AudioBuffer;
  wind: GainNode;
  windFilter: BiquadFilterNode;
  water: GainNode;
  waterFilter: BiquadFilterNode;
  hum: GainNode;
  humTone: OscillatorNode;
  pan: StereoPannerNode;
}

// Everything is generated locally. Short notes are scheduled against the
// audio clock so a slow render doesn't shift the groove or the countdown.
export class AudioDirector {
  private context?: AudioContext;
  private buses?: Buses;
  private song: Part = "menu";
  private finalLap = false;
  private next = 0;
  private beat = 0;
  private paused = false;
  private timer?: number;
  constructor(private options: Options) {}

  unlock() {
    if (this.context) {
      // Safari also interrupts the sound, when the player switches apps.
      if (this.context.state !== "running")
        void this.context.resume().catch(() => {});
      return;
    }
    if (!window.AudioContext) return;
    try {
      const ctx = (this.context = new AudioContext());
      const output = ctx.createDynamicsCompressor();
      output.threshold.value = -14;
      output.ratio.value = 5;
      output.connect(ctx.destination);
      const music = ctx.createGain(),
        fx = ctx.createGain();
      music.gain.value = fx.gain.value = 0;
      music.connect(output);
      fx.connect(output);
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const channel = noise.getChannelData(0);
      for (let i = 0; i < channel.length; i++)
        channel[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.Q.value = 0.63;
      const wind = ctx.createGain();
      wind.gain.value = 0;
      const pan = ctx.createStereoPanner();
      src.connect(windFilter).connect(wind).connect(pan).connect(fx);
      const waterFilter = ctx.createBiquadFilter();
      const water = ctx.createGain();
      water.gain.value = 0;
      src.connect(waterFilter).connect(water).connect(fx);
      src.start();
      const humTone = ctx.createOscillator();
      humTone.type = "triangle";
      humTone.frequency.value = HUM_LOW;
      const hum = ctx.createGain();
      hum.gain.value = 0;
      humTone.connect(hum).connect(fx);
      humTone.start();
      this.buses = {
        fx,
        music,
        noise,
        wind,
        windFilter,
        water,
        waterFilter,
        hum,
        humTone,
        pan,
      };
      this.volume();
      this.timer = window.setInterval(() => this.schedule(), 76);
      this.schedule();
    } catch {
      this.context = undefined;
    }
  }

  volume() {
    if (!this.context || !this.buses) return;
    const now = this.context.currentTime;
    const o = this.options;
    const silent = o.muted || document.hidden;
    this.buses.fx.gain.setTargetAtTime(silent ? 0 : o.effects, now, 0.018);
    this.buses.music.gain.setTargetAtTime(
      silent ? 0 : o.music * (this.paused ? 0.24 : 1),
      now,
      0.093,
    );
  }

  play(song: Part) {
    this.paused = false;
    this.song = song;
    this.finalLap = false;
    this.beat = 0;
    this.next = (this.context?.currentTime ?? 0) + 0.19;
    this.volume();
    this.motion();
  }
  pause(paused: boolean) {
    this.paused = paused;
    this.motion();
    this.volume();
  }

  private envelope(
    bus: GainNode,
    time: number,
    duration: number,
    gain: number,
    attack = 0.008,
    hold = 0,
  ) {
    const env = this.context!.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(gain, time + attack);
    if (hold > 0)
      env.gain.exponentialRampToValueAtTime(gain * 0.73, time + attack + hold);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    env.connect(bus);
    return env;
  }
  private tone(
    bus: GainNode,
    time: number,
    wave: OscillatorType,
    freq: number,
    duration: number,
    level: number,
    to = freq,
    attack = 0.008,
    hold = 0,
  ) {
    const osc = this.context!.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);
    if (freq !== to)
      osc.frequency.exponentialRampToValueAtTime(to, time + duration * 0.73);
    osc.connect(this.envelope(bus, time, duration, level, attack, hold));
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }
  private hiss(
    bus: GainNode,
    time: number,
    hz: number,
    duration: number,
    gain: number,
    up = 1,
  ) {
    const src = this.context!.createBufferSource();
    src.buffer = this.buses!.noise;
    const filter = this.context!.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(hz, time);
    filter.frequency.exponentialRampToValueAtTime(
      hz * up,
      time + duration * 0.85,
    );
    src
      .connect(filter)
      .connect(
        this.envelope(bus, time, duration, gain, up === 1 ? 0.004 : 0.075),
      );
    src.start(time, Math.random());
    src.stop(time + duration + 0.01);
  }

  private schedule() {
    if (
      !this.context ||
      !this.buses ||
      this.context.state !== "running" ||
      this.options.muted ||
      !this.options.music ||
      document.hidden
    )
      return;
    const now = this.context.currentTime;
    if (this.next < now) this.next = now + 0.023;
    const part = score[this.song];
    const race = this.song !== "menu" && this.song !== "results";
    const step = 15 / (part.bpm * (this.finalLap ? 1.043 : 1));
    const key = part.tonic;
    const out = this.buses.music;
    while (this.next < now + 0.29) {
      const tick = this.beat++ % 256;
      const t = this.next + (tick % 2 ? step * part.swing : 0);
      this.next += step;
      const bar = Math.floor(tick / 16);
      const i = tick % 16;
      const chord = harmony(part, bar);
      // Kick, backbeat and off-beat brushed hats.
      if (part.kick.includes(i))
        this.tone(out, t, "sine", 142, 0.234, 0.276, 40, 0.003);
      if (i === 4 || i === 12) {
        this.hiss(out, t, 2370, 0.158, 0.137);
        this.tone(out, t, "triangle", 187, 0.113, 0.099, 108);
      }
      if (i % 4 === 2 || (race && bar % 4 === 3 && i > 11))
        this.hiss(out, t, 8900, i === 14 ? 0.132 : 0.081, 0.059);
      if (part.bass.includes(i)) {
        const tone = i === 7 || i === 10 ? 2 : i === 14 ? 1 : 0;
        const bass = hz(key - 12 + chord[tone]!);
        this.tone(
          out,
          t,
          "triangle",
          bass,
          step * (i === 0 ? 4.21 : 2.86),
          0.168,
          bass * 0.994,
          0.007,
          step * 0.49,
        );
      }
      // Syncopated electric piano with a soft bell transient.
      if (i === 2 || i === 10 || (i === 13 && bar % 2 === 1)) {
        for (const interval of chord) {
          const f = hz(key + 12 + interval);
          this.tone(out, t, "sine", f, step * 5.8, 0.062);
          this.tone(out, t, "triangle", f * 2, step * 1.47, 0.015);
        }
      }
      const hit = part.hits.indexOf(i);
      if (hit < 0 || (this.song === "menu" && bar % 4 < 2)) continue;
      if (!this.finalLap && bar % 4 === 3 && i > 9) continue;
      const pitch =
        part.tune[(bar * part.hits.length + hit) % part.tune.length]!;
      const note = hz(key + pitch);
      this.lead(part, out, t, note, step);
      if (this.finalLap && i % 4 === 0)
        this.tone(out, t, "sine", note * 1.5, step * 3, 0.026);
    }
  }
  private lead(part: Score, out: GainNode, t: number, f: number, step: number) {
    this.tone(
      out,
      t,
      "triangle",
      f,
      step * 4.12,
      0.073,
      f * 1.003,
      0.016,
      step * 0.67,
    );
    this.tone(out, t + 0.009, "sine", f * 2, step * 2.28, 0.044);
    if (part.voice === "bell")
      this.tone(out, t, "sine", f * 2.996, step * 2.78, 0.018);
    this.tone(out, t + step * 3, "sine", f, step * 4, 0.019);
  }

  /** `flow` is what rushes round the bar, and `towed` whether it's on the mark
   * of another soap. */
  motion(bar?: Soap, finalLap = false, flow?: Flow, towed = false) {
    if (!this.buses || !this.context) return;
    const now = this.context.currentTime;
    this.finalLap = finalLap;
    const drive =
      bar && !this.paused && !bar.flight && !bar.gap ? bar.speed / 45 : 0;
    this.buses.pan.pan.setTargetAtTime((bar?.steer ?? 0) * 0.52, now, 0.081);
    // The wider the bar slides, the louder it scrubs, with Space or without.
    const spray = Math.max(
      bar ? bar.broadside * 0.073 : 0,
      bar?.turbo ? 0.052 : 0,
    );
    // In the air nothing scrubs, and only the wind is left.
    const air =
      bar && (bar.gap || bar.flight) && !this.paused ? bar.speed / 45 : 0;
    this.buses.wind.gain.setTargetAtTime(
      drive * (0.047 + spray * 0.74) + air * 0.21,
      now,
      0.073,
    );
    this.buses.windFilter.frequency.setTargetAtTime(
      427 + drive * 2154 + spray * 19400 + air * 260,
      now,
      0.071,
    );
    this.buses.water.gain.setTargetAtTime(
      flow && drive ? 0.19 : 0,
      now,
      flow ? 0.09 : 0.24,
    );
    // The hum climbs for as long as the mark pulls.
    const pulled = towed && drive > 0;
    this.buses.hum.gain.setTargetAtTime(
      pulled ? 0.085 : 0,
      now,
      pulled ? 0.06 : 0.16,
    );
    this.buses.humTone.frequency.setTargetAtTime(
      pulled ? HUM_HIGH : HUM_LOW,
      now,
      pulled ? 0.9 : 0.4,
    );
    // None of them ever sounds quite the same twice.
    this.buses.waterFilter.frequency.setTargetAtTime(
      HISS[flow ?? "water"] +
        420 * Math.sin(now * 7.3) +
        260 * Math.sin(now * 17.9),
      now,
      0.05,
    );
  }

  cue(event: Cue) {
    if (
      !this.buses ||
      !this.context ||
      this.options.muted ||
      !this.options.effects
    )
      return;
    const t = this.context.currentTime,
      out = this.buses.fx;
    const pop = (
      hz: number,
      end: number,
      dt = 0.14,
      delay = 0,
      volume = 0.17,
      wave: OscillatorType = "sine",
    ) => this.tone(out, t + delay, wave, hz, dt, volume, end);
    switch (event) {
      case "move":
        pop(527, 789, 0.083, 0, 0.061);
        break;
      case "select":
        pop(467, 890);
        pop(715, 1324, 0.16, 0.06, 0.122);
        break;
      case "pause":
      case "back":
        pop(661, 291, 0.19);
        break;
      case "count":
        pop(541, 541, 0.214, 0, 0.21, "triangle");
        break;
      case "go":
        pop(1057, 1057, 0.42, 0, 0.219, "triangle");
        pop(1575, 1575, 0.34);
        break;
      case "pickup":
        pop(702, 1157, 0.143);
        pop(1122, 1634, 0.21, 0.083, 0.12);
        break;
      case "trick":
        pop(495, 989, 0.15);
        pop(741, 1479, 0.31, 0.123);
        this.hiss(out, t, 1016, 0.58, 0.32, 3.65);
        break;
      case "jump":
        this.hiss(out, t, 430, 0.62, 0.3, 2.6);
        break;
      case "land":
        // Wet soap on tiles: the slap, the weight and the water it throws.
        this.hiss(out, t, 1900, 0.09, 0.62);
        this.hiss(out, t + 0.02, 760, 0.5, 0.42, 0.45);
        pop(104, 37, 0.29, 0, 0.36);
        break;
      case "splash":
        // Into the water of a tap.
        this.hiss(out, t, 2600, 0.34, 0.4, 0.5);
        this.hiss(out, t + 0.03, 900, 0.6, 0.26, 2.2);
        break;
      case "squelch":
        // Into the toothpaste, and stuck.
        this.hiss(out, t, 520, 0.42, 0.5, 0.42);
        pop(210, 74, 0.34, 0, 0.2);
        pop(330, 120, 0.12, 0.2, 0.09);
        break;
      case "thud":
        // Something hard and hollow, such as a brush or a cork.
        this.hiss(out, t, 1500, 0.06, 0.5);
        pop(238, 118, 0.12, 0, 0.3, "triangle");
        pop(92, 40, 0.24, 0, 0.32);
        break;
      case "squeak":
        // Air pressed out of a rubber duck, then drawn back in.
        pop(92, 40, 0.2, 0, 0.26);
        pop(880, 1290, 0.13, 0, 0.1, "sawtooth");
        pop(1180, 760, 0.2, 0.14, 0.07, "sawtooth");
        this.hiss(out, t, 3100, 0.24, 0.12, 1.4);
        break;
      case "clang":
        // A bath plug and its chain.
        this.hiss(out, t, 1500, 0.06, 0.45);
        pop(104, 42, 0.26, 0, 0.32);
        for (const [f, delay] of [
          [1230, 0],
          [1874, 0.01],
          [2390, 0.09],
          [2710, 0.16],
        ] as const)
          pop(f, f * 0.995, 0.36, delay, 0.045);
        break;
      case "clack":
        // Steel balls, and the ones that they set going.
        for (const [delay, level] of [
          [0, 0.2],
          [0.085, 0.12],
          [0.155, 0.07],
        ] as const) {
          this.hiss(out, t + delay, 5200, 0.03, level * 2);
          pop(2960, 2890, 0.16, delay, level * 0.6);
          pop(4410, 4380, 0.09, delay, level * 0.3);
        }
        pop(110, 46, 0.2, 0, 0.26);
        break;
      case "whirr":
        // Paper drawn in between rollers.
        this.hiss(out, t, 1500, 0.55, 0.3, 2.4);
        for (let i = 0; i < 9; i++)
          pop(330 + i * 21, 210, 0.035, i * 0.045, 0.07, "triangle");
        break;
      case "rip":
        // Tape pulled off something, in little jerks.
        for (let i = 0; i < 8; i++)
          this.hiss(out, t + i * 0.037, 2300 + i * 330, 0.045, 0.34);
        pop(180, 70, 0.26, 0, 0.18);
        break;
      case "bump":
        this.hiss(out, t, 1376, 0.226, 0.28);
        pop(164, 52, 0.27, 0, 0.29, "triangle");
        pop(587, 281, 0.14, 0.031, 0.081);
        break;
      case "reset":
        pop(257, 732, 0.31);
        break;
      case "turbo":
        this.hiss(out, t, 570, 0.69, 0.343, 5.35);
        pop(113, 336, 0.45, 0, 0.19, "triangle");
        pop(461, 1142, 0.36, 0.055, 0.1);
        break;
      case "lap":
        pop(781, 781, 0.189);
        pop(1046, 1046, 0.31, 0.132);
        break;
      case "unlock":
      case "win":
      case "finish":
        (event === "finish"
          ? [55, 60, 64, 67]
          : [60, 64, 67, 72, 76, 79, 84]
        ).forEach((n, j) => {
          pop(hz(n), hz(n), 0.46, j * 0.102, 0.157, "triangle");
          pop(hz(n - 12), hz(n - 12), 0.71, j * 0.102, 0.136);
        });
    }
  }

  dispose() {
    window.clearInterval(this.timer);
    void this.context?.close();
  }
}

import { FULL_CHARGE, MINI_CHARGE } from "@soap/physics";
import { score, harmony, type Part, type Score } from "./score";
import type { Slider } from "@soap/physics";
import type { Moment } from "./race";
import type { Options } from "./profile";

type Cue =
  | Moment
  | "select"
  | "move"
  | "back"
  | "count"
  | "go"
  | "win"
  | "pause"
  | "unlock";
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

interface Buses {
  fx: GainNode;
  music: GainNode;
  noise: AudioBuffer;
  wind: GainNode;
  windFilter: BiquadFilterNode;
  pan: StereoPannerNode;
}

// Everything is generated locally. Short notes are scheduled against the
// audio clock so a slow render doesn't shift the groove or the countdown.
export class AudioDirector {
  private context?: AudioContext;
  private buses?: Buses;
  private song: Part = "menu";
  private charged = 0;
  private finalLap = false;
  private next = 0;
  private beat = 0;
  private paused = false;
  private timer?: number;
  constructor(private options: Options) {}

  unlock() {
    if (this.context) {
      if (this.context.state === "suspended")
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
      src.start();
      this.buses = { fx, music, noise, wind, windFilter, pan };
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
    this.charged = 0;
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
        const walking = this.song === "office";
        const tone = walking
          ? Math.floor(i / 4)
          : i === 7 || i === 10
            ? 2
            : i === 14
              ? 1
              : 0;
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
      if (this.song === "kitchen" && (i === 5 || i === 11 || i === 15)) {
        this.tone(out, t, "sine", i === 11 ? 366 : 277, 0.103, 0.086, 141);
      }
      if (this.song === "office" && i % 4 === 3)
        this.hiss(out, t, 1738, 0.041, 0.091);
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
    if (part.voice === "pulse") {
      this.tone(out, t, "square", f, step * 1.76, 0.028, f, 0.006, step * 0.47);
      this.tone(
        out,
        t + 0.006,
        "triangle",
        f * 0.501,
        step * 3.88,
        0.086,
        f * 0.498,
        0.014,
        step * 0.66,
      );
    } else if (part.voice === "marimba") {
      this.tone(out, t, "sine", f, step * 3.38, 0.113, f * 0.997, 0.004);
      this.tone(out, t, "sine", f * 3.989, 0.086, 0.044, f * 4, 0.002);
      this.tone(out, t + 0.009, "triangle", f * 2, 0.16, 0.037);
    } else if (part.voice === "pluck") {
      this.tone(out, t, "triangle", f, step * 4, 0.093, f, 0.006, step * 0.38);
      this.tone(out, t + 0.014, "sine", f * 2, step * 2.28, 0.047);
      this.tone(out, t, "sine", f * 3, 0.091, 0.027);
    } else {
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
    }
    this.tone(out, t + step * 3, "sine", f, step * 4, 0.019);
  }

  motion(bar?: Slider, finalLap = false) {
    if (!this.buses || !this.context) return;
    const now = this.context.currentTime;
    this.finalLap = finalLap;
    const drive = bar && !this.paused && !bar.flight ? bar.speed / 45 : 0;
    this.buses.pan.pan.setTargetAtTime((bar?.steer ?? 0) * 0.52, now, 0.081);
    const level = !bar
      ? 0
      : bar.charge >= FULL_CHARGE
        ? 2
        : bar.charge >= MINI_CHARGE
          ? 1
          : 0;
    if (level > this.charged && !this.options.muted)
      this.tone(
        this.buses.fx,
        now,
        "sine",
        level === 2 ? 1480 : 976,
        0.184,
        0.123,
      );
    this.charged = level;
    const spray = bar?.drifting ? 0.073 : bar?.turbo ? 0.052 : 0;
    this.buses.wind.gain.setTargetAtTime(
      drive * (0.047 + spray * 0.74),
      now,
      0.073,
    );
    this.buses.windFilter.frequency.setTargetAtTime(
      427 + drive * 2154 + spray * 19400,
      now,
      0.071,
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
      case "jump":
        pop(244, 946, 0.47);
        this.hiss(out, t, 754, 0.44, 0.112, 3.18);
        break;
      case "trick":
        pop(495, 989, 0.15);
        pop(741, 1479, 0.31, 0.123);
        this.hiss(out, t, 1016, 0.58, 0.32, 3.65);
        break;
      case "land":
        this.hiss(out, t, 819, 0.36, 0.38);
        pop(118, 44, 0.18, 0, 0.21);
        break;
      case "hit":
        // The same collision impulse gets a different voice in each room.
        pop(157, 48, 0.199, 0, 0.232, "triangle");
        switch (this.song) {
          case "bath":
            pop(659, 386, 0.21, 0, 0.14, "sawtooth");
            pop(554, 361, 0.162, 0.143, 0.111, "triangle");
            break;
          case "kitchen":
            this.hiss(out, t, 2820, 0.283, 0.39, 0.29);
            for (let j = 0; j < 5; j++)
              pop(
                463 + j * 83,
                165 + j * 40,
                0.105,
                0.028 * j,
                0.18 - j * 0.024,
              );
            break;
          case "office":
            this.hiss(out, t, 2400, 0.085, 0.41);
            pop(364, 123, 0.068, 0, 0.135, "square");
            pop(483, 201, 0.052, 0.078, 0.094, "square");
            pop(1220, 1220, 0.324, 0.111, 0.105);
            break;
          case "laundry":
            this.hiss(out, t, 3400, 0.243, 0.256, 1.39);
            pop(181, 949, 0.146);
            pop(420, 1620, 0.156, 0.051, 0.121);
            pop(610, 921, 0.117, 0.174, 0.076);
            break;
          case "toys":
            for (let j = 0; j < 5; j++) {
              const f = 53 * (8 - j);
              pop(
                f * 0.74,
                f * 1.56,
                0.084,
                0.083 * j,
                0.172 - j * 0.019,
                "triangle",
              );
              pop(
                f * 1.56,
                f * 0.79,
                0.061,
                0.083 * j + 0.042,
                0.137 - j * 0.019,
              );
            }
            break;
          case "arcade":
            [82, 75, 70, 62, 51, 45].forEach((n, j) =>
              pop(hz(n), hz(n - 2), 0.079, 0.051 * j, 0.095, "square"),
            );
            break;
        }
        break;
      case "bump":
        this.hiss(out, t, 1376, 0.226, 0.28);
        pop(164, 52, 0.27, 0, 0.29, "triangle");
        pop(587, 281, 0.14, 0.031, 0.081);
        break;
      case "sticky":
        pop(390, 109, 0.395, 0, 0.121, "triangle");
        pop(340, 156, 0.244, 0.163);
        break;
      case "reset":
        pop(257, 732, 0.31);
        break;
      case "turbo":
      case "pad":
      case "drift":
      case "super":
        this.hiss(out, t, 570, 0.69, 0.343, 5.35);
        pop(113, event === "super" ? 524 : 336, 0.45, 0, 0.19, "triangle");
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

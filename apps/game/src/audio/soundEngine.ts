import { DriveLayer } from "./drive";
import {
  computeDriveTargets,
  createDriveTargets,
  IMPACT_MIN_STRENGTH,
  RateGate,
} from "./mapping";
import { MusicPlayer } from "./musicPlayer";
import { createRng } from "./prng";
import { playImpact, playSfx } from "./sfx";
import { createNoiseBuffer, type SynthKit } from "./synth";
import type { DriveAudioState, MusicTheme, SfxEvent } from "./types";

/** Internal bus levels at user volume 1 — music sits under the SFX. */
const SFX_LEVEL = 0.9;
const MUSIC_LEVEL = 0.4;
/** Tile-echo wet return level. */
const ECHO_RETURN = 0.35;
const VOLUME_TC = 0.05;
/** Minimum spacing between collision thumps, s. */
const IMPACT_GAP = 0.08;
/** Minimum spacing between repeats of the same one-shot, s. */
const SFX_GAP = 0.03;
/** How fast the drive bus fades in/out when the layer (de)activates. */
const DRIVE_BUS_TC = 0.08;

const ALL_SFX: readonly SfxEvent[] = [
  "boost",
  "pickup",
  "checkpoint",
  "respawn",
  "wear-out",
  "countdown-tick",
  "countdown-go",
  "finish",
  "new-best",
  "ui-tap",
  "ui-back",
];

type AudioContextCtor = new (options?: AudioContextOptions) => AudioContext;

/** The page's AudioContext constructor, if the platform has one. */
function findAudioContext(): AudioContextCtor | null {
  const scope = globalThis as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

const clamp01 = (v: number) =>
  Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;

/** The node graph that exists once the engine is unlocked. */
interface Graph {
  readonly ctx: AudioContext;
  readonly sfxBus: GainNode;
  readonly musicBus: GainNode;
  readonly sfxSend: GainNode;
  readonly musicSend: GainNode;
  readonly driveBus: GainNode;
  readonly drive: DriveLayer;
  readonly music: MusicPlayer;
  readonly sfxKit: SynthKit;
}

/**
 * Soap Racer's fully procedural sound: one-shot SFX, a continuous
 * speed/brake/surface-driven drive layer, and a step-sequenced music
 * player — all synthesized with the Web Audio API, no audio files.
 *
 * iOS rules: no AudioContext exists until `unlock()` runs inside a user
 * gesture; every other method is a safe no-op before then. Settings and
 * the requested music theme are remembered while locked and applied on
 * unlock. `suspend()` (page hidden) wins over `unlock()` until
 * `resume()` is called.
 *
 * Graph: sfx → sfxBus ┐, music decks → musicBus ┐, both also send
 * through volume-tracking sends into one filtered feedback delay (a
 * small "tiled room" echo) → master → soft low-pass → compressor.
 */
export class SoundEngine {
  private graph: Graph | null = null;
  private sfxVolume = 1;
  private musicVolume = 0.7;
  private wantedTheme: MusicTheme | null = null;
  private appSuspended = false;
  private hasRun = false;
  private disposed = false;
  private driveActive = false;
  private readonly driveTargets = createDriveTargets();
  private readonly impactGate = new RateGate(IMPACT_GAP);
  private readonly sfxGates = new Map<SfxEvent, RateGate>(
    ALL_SFX.map((event) => [event, new RateGate(SFX_GAP)]),
  );

  constructor() {
    // Deliberately empty: creating an AudioContext here would start it
    // suspended (and on older iOS, permanently silent).
  }

  /**
   * Create (first call) or resume the AudioContext. Call from inside a
   * pointerdown/keydown/click handler — calling it on every gesture is
   * cheap and also recovers from iOS "interrupted" states.
   */
  unlock(): void {
    if (this.disposed) {
      return;
    }
    if (this.graph === null) {
      const Ctor = findAudioContext();
      if (Ctor === null) {
        return;
      }
      let ctx: AudioContext;
      try {
        ctx = new Ctor({ latencyHint: "interactive" });
      } catch {
        return;
      }
      const graph = this.build(ctx);
      // Old iOS only fully unlocks after a sound starts in the gesture.
      const blip = ctx.createBufferSource();
      blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      blip.connect(ctx.destination);
      blip.start(0);
      if (this.wantedTheme !== null) {
        graph.music.start(this.wantedTheme);
      }
    }
    if (!this.appSuspended) {
      this.resumeContext();
    }
  }

  /** True once the audio context has actually started running. */
  get unlocked(): boolean {
    return this.hasRun && this.graph !== null && !this.disposed;
  }

  setSfxVolume(v: number): void {
    this.sfxVolume = clamp01(v);
    this.applyVolumes();
  }

  setMusicVolume(v: number): void {
    this.musicVolume = clamp01(v);
    this.applyVolumes();
  }

  play(event: SfxEvent): void {
    const graph = this.live();
    if (graph === null) {
      return;
    }
    const now = graph.ctx.currentTime;
    if (this.sfxGates.get(event)?.tryFire(now) === false) {
      return;
    }
    playSfx(graph.sfxKit, event, now + 0.005);
  }

  impact(strength: number): void {
    const graph = this.live();
    if (graph === null || !(strength >= IMPACT_MIN_STRENGTH)) {
      return;
    }
    const now = graph.ctx.currentTime;
    if (this.impactGate.tryFire(now)) {
      playImpact(graph.sfxKit, strength, now + 0.005);
    }
  }

  /**
   * Feed the drive layer; call every render frame. Allocation-free:
   * targets go into a reused object and only changed params are ramped.
   */
  updateDrive(state: DriveAudioState | null): void {
    const graph = this.live();
    if (graph === null) {
      return;
    }
    const now = graph.ctx.currentTime;
    const active = state !== null;
    if (active !== this.driveActive) {
      this.driveActive = active;
      graph.driveBus.gain.setTargetAtTime(active ? 1 : 0, now, DRIVE_BUS_TC);
    }
    graph.drive.apply(computeDriveTargets(state, this.driveTargets), now);
  }

  /** Start or crossfade to a theme; remembered if still locked. */
  startMusic(theme: MusicTheme): void {
    this.wantedTheme = theme;
    this.graph?.music.start(theme);
  }

  stopMusic(): void {
    this.wantedTheme = null;
    this.graph?.music.stop();
  }

  /** Pause all audio (page hidden / app backgrounded). Safe any time. */
  suspend(): void {
    this.appSuspended = true;
    const graph = this.graph;
    if (graph === null || this.disposed) {
      return;
    }
    graph.music.pause();
    if (graph.ctx.state !== "closed") {
      graph.ctx.suspend().catch(() => undefined);
    }
  }

  /** Undo `suspend()`. Safe any time; a no-op while locked. */
  resume(): void {
    this.appSuspended = false;
    const graph = this.graph;
    if (graph === null || this.disposed) {
      return;
    }
    graph.music.resume();
    this.resumeContext();
  }

  /** Release the context and all timers. The engine stays inert after. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    const graph = this.graph;
    this.graph = null;
    if (graph !== null) {
      graph.music.dispose();
      graph.drive.dispose();
      graph.ctx.onstatechange = null;
      graph.ctx.close().catch(() => undefined);
    }
  }

  /** The graph, only when sound can actually be produced right now. */
  private live(): Graph | null {
    const graph = this.graph;
    return graph !== null && graph.ctx.state === "running" ? graph : null;
  }

  private resumeContext(): void {
    const graph = this.graph;
    if (graph === null || graph.ctx.state === "running") {
      return;
    }
    // "suspended" or WebKit's "interrupted" (phone call, Siri, …).
    if (graph.ctx.state !== "closed") {
      graph.ctx.resume().catch(() => undefined);
    }
  }

  private build(ctx: AudioContext): Graph {
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 10;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;
    compressor.connect(ctx.destination);

    // Gentle top-end roll-off keeps everything round, never fizzy.
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 11000;
    soften.connect(compressor);

    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(soften);

    const sfxBus = ctx.createGain();
    const musicBus = ctx.createGain();
    sfxBus.connect(master);
    musicBus.connect(master);

    // Tiled-room echo shared by both buses; the sends follow the
    // volumes so muting a bus also mutes its echo.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.23;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.3;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 2600;
    const echoReturn = ctx.createGain();
    echoReturn.gain.value = ECHO_RETURN;
    delay.connect(damp);
    damp.connect(feedback).connect(delay);
    damp.connect(echoReturn).connect(master);
    const sfxSend = ctx.createGain();
    const musicSend = ctx.createGain();
    sfxSend.connect(delay);
    musicSend.connect(delay);

    const noise = createNoiseBuffer(ctx);
    const driveBus = ctx.createGain();
    driveBus.gain.value = 0;
    driveBus.connect(sfxBus);

    ctx.onstatechange = () => {
      if (ctx.state === "running") {
        this.hasRun = true;
      }
    };
    if (ctx.state === "running") {
      this.hasRun = true;
    }

    const graph: Graph = {
      ctx,
      sfxBus,
      musicBus,
      sfxSend,
      musicSend,
      driveBus,
      drive: new DriveLayer(ctx, noise, driveBus),
      music: new MusicPlayer(
        ctx,
        { ctx, echo: musicSend, noise, rand: createRng(0x70ff) },
        musicBus,
      ),
      sfxKit: {
        ctx,
        out: sfxBus,
        echo: sfxSend,
        noise,
        rand: createRng(0x5fa5),
      },
    };
    this.graph = graph;
    this.applyVolumes(true);
    if (this.appSuspended) {
      graph.music.pause();
    }
    return graph;
  }

  private applyVolumes(immediate = false): void {
    const graph = this.graph;
    if (graph === null) {
      return;
    }
    const sfx = this.sfxVolume * SFX_LEVEL;
    const music = this.musicVolume * MUSIC_LEVEL;
    const now = graph.ctx.currentTime;
    const set = (param: AudioParam, value: number) => {
      if (immediate) {
        param.value = value;
      } else {
        param.setTargetAtTime(value, now, VOLUME_TC);
      }
    };
    set(graph.sfxBus.gain, sfx);
    set(graph.sfxSend.gain, sfx);
    set(graph.musicBus.gain, music);
    set(graph.musicSend.gain, music);
  }
}

import { getTheme, type ThemePattern } from "./patterns";
import { secondsPerStep, StepScheduler } from "./scheduler";
import type { SynthKit } from "./synth";
import type { MusicTheme } from "./types";
import { playVoice } from "./voices";

/** How often the JS timer wakes, ms. */
const TICK_MS = 25;
/** How far ahead of the audio clock notes are scheduled, s. */
const LOOKAHEAD = 0.1;
/** Crossfade time constants, s. */
const FADE_IN_TC = 0.15;
const FADE_OUT_TC = 0.25;
/** When a faded-out deck is detached, ms. */
const RETIRE_MS = 2000;

interface Deck {
  readonly theme: MusicTheme;
  readonly pattern: ThemePattern;
  readonly stepSeconds: number;
  readonly scheduler: StepScheduler;
  readonly gain: GainNode;
  readonly kit: SynthKit;
}

/**
 * Procedural step sequencer. Each theme plays on its own "deck" gain so
 * a theme change crossfades: the old deck stops scheduling and fades
 * while its already-scheduled notes ring out.
 */
export class MusicPlayer {
  private deck: Deck | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private paused = false;
  private readonly retiring = new Set<ReturnType<typeof setTimeout>>();

  constructor(
    private readonly ctx: AudioContext,
    private readonly kitBase: Omit<SynthKit, "out">,
    private readonly bus: AudioNode,
  ) {}

  get theme(): MusicTheme | null {
    return this.deck?.theme ?? null;
  }

  start(theme: MusicTheme): void {
    if (this.deck?.theme === theme) {
      return;
    }
    this.retire();
    const now = this.ctx.currentTime;
    const pattern = getTheme(theme);
    const stepSeconds = secondsPerStep(pattern.bpm, pattern.stepsPerBeat);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(1, now, FADE_IN_TC);
    gain.connect(this.bus);
    const scheduler = new StepScheduler(stepSeconds, pattern.swing);
    scheduler.start(now + 0.06);
    this.deck = {
      theme,
      pattern,
      stepSeconds,
      scheduler,
      gain,
      kit: { ...this.kitBase, out: gain },
    };
    this.syncTimer();
  }

  stop(): void {
    this.retire();
    this.syncTimer();
  }

  /** Stop waking the timer (context suspended / page hidden). */
  pause(): void {
    this.paused = true;
    this.syncTimer();
  }

  resume(): void {
    this.paused = false;
    this.syncTimer();
  }

  dispose(): void {
    this.stop();
    for (const handle of this.retiring) clearTimeout(handle);
    this.retiring.clear();
  }

  private retire(): void {
    const deck = this.deck;
    if (deck === null) {
      return;
    }
    this.deck = null;
    deck.gain.gain.setTargetAtTime(0, this.ctx.currentTime, FADE_OUT_TC);
    const handle = setTimeout(() => {
      this.retiring.delete(handle);
      deck.gain.disconnect();
    }, RETIRE_MS);
    this.retiring.add(handle);
  }

  private syncTimer(): void {
    const want = this.deck !== null && !this.paused;
    if (want && this.timer === null) {
      this.timer = setInterval(this.tick, TICK_MS);
      this.tick();
    } else if (!want && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private readonly tick = (): void => {
    if (this.deck === null || this.ctx.state !== "running") {
      return;
    }
    const now = this.ctx.currentTime;
    this.deck.scheduler.advance(now, now + LOOKAHEAD, this.onStep);
  };

  private readonly onStep = (step: number, time: number): void => {
    const deck = this.deck;
    if (deck === null) {
      return;
    }
    const events = deck.pattern.steps[step % deck.pattern.steps.length];
    if (events === undefined) {
      return;
    }
    for (const event of events) {
      playVoice(
        deck.kit,
        event.voice,
        event.midi,
        time,
        event.length * deck.stepSeconds,
        event.velocity,
      );
    }
  };
}

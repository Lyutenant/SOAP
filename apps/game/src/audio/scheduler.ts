/** Seconds per sequencer step at `bpm` with `stepsPerBeat` steps per beat. */
export function secondsPerStep(bpm: number, stepsPerBeat: number): number {
  return 60 / bpm / stepsPerBeat;
}

/**
 * Swing delays every odd step by `swing` (0..~0.5) of a step, giving
 * the lazy lo-fi shuffle. Even steps stay on the grid.
 */
export function swingOffset(
  step: number,
  stepSeconds: number,
  swing: number,
): number {
  return step % 2 === 1 ? swing * stepSeconds : 0;
}

/** Called for each step that falls inside the lookahead window. */
export type StepCallback = (step: number, time: number) => void;

/**
 * Lookahead step clock (the classic "two clocks" Web Audio pattern): a
 * coarse JS timer calls `advance` often, and every step whose start
 * lands before `horizon` is handed to the callback with its exact
 * AudioContext time. Step times are computed from the origin rather
 * than accumulated, so they never drift.
 */
export class StepScheduler {
  private origin = 0;
  private step = 0;

  constructor(
    private readonly stepSeconds: number,
    private readonly swing = 0,
  ) {}

  /** Restart at step 0, with the first step at `time`. */
  start(time: number): void {
    this.origin = time;
    this.step = 0;
  }

  /** Absolute index of the next step to be scheduled. */
  get nextStep(): number {
    return this.step;
  }

  /** Un-swung grid time of the next step. */
  get nextTime(): number {
    return this.origin + this.step * this.stepSeconds;
  }

  /**
   * Schedule every step starting before `horizon`. If the timer was
   * starved (background tab, long frame) and steps already lie in the
   * past relative to `now`, they are skipped — keeping bar position —
   * instead of being fired as a burst. Returns the number scheduled.
   */
  advance(now: number, horizon: number, schedule: StepCallback): number {
    if (this.nextTime < now - this.stepSeconds) {
      this.step = Math.ceil((now - this.origin) / this.stepSeconds);
    }
    let count = 0;
    while (this.nextTime < horizon) {
      schedule(
        this.step,
        this.nextTime + swingOffset(this.step, this.stepSeconds, this.swing),
      );
      this.step += 1;
      count += 1;
    }
    return count;
  }
}

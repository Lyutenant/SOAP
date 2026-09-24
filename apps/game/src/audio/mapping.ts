import type { DriveAudioState } from "./types";

/**
 * Target values for every continuously-controlled drive-layer param.
 * One instance is reused every frame (see computeDriveTargets).
 */
export interface DriveTargets {
  /** Slide hiss level and band-pass center (Hz). */
  hissGain: number;
  hissFreq: number;
  /** Brake grind level, band center (Hz) and grain LFO rate (Hz). */
  grindGain: number;
  grindFreq: number;
  grindRate: number;
  /** Stereo position of the grind, -1..1. */
  pan: number;
  /** Wet slosh level and band center (Hz). */
  wetGain: number;
  wetFreq: number;
  /** Sticky surface muffled scrape level. */
  stickyGain: number;
  /** Boost-pad shimmer level and pitch (Hz). */
  shimmerGain: number;
  shimmerFreq: number;
}

export function createDriveTargets(): DriveTargets {
  return {
    hissGain: 0,
    hissFreq: 800,
    grindGain: 0,
    grindFreq: 400,
    grindRate: 14,
    pan: 0,
    wetGain: 0,
    wetFreq: 700,
    stickyGain: 0,
    shimmerGain: 0,
    shimmerFreq: 900,
  };
}

/** Speed at which the drive layer reaches full intensity, m/s. */
export const DRIVE_FULL_SPEED = 8;

const clamp01 = (value: number) =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

/**
 * Map the soap's state to drive-layer targets, writing into `out` with
 * no allocation. Design intent:
 * - hiss is the "sliding on tile" bed, growing and brightening with
 *   speed; water and sticky goo dampen it, boost pads brighten it;
 * - grind needs both brake and speed (a stopped soap can't scrape);
 * - wet adds a sloshing band, sticky a low muffled scrape, boost a
 *   rising glassy shimmer;
 * - airborne silences every contact layer; `null` silences everything.
 * Frequencies keep sensible resting values when silent so fades in
 * never sweep from an odd pitch.
 */
export function computeDriveTargets(
  state: DriveAudioState | null,
  out: DriveTargets,
): DriveTargets {
  const speedN = state === null ? 0 : clamp01(state.speed / DRIVE_FULL_SPEED);
  const contact = state !== null && state.grounded ? 1 : 0;
  const brake = state === null ? 0 : clamp01(state.brake);
  const surface = state?.surface ?? "neutral";
  const wet = surface === "wet";
  const sticky = surface === "sticky";
  const boost = surface === "boost";

  const hissSurface = wet ? 0.45 : sticky ? 0.25 : boost ? 1.2 : 1;
  out.hissGain = contact * 0.2 * Math.pow(speedN, 1.4) * hissSurface;
  out.hissFreq = (700 + 3300 * speedN) * (boost ? 1.3 : sticky ? 0.6 : 1);

  // Grind only once the soap is really moving; full by ~3 m/s.
  const scrape = brake * clamp01((state?.speed ?? 0) / 3);
  const grindSurface = wet ? 0.5 : sticky ? 1.1 : 1;
  out.grindGain = contact * 0.3 * scrape * grindSurface;
  out.grindFreq = (350 + 900 * speedN) * (sticky ? 0.55 : wet ? 0.8 : 1);
  out.grindRate = 14 + 30 * speedN;
  out.pan = state === null ? 0 : Math.max(-1, Math.min(1, state.steer)) * 0.35;

  out.wetGain = wet ? contact * (0.05 + 0.2 * speedN + 0.1 * scrape) : 0;
  out.wetFreq = 600 + 900 * speedN;

  out.stickyGain = sticky
    ? contact * (0.06 + 0.33 * speedN) * (0.6 + 0.4 * brake)
    : 0;

  out.shimmerGain = boost ? contact * (0.018 + 0.025 * speedN) : 0;
  out.shimmerFreq = 900 * (1 + 0.6 * speedN);
  return out;
}

/** Shape of one collision thump, derived from a 0..1 strength. */
export interface ImpactShape {
  gain: number;
  /** Envelope decay, seconds. */
  decay: number;
  /** Starting pitch of the thump's downward sweep, Hz. */
  pitch: number;
  bubbleGain: number;
}

/** Hits softer than this are ignored (resting contact jitter). */
export const IMPACT_MIN_STRENGTH = 0.03;

/**
 * Harder hits are louder, lower and longer. A square-root curve keeps
 * light bumps audible without making big crashes painful.
 */
export function impactShape(strength: number): ImpactShape {
  const s = Math.sqrt(clamp01(strength));
  return {
    gain: 0.15 + 0.45 * s,
    decay: 0.1 + 0.18 * s,
    pitch: 150 - 50 * s,
    bubbleGain: 0.04 + 0.08 * s,
  };
}

/**
 * Minimum-interval gate: `tryFire(now)` is true at most once per
 * `minGap` seconds. Prevents physics contact storms from stacking
 * dozens of voices on a phone CPU.
 */
export class RateGate {
  private last = Number.NEGATIVE_INFINITY;

  constructor(private readonly minGap: number) {}

  tryFire(now: number): boolean {
    if (now - this.last < this.minGap) {
      return false;
    }
    this.last = now;
    return true;
  }
}

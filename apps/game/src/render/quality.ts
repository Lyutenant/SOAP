/**
 * Render quality tiers (plan 011). "high" is the reference-iPhone and
 * desktop default; the adaptive monitor steps down one tier when the
 * frame rate stays under budget (docs/technical/PERFORMANCE.md: 60 FPS
 * target, 45 FPS brief minimum).
 */
export type QualityTier = "high" | "medium" | "low";

export interface QualitySettings {
  tier: QualityTier;
  /** Max device-pixel ratio rendered (hardware scaling cap). */
  maxPixelRatio: number;
  /** Shadow-map edge in texels; 0 disables real-time shadows. */
  shadowMapSize: number;
  /** HDR post pipeline: bloom, tone mapping, FXAA, vignette. */
  postProcessing: boolean;
  bloom: boolean;
  /** Procedural texture edge in pixels. */
  textureSize: number;
  /** Particle budget multiplier. */
  particles: number;
  /** Normal maps on track materials. */
  normalMaps: boolean;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: {
    tier: "high",
    maxPixelRatio: 2,
    shadowMapSize: 2048,
    postProcessing: true,
    bloom: true,
    textureSize: 512,
    particles: 1,
    normalMaps: true,
  },
  medium: {
    tier: "medium",
    maxPixelRatio: 1.5,
    shadowMapSize: 1024,
    postProcessing: true,
    bloom: true,
    textureSize: 256,
    particles: 0.6,
    normalMaps: true,
  },
  low: {
    tier: "low",
    maxPixelRatio: 1,
    shadowMapSize: 0,
    postProcessing: false,
    bloom: false,
    textureSize: 256,
    particles: 0.3,
    normalMaps: false,
  },
};

const TIERS: readonly QualityTier[] = ["high", "medium", "low"];
const STORAGE_KEY = "soap-racer:quality";

export function isQualityTier(value: unknown): value is QualityTier {
  return TIERS.includes(value as QualityTier);
}

/** `?quality=` overrides, then the saved setting, then "high". */
export function initialQuality(search = window.location.search): QualityTier {
  const requested = new URLSearchParams(search).get("quality");
  if (isQualityTier(requested)) {
    return requested;
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isQualityTier(saved)) {
      return saved;
    }
  } catch {
    // Storage blocked (Safari private mode): fall through to the default.
  }
  return "high";
}

export function saveQuality(tier: QualityTier): void {
  try {
    localStorage.setItem(STORAGE_KEY, tier);
  } catch {
    // Storage blocked; the tier still applies for this session.
  }
}

export function lowerTier(tier: QualityTier): QualityTier | null {
  const index = TIERS.indexOf(tier);
  return TIERS[index + 1] ?? null;
}

/**
 * Sustained-low-FPS detector: feed it frame times; it reports once when
 * the average over a window stays under the floor, then re-arms after a
 * grace period so a downshift can take effect before the next verdict.
 */
export class FrameRateWatch {
  private sum = 0;
  private count = 0;
  private grace: number;

  constructor(
    private readonly floorFps = 48,
    private readonly windowFrames = 180,
    graceFrames = 240,
  ) {
    this.grace = graceFrames;
  }

  /** Returns true when the window average dropped below the floor. */
  push(frameMs: number): boolean {
    if (this.grace > 0) {
      this.grace -= 1;
      return false;
    }
    this.sum += frameMs;
    this.count += 1;
    if (this.count < this.windowFrames) {
      return false;
    }
    const averageFps = 1000 / (this.sum / this.count);
    this.sum = 0;
    this.count = 0;
    if (averageFps < this.floorFps) {
      this.grace = 240;
      return true;
    }
    return false;
  }
}

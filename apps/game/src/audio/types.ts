/** One-shot sound effects the game can trigger by name. */
export type SfxEvent =
  | "boost"
  | "pickup"
  | "checkpoint"
  | "respawn"
  | "wear-out"
  | "countdown-tick"
  | "countdown-go"
  | "finish"
  | "new-best"
  | "ui-tap"
  | "ui-back";

/** Surface kinds the drive layer colors its contact sound by. */
export type DriveSurface = "neutral" | "wet" | "sticky" | "boost";

/**
 * Per-frame snapshot of the soap the continuous drive layer follows.
 * The game can reuse one mutable object every frame.
 */
export interface DriveAudioState {
  /** Horizontal speed, m/s (0..~8). */
  speed: number;
  /** Combined brake force 0..1 — drives the grind layer. */
  brake: number;
  /** Steer -1..1 — pans the grind slightly toward the braking side. */
  steer: number;
  /** False while airborne; contact layers fade out. */
  grounded: boolean;
  /** Surface under the soap; null is treated as neutral. */
  surface: DriveSurface | null;
}

/** Background music themes. */
export type MusicTheme = "menu" | "race" | "results";

import {
  type DriveAudioState,
  type MusicTheme,
  type SfxEvent,
  SoundEngine,
} from "../audio";
import type { GameEvent, GameSnapshot } from "../game";
import { type AudioPrefs, saveAudioPrefs } from "./prefs";

/** The one-shot a game event plays, or null (impact is a separate call). */
export function sfxForEvent(event: GameEvent): SfxEvent | null {
  switch (event.type) {
    case "countdown":
      return "countdown-tick";
    case "go":
      return "countdown-go";
    case "checkpoint":
      return "checkpoint";
    case "pickup":
      return "pickup";
    case "boost":
      return "boost";
    case "respawn":
      return event.reason === "worn" ? "wear-out" : "respawn";
    case "finish":
      return "finish";
    case "impact":
    case "restart":
      return null;
  }
}

/** A finish that beats (or sets) the stored best. */
export function isNewBest(event: {
  seconds: number;
  previousBest: number | null;
}): boolean {
  return event.previousBest === null || event.seconds < event.previousBest;
}

/**
 * Copy the drive-layer inputs from a racing snapshot into `out` (no
 * allocation); any other phase silences the layer.
 */
export function driveStateFrom(
  snapshot: GameSnapshot,
  out: DriveAudioState,
): DriveAudioState | null {
  if (snapshot.phase !== "racing") {
    return null;
  }
  out.speed = snapshot.speed;
  out.brake = snapshot.brake;
  out.steer = snapshot.steer;
  out.grounded = snapshot.grounded;
  out.surface = snapshot.surface;
  return out;
}

/**
 * Glue between the game/menus and the SoundEngine: unlocks on every
 * gesture (iOS), follows page visibility, maps game events to sounds
 * and persists the volume settings.
 */
export class GameAudio {
  readonly sound = new SoundEngine();
  private readonly drive: DriveAudioState = {
    speed: 0,
    brake: 0,
    steer: 0,
    grounded: true,
    surface: null,
  };
  private newBestTimer = 0;

  constructor(private prefs: AudioPrefs) {
    this.sound.setMusicVolume(prefs.music);
    this.sound.setSfxVolume(prefs.sfx);
  }

  install(win: Window, doc: Document): void {
    const unlock = () => this.sound.unlock();
    // Capture phase: runs before any handler that stops propagation.
    for (const type of [
      "pointerdown",
      "pointerup",
      "touchend",
      "click",
      "keydown",
    ]) {
      win.addEventListener(type, unlock, { capture: true, passive: true });
    }
    doc.addEventListener("visibilitychange", () => {
      if (doc.visibilityState === "hidden") {
        this.sound.suspend();
      } else {
        this.sound.resume();
      }
    });
  }

  get volumes(): AudioPrefs {
    return { ...this.prefs };
  }

  setVolumes(prefs: AudioPrefs): void {
    this.prefs = { ...prefs };
    this.sound.setMusicVolume(prefs.music);
    this.sound.setSfxVolume(prefs.sfx);
    saveAudioPrefs(this.prefs);
  }

  music(theme: MusicTheme): void {
    this.sound.startMusic(theme);
  }

  tap(): void {
    this.sound.play("ui-tap");
  }

  back(): void {
    this.sound.play("ui-back");
  }

  handle(event: GameEvent): void {
    if (event.type === "impact") {
      this.sound.impact(event.strength);
      return;
    }
    const sfx = sfxForEvent(event);
    if (sfx !== null) {
      this.sound.play(sfx);
    }
    if (event.type === "go" || event.type === "restart") {
      window.clearTimeout(this.newBestTimer);
      this.music("race");
    } else if (event.type === "finish") {
      this.music("results");
      if (isNewBest(event)) {
        this.newBestTimer = window.setTimeout(
          () => this.sound.play("new-best"),
          650,
        );
      }
    }
  }

  /** Per rendered frame; null (paused, menus) silences the drive layer. */
  frame(snapshot: GameSnapshot | null): void {
    this.sound.updateDrive(
      snapshot === null ? null : driveStateFrom(snapshot, this.drive),
    );
  }
}

/**
 * Procedural audio for Soap Racer — see SoundEngine for the contract.
 * Everything is synthesized with the Web Audio API; there are no audio
 * asset files.
 */
export { SoundEngine } from "./soundEngine";
export type {
  DriveAudioState,
  DriveSurface,
  MusicTheme,
  SfxEvent,
} from "./types";

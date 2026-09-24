import type { SoapSkin } from "../render/soapVisual";
import { isSkin } from "./progress";

/**
 * Player preferences in localStorage. Every access tolerates blocked
 * storage (Safari private mode): reads fall back to defaults, writes
 * are dropped and the value still applies for the session. The store is
 * injectable so the logic is testable in Node.
 */

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function read(store: StorageLike | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(store: StorageLike | null, key: string, value: string): void {
  try {
    store?.setItem(key, value);
  } catch {
    // Storage full or blocked: the setting still applies this session.
  }
}

const KEYS = {
  music: "soap-racer:music-volume",
  sfx: "soap-racer:sfx-volume",
  skin: "soap-racer:skin",
  hint: "soap-racer:hint-seen",
} as const;

export interface AudioPrefs {
  /** 0..1 */
  music: number;
  /** 0..1 */
  sfx: number;
}

export const DEFAULT_AUDIO: AudioPrefs = { music: 0.6, sfx: 0.9 };

function readVolume(
  store: StorageLike | null,
  key: string,
  fallback: number,
): number {
  const raw = read(store, key);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

export function loadAudioPrefs(
  store: StorageLike | null = defaultStorage(),
): AudioPrefs {
  return {
    music: readVolume(store, KEYS.music, DEFAULT_AUDIO.music),
    sfx: readVolume(store, KEYS.sfx, DEFAULT_AUDIO.sfx),
  };
}

export function saveAudioPrefs(
  prefs: AudioPrefs,
  store: StorageLike | null = defaultStorage(),
): void {
  write(store, KEYS.music, String(prefs.music));
  write(store, KEYS.sfx, String(prefs.sfx));
}

export function loadSkin(
  store: StorageLike | null = defaultStorage(),
): SoapSkin {
  const saved = read(store, KEYS.skin);
  return isSkin(saved) ? saved : "mint";
}

export function saveSkin(
  skin: SoapSkin,
  store: StorageLike | null = defaultStorage(),
): void {
  write(store, KEYS.skin, skin);
}

export function hintSeen(
  store: StorageLike | null = defaultStorage(),
): boolean {
  return read(store, KEYS.hint) === "1";
}

export function markHintSeen(
  store: StorageLike | null = defaultStorage(),
): void {
  write(store, KEYS.hint, "1");
}

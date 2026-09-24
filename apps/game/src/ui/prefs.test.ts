import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUDIO,
  hintSeen,
  loadAudioPrefs,
  loadSkin,
  markHintSeen,
  saveAudioPrefs,
  saveSkin,
  type StorageLike,
} from "./prefs";

class MemoryStorage implements StorageLike {
  readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

const blocked: StorageLike = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
};

describe("audio prefs", () => {
  it("round-trips and clamps volumes", () => {
    const store = new MemoryStorage();
    expect(loadAudioPrefs(store)).toEqual(DEFAULT_AUDIO);
    saveAudioPrefs({ music: 0.25, sfx: 1 }, store);
    expect(loadAudioPrefs(store)).toEqual({ music: 0.25, sfx: 1 });
    store.setItem("soap-racer:music-volume", "7");
    store.setItem("soap-racer:sfx-volume", "loud");
    expect(loadAudioPrefs(store)).toEqual({ music: 1, sfx: DEFAULT_AUDIO.sfx });
  });

  it("falls back to defaults when storage is blocked", () => {
    expect(loadAudioPrefs(blocked)).toEqual(DEFAULT_AUDIO);
    expect(() => saveAudioPrefs({ music: 0, sfx: 0 }, blocked)).not.toThrow();
    expect(loadAudioPrefs(null)).toEqual(DEFAULT_AUDIO);
  });
});

describe("skin pref", () => {
  it("round-trips a known skin and rejects anything else", () => {
    const store = new MemoryStorage();
    expect(loadSkin(store)).toBe("mint");
    saveSkin("lavender", store);
    expect(loadSkin(store)).toBe("lavender");
    store.setItem("soap-racer:skin", "<img onerror=alert(1)>");
    expect(loadSkin(store)).toBe("mint");
    expect(loadSkin(blocked)).toBe("mint");
  });
});

describe("first-run hint flag", () => {
  it("is unseen until marked", () => {
    const store = new MemoryStorage();
    expect(hintSeen(store)).toBe(false);
    markHintSeen(store);
    expect(hintSeen(store)).toBe(true);
    expect(hintSeen(blocked)).toBe(false);
    expect(() => markHintSeen(blocked)).not.toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { SoundEngine } from "./soundEngine";

// Vitest runs in node: there is no window/AudioContext. That is exactly
// the "locked" situation, so the engine must be fully inert and safe.
describe("SoundEngine (locked / no Web Audio)", () => {
  it("constructs without touching audio and reports locked", () => {
    const engine = new SoundEngine();
    expect(engine.unlocked).toBe(false);
  });

  it("every call is a safe no-op before unlock", () => {
    const engine = new SoundEngine();
    expect(() => {
      engine.setSfxVolume(0.5);
      engine.setMusicVolume(2);
      engine.play("pickup");
      engine.impact(1);
      engine.updateDrive({
        speed: 4,
        brake: 1,
        steer: 0,
        grounded: true,
        surface: "wet",
      });
      engine.updateDrive(null);
      engine.startMusic("race");
      engine.stopMusic();
      engine.suspend();
      engine.resume();
    }).not.toThrow();
  });

  it("unlock without Web Audio support degrades silently", () => {
    const engine = new SoundEngine();
    engine.unlock();
    engine.unlock();
    expect(engine.unlocked).toBe(false);
    engine.dispose();
    engine.dispose();
    engine.unlock();
    expect(engine.unlocked).toBe(false);
  });
});

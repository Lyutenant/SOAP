import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { BOT_STYLES, BotDriver, isBotStyle } from "./botDriver";
import { createHeadlessRace, type HeadlessRace } from "./headless";

const testFlat = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "..",
  "tracks",
  "test-flat",
);

let race: HeadlessRace | null = null;
afterEach(() => {
  race?.dispose();
  race = null;
});

/** A sim driven by a BotDriver, with the scripted input as its fallback. */
async function driven(
  simOptions = { skipCountdown: true },
  stuckSeconds?: number,
) {
  race = await createHeadlessRace(testFlat, simOptions);
  const driver = new BotDriver(race.sim, race.plugin, race.track.manifest, {
    fallback: race.input,
    stuckSeconds,
  });
  race.sim.input = driver;
  return { race, driver };
}

describe("BotDriver", () => {
  it("names its styles", () => {
    expect(Object.keys(BOT_STYLES)).toEqual([
      "racer",
      "careful",
      "steady",
      "coast",
    ]);
    expect(isBotStyle("steady")).toBe(true);
    expect(isBotStyle("toString")).toBe(false);
  });

  it("plans a line and drives the sim to the finish as its input source", async () => {
    const { race: r, driver } = await driven();
    expect(driver.plannedLine).toBe(true);
    for (let i = 0; i < 600 && !r.sim.race.finished; i += 1) {
      r.step();
    }
    expect(r.sim.race.finished).toBe(true);
    expect(driver.reached).toBeGreaterThan(9);
  });

  it("keeps hands off through the countdown", async () => {
    const { race: r, driver } = await driven({ skipCountdown: false });
    for (let i = 0; i < 30; i += 1) {
      r.step();
    }
    expect(driver.current).toEqual({ steer: 0, throttle: 0, brake: 0 });
    expect(r.sim.rig.horizontalSpeed()).toBeLessThan(0.05);
  });

  it("passes the player's restart and respawn through, drains boost presses", async () => {
    const { race: r } = await driven();
    r.input.resetQueued = true;
    r.step();
    expect(r.sim.respawns.manual).toBe(1);
    r.input.restartQueued = true;
    r.step();
    expect(r.sim.pending.restart).toBe(true);
    let drained = false;
    const probe = new BotDriver(r.sim, r.plugin, r.track.manifest, {
      racingLine: false,
      fallback: {
        consumeReset: () => false,
        consumeRestart: () => false,
        consumeBoostPress: () => (drained = true),
      },
    });
    expect(probe.consumeBoostPress()).toBe(false);
    expect(drained).toBe(true);
  });

  it("respawns itself when it makes no progress", async () => {
    // Stuck after 0.5 s without progress; hold the soap still to force it.
    const { race: r } = await driven({ skipCountdown: true }, 0.5);
    for (let i = 0; i < 90; i += 1) {
      r.sim.soap.position.set(0, 0.05, 0);
      r.sim.rig.teleport(r.sim.soap.position, r.sim.soap.rotationQuaternion!);
      r.step();
    }
    expect(r.sim.respawns.manual).toBeGreaterThan(0);
  });
});

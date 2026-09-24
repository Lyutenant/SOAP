import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { createHeadlessRace, type HeadlessRace } from "./headless";
import { COUNTDOWN_STEP, MAX_CHARGES, START_CHARGES } from "./raceSim";

/**
 * RaceSim on the real test-flat package in headless Havok: a 12 m flat
 * strip, cp-1 at z 4, finish at z 10, one boost pickup at z 5 on the
 * launch line.
 */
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

function stepUntil(r: HeadlessRace, done: () => boolean, maxSteps = 600) {
  for (let i = 0; i < maxSteps && !done(); i += 1) {
    r.step();
  }
}

describe("RaceSim", () => {
  it("launches, collects the manifest pickup, passes gates and finishes once", async () => {
    const finishes: number[] = [];
    race = await createHeadlessRace(testFlat, {
      skipCountdown: true,
      onFinish: (seconds) => finishes.push(seconds),
    });
    const { sim } = race;
    expect(sim.phase).toBe("racing");
    expect(sim.pickups).toHaveLength(1);
    expect(sim.pickups[0]!.position.z).toBe(5);
    expect(sim.charges).toBe(START_CHARGES);

    stepUntil(race, () => sim.race.finished);
    expect(sim.race.finished).toBe(true);
    expect(sim.phase).toBe("finished");
    expect(sim.pickups[0]!.collected).toBe(true);
    expect(sim.charges).toBe(START_CHARGES + 1);
    expect(sim.pending.pickups).toBe(1);
    expect(sim.pending.checkpoints).toBe(2);
    expect(sim.pending.finish).toBe(true);
    expect(finishes).toHaveLength(1);
    expect(finishes[0]).toBeCloseTo(sim.race.finishSeconds!);
    for (let i = 0; i < 30; i += 1) {
      race.step();
    }
    expect(finishes).toHaveLength(1);
  });

  it("spends one boost charge per press, never during the launch window", async () => {
    race = await createHeadlessRace(testFlat);
    const { sim, input } = race;
    input.current.throttle = 1;
    race.step();
    // Launch still pending: the press is ignored and the charge kept.
    expect(sim.charges).toBe(START_CHARGES);
    input.current.throttle = 0;
    stepUntil(race, () => !sim.rig.launchPending);
    const before = sim.rig.horizontalSpeed();
    input.current.throttle = 1;
    for (let i = 0; i < 10; i += 1) {
      race.step();
    }
    expect(sim.charges).toBe(START_CHARGES - 1);
    expect(sim.pending.boosts).toBe(1);
    expect(sim.rig.horizontalSpeed()).toBeGreaterThan(before + 1.5);
  });

  it("respawns a worn-out bar with a partial bar and refilled charges", async () => {
    race = await createHeadlessRace(testFlat);
    const { sim } = race;
    stepUntil(race, () => sim.race.passedCount >= 1);
    sim.charges = 0;
    sim.consumable.resetMass(0);
    race.step();
    expect(sim.pending.respawn).toBe("worn");
    expect(sim.respawns.worn).toBe(1);
    expect(sim.consumable.massFraction).toBeCloseTo(0.35);
    expect(sim.charges).toBe(START_CHARGES);
    // Back at cp-1's respawn point.
    expect(sim.soap.position.z).toBeCloseTo(4);
  });

  it("counts manual respawns and falls below the fail height", async () => {
    race = await createHeadlessRace(testFlat);
    const { sim, input } = race;
    input.resetQueued = true;
    race.step();
    expect(sim.pending.respawn).toBe("manual");
    expect(sim.respawns.manual).toBe(1);
    stepUntil(race, () => !sim.rig.launchPending);
    sim.soap.position.y = sim.race.failHeight - 1;
    race.step();
    expect(sim.pending.respawn).toBe("fall");
    expect(sim.respawns.fall).toBe(1);
    expect(sim.soap.position.y).toBeGreaterThan(sim.race.failHeight);
  });

  it("restart resets the run, pickups and charges", async () => {
    race = await createHeadlessRace(testFlat);
    const { sim, input } = race;
    stepUntil(race, () => sim.pickups[0]!.collected);
    sim.charges = MAX_CHARGES;
    input.restartQueued = true;
    race.step();
    expect(sim.pending.restart).toBe(true);
    expect(sim.pickups[0]!.collected).toBe(false);
    expect(sim.charges).toBe(START_CHARGES);
    expect(sim.race.passedCount).toBe(0);
    expect(sim.soap.position.z).toBeCloseTo(0);
  });

  it("holds the soap on the grid through the countdown, then GO launches", async () => {
    race = await createHeadlessRace(testFlat, {});
    const { sim } = race;
    expect(sim.phase).toBe("countdown");
    for (let i = 0; i < 60; i += 1) {
      race.step();
    }
    expect(sim.rig.horizontalSpeed()).toBeLessThan(0.05);
    expect(sim.race.elapsedSeconds).toBe(0);
    expect(sim.advanceCountdown(COUNTDOWN_STEP * 3 - 0.01)).toBe(false);
    expect(sim.advanceCountdown(0.02)).toBe(true);
    expect(sim.phase).toBe("racing");
    stepUntil(race, () => sim.rig.horizontalSpeed() > 3, 60);
    expect(sim.rig.horizontalSpeed()).toBeGreaterThan(3);
  });
});

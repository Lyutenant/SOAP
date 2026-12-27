import { describe, expect, it, vi } from "vitest";
import { bars, courses, medal } from "./catalog";
import { Race } from "./race";
import { loadReplay, Tape } from "./replay";
import { drive, REACTION, type Style } from "./standIn";

function solo(track = courses[0]!, style: Style = "steer", lane = 0) {
  const race = new Race(track, 0, "Sport", true);
  const tape = new Tape(race);
  tape.capture();
  const { bar, input } = race.player;
  let slow = 0,
    longest = 0;
  while (!race.player.finish && race.elapsed < 240) {
    if (race.ticks % REACTION === 0) drive(race, style, lane, 36);
    race.step(input);
    tape.capture();
    slow = race.elapsed > 3 && bar.speed < 10 ? slow + 1 : 0;
    longest = Math.max(longest, slow / 60);
  }
  return { race, tape, longest, time: race.player.finish || 240 };
}

describe("driving a bar of soap", () => {
  it.each(courses)("never gets trapped on $title", (track) => {
    for (const style of ["hold W", "steer", "slide"] as const)
      for (const lane of [-2, 0, 2]) {
        const run = solo(track, style, lane);
        expect(run.race.player.finish).toBeGreaterThan(0);
        expect(run.longest).toBeLessThan(1);
      }
  });
  it("isn't faster with Space held down, and needs steering", () => {
    // Ducks only. Held Space also rolls off ramps, which has its own reward.
    const bay = courses[0]!;
    const track = {
      ...bay,
      features: bay.features.filter(
        ([kind]) => kind === "block" || kind === "sweep",
      ),
    };
    const mean = (style: Style) =>
      [-2, -1, 0, 1, 2].reduce(
        (sum, lane) => sum + solo(track, style, lane).time,
        0,
      ) / 5;
    const steer = mean("steer");
    expect(mean("hold Space")).toBeGreaterThan(steer);
    expect(mean("hold W")).toBeGreaterThan(steer * 1.2);
  });
  it("always gives the same run for the same inputs", () => {
    expect(solo(courses[2], "slide").time).toBe(solo(courses[2], "slide").time);
  });
  it("records a ghost that can be replayed after the bar has spun round", () => {
    const { race, tape, time } = solo(courses[0], "spin");
    expect(Math.abs(race.player.bar.yaw)).toBeGreaterThan(3);
    vi.stubGlobal("localStorage", { getItem: () => null });
    try {
      expect(tape.save(false)).toBe("session");
      const ghost = loadReplay(race.track.id, time)!;
      expect(ghost.read(race.ticks - 1)).toBe(true);
      expect(ghost.bar.yaw).toBeCloseTo(race.player.bar.yaw, 0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("medal times", () => {
  it.each(courses)(
    "$title gives a medal for steering, never for holding W",
    (track) => {
      const time = (skin: number, style: Style) => {
        const race = new Race(track, skin, "Sport", true);
        while (!race.player.finish && race.elapsed < 240) {
          if (race.ticks % REACTION === 0) drive(race, style, 0, 36);
          race.step(race.player.input);
        }
        return race.player.finish;
      };
      expect(medal(track, time(0, "steer"))).toBeDefined();
      for (let skin = 0; skin < bars.length; skin++)
        expect(medal(track, time(skin, "hold W"))).toBeUndefined();
    },
  );
});

import { describe, expect, it } from "vitest";
import { racingInput } from "@soap/physics";
import { courses, type Difficulty } from "./catalog";
import { Race } from "./race";
import { drive } from "./standIn";

// Wide limits on scripted drivers. They catch a broken difficulty, while the
// exact feel is left to playtesting. They run dozens of whole races, which takes
// longer than Vitest's usual 5 s on a slow machine.
describe("rivals", { timeout: 30_000 }, () => {
  const place = (
    track: (typeof courses)[number],
    difficulty: Difficulty,
    seed: number,
    steers: boolean,
  ) => {
    const race = new Race(track, 0, difficulty, false, undefined, seed);
    const { input } = race.player;
    input.throttle = 1;
    while (!race.player.finish && race.elapsed < 240) {
      // An unhurried player: five decisions a second and wide bends.
      if (steers && race.ticks % 12 === 0) drive(race, "steer", 0, 17);
      race.step(input);
    }
    expect(race.player.finish).toBeGreaterThan(0);
    return race.position;
  };
  const sweep = (difficulty: Difficulty, steers: boolean) =>
    courses.flatMap((track) =>
      [1, 2, 3].map((seed) => place(track, difficulty, seed, steers)),
    );
  const mean = (places: number[]) =>
    places.reduce((a, b) => a + b, 0) / places.length;

  it("never lets a player win Chill without steering", () => {
    const places = sweep("Chill", false);
    expect(Math.min(...places)).toBeGreaterThan(1);
  });
  it("keeps an unhurried driver in contention and orders the three classes", () => {
    const chill = sweep("Chill", true),
      sport = sweep("Sport", true),
      turbo = sweep("Turbo", true);
    expect(mean(chill)).toBeLessThan(mean(sport));
    expect(mean(sport)).toBeLessThan(mean(turbo));
    expect(mean(chill)).toBeLessThan(3);
    expect(turbo.filter((p) => p < 6).length).toBeGreaterThan(turbo.length / 2);
  });
  it("keeps rivals off the rails, moving and throwing the bar into bends", () => {
    for (const track of courses) {
      const race = new Race(track, 0, "Turbo", false, undefined, 1);
      const rivals = race.field.slice(1);
      const slow = rivals.map(() => 0);
      const input = { ...racingInput(), throttle: 1 };
      let rails = 0;
      while (!race.player.finish && race.elapsed < 240) {
        race.step(input);
        rivals.forEach(({ bar }, i) => {
          if (bar.wallHit) rails++;
          slow[i] = race.elapsed > 5 && bar.speed < 5 ? slow[i]! + 1 : 0;
          expect(slow[i]).toBeLessThan(120);
        });
      }
      expect(rails / rivals.length).toBeLessThanOrEqual(4);
      expect(rivals.some((r) => r.drifts > 0)).toBe(true);
    }
  });
  it("varies rivals by seed and repeats them exactly for the same seed", () => {
    const run = (seed: number) => {
      const race = new Race(courses[1]!, 0, "Sport", false, undefined, seed);
      const input = racingInput();
      input.throttle = 1;
      for (let i = 0; i < 1800; i++) race.step(input);
      return race.field.map((r) => r.bar.distance);
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });
});

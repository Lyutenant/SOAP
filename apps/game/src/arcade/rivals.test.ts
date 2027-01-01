import { describe, expect, it } from "vitest";
import { racingInput } from "@soap/physics";
import { bars, courses, difficulties, type Difficulty } from "./catalog";
import { Race } from "./race";
import { StandIn } from "./standIn";

// Wide limits on scripted players. They catch a broken difficulty, while the
// exact feel is left to playtesting. They run dozens of whole races, which takes
// longer than Vitest's usual 5 s on a slow machine.
describe.each(courses.map((c) => [c.title, c] as const))(
  "rivals on %s",
  { timeout: 60_000 },
  (_, track) => {
    const seeds = [1, 2, 3, 4];
    /** One race. The player's nerve is 1 for an expert, 0.5 for a casual player
     * and 0.3 for a newcomer, or 0 to never touch the controls. Some players look
     * for marks. */
    const run = (
      difficulty: Difficulty,
      nerve: number,
      seed: number,
      skin = 0,
      follows = false,
    ) => {
      const race = new Race(track, skin, difficulty, false, [], seed);
      const { player } = race;
      const rivals = race.field.slice(1);
      const driver = new StandIn(0, nerve, seed);
      const idle = { ...racingInput(), throttle: 1 };
      const slow = rivals.map(() => 0);
      let near = 0,
        towed = 0;
      while (!player.finish && race.elapsed < 400) {
        driver.aim(race, follows);
        race.step(nerve ? driver.drive(race.loop, player.bar) : idle);
        for (const { grid } of rivals)
          if (race.marks.leaders[grid]! >= 0) towed++;
        const close = rivals.some(
          ({ bar, finish }) =>
            !finish && Math.abs(bar.distance - player.bar.distance) < 15,
        );
        if (close) near++;
        for (const [i, { bar, finish }] of rivals.entries()) {
          const stuck = !finish && race.elapsed > 5 && bar.speed < 5;
          slow[i] = stuck ? slow[i]! + 1 : 0;
          if (slow[i]! > 120) throw new Error(`Stuck at ${bar.distance} m`);
        }
      }
      expect(player.finish).toBeGreaterThan(0);
      return {
        place: race.position,
        time: player.finish,
        near: near / race.ticks,
        towed: towed / race.ticks / rivals.length,
        hits: rivals.reduce((sum, r) => sum + r.crashes, 0) / rivals.length,
        throws: rivals.reduce((sum, r) => sum + r.drifts, 0),
        bubbles: rivals.reduce((sum, r) => sum + r.pickups, 0),
      };
    };
    const mean = (values: number[]) =>
      values.reduce((a, b) => a + b, 0) / values.length;
    const done = new Map<string, ReturnType<typeof average>>();
    /** Averages over the seeds. Each pairing races only once. */
    const sweep = (difficulty: Difficulty, nerve: number, follows = false) => {
      const key = `${difficulty} ${nerve} ${follows}`;
      if (!done.has(key)) done.set(key, average(difficulty, nerve, follows));
      return done.get(key)!;
    };
    const average = (
      difficulty: Difficulty,
      nerve: number,
      follows: boolean,
    ) => {
      const runs = seeds.map((seed) =>
        run(difficulty, nerve, seed, 0, follows),
      );
      const over = (key: keyof (typeof runs)[number]) =>
        mean(runs.map((r) => r[key]));
      return {
        place: over("place"),
        time: over("time"),
        near: over("near"),
        towed: over("towed"),
        hits: over("hits"),
        throws: over("throws"),
        bubbles: over("bubbles"),
      };
    };

    it("puts a player last who does nothing, with any soap", () => {
      for (const skin of bars.keys())
        expect(run("Chill", 0, skin, skin).place).toBe(6);
    });
    it("stays near a casual player, and gets harder with each level", () => {
      const [chill, sport, turbo] = difficulties.map((d) => sweep(d, 0.5));
      for (const { near } of [chill!, sport!, turbo!])
        expect(near).toBeGreaterThan(0.4);
      // Four races are too few to tell how far apart the two harder levels are
      // outside the bathroom.
      const apart = track.room === "bathroom" ? 1 : 0;
      expect(chill!.place).toBeLessThan(sport!.place - 1);
      expect(sport!.place).toBeLessThan(turbo!.place - apart);
    });
    it("waits for a newcomer on Chill and still races an expert on Turbo", () => {
      const newcomer = sweep("Chill", 0.3),
        expert = sweep("Turbo", 1);
      expect(newcomer.near).toBeGreaterThan(0.7);
      // Over 36 races it's 3.9 at worst, and four can be off by half a place.
      expect(newcomer.place).toBeLessThan(5);
      expect(expert.near).toBeGreaterThan(0.4);
      expect(expert.place).toBeGreaterThan(2);
      expect(expert.place).toBeLessThan(5);
    });
    it("tells the player when a rival's mark pulls, until the flag", () => {
      const race = new Race(track, 0, "Chill", false, [], 1);
      let towed = 0;
      while (race.elapsed < 20) {
        race.step({ ...racingInput(), throttle: 1 });
        if (race.towed) towed++;
      }
      expect(towed).toBeGreaterThan(60);
      race.player.finish = race.elapsed;
      expect(race.towed).toBe(false);
    });
    it("rewards following marks, for the player and for rivals", () => {
      const steady = sweep("Sport", 0.5),
        follower = sweep("Sport", 0.5, true);
      expect(steady.towed).toBeGreaterThan(0.35);
      expect(follower.time).toBeLessThan(steady.time - 3);
      // The rivals speed up too, so over 36 races it wins only 0.03 to 0.3 of a
      // place. Four races can be off by more than that.
      expect(follower.place).toBeLessThan(steady.place + 1);
    });
    it.each(difficulties)(
      "keeps %s rivals off the rails and moving",
      (level) => {
        const { hits, throws, bubbles } = sweep(level, 0.5);
        expect(hits).toBeLessThanOrEqual(4);
        expect(throws).toBeGreaterThan(1);
        expect(bubbles).toBeGreaterThan(5);
      },
    );
    it("vary by seed, and repeat exactly for the same seed", () => {
      const after = (seed: number) => {
        const race = new Race(track, 0, "Sport", false, undefined, seed);
        for (let i = 0; i < 1800; i++)
          race.step({ ...racingInput(), throttle: 1 });
        return race.field.map((r) => r.bar.distance);
      };
      expect(after(7)).toEqual(after(7));
      expect(after(7)).not.toEqual(after(8));
    });
  },
);

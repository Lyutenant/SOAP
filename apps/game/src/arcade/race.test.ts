import { describe, expect, it, vi } from "vitest";
import { FULL_CHARGE, pose, racingInput, wrap } from "@soap/physics";
import { bars, courses, cups, medal, nextTarget } from "./catalog";
import { Race } from "./race";
import {
  award,
  blankProfile,
  readProfile,
  standings,
  startCup,
} from "./profile";
import { Driver } from "./controls";
import { loadReplay, Replay, Tape, validFrames } from "./replay";

describe("desktop controls", () => {
  it("preserves a very quick boost tap but clears it on blur", () => {
    const driver = new Driver();
    driver.key("ShiftRight", true);
    driver.key("ShiftRight", false);
    expect(driver.read(false).boost).toBe(true);
    expect(driver.read(false).boost).toBe(false);
    driver.key("ShiftLeft", true);
    driver.key("KeyW", true);
    driver.clear();
    expect(driver.read(false)).toEqual(racingInput());
  });
  it("spends once for a held boost and once for a quick second tap between steps", () => {
    const driver = new Driver();
    const race = new Race(courses[0]!, 0, "Sport", true);
    const bar = race.player.bar;
    bar.boosts = 3;
    const tick = () => race.step(driver.read(false));
    driver.key("ShiftLeft", true);
    tick();
    expect(bar.boosts).toBe(2);
    driver.key("ShiftLeft", false);
    driver.pointer(4, 0.5);
    driver.pointer(0, 0.5);
    tick();
    tick();
    expect(bar.boosts).toBe(1);
    driver.pointer(4, 0.5);
    tick();
    for (let i = 0; i < 6; i++) {
      driver.key("ShiftRight", true);
      driver.pointer(4, 0.5);
      tick();
    }
    expect(bar.boosts).toBe(0);
    bar.boosts = 1;
    driver.pointer(0, 0.5);
    driver.key("ShiftRight", true);
    tick();
    expect(bar.boosts).toBe(1);
  });
  it("has a mouse dead zone, keeps keyboard steering priority and supports chords", () => {
    const driver = new Driver();
    driver.pointer(1, 0.512);
    expect(driver.read(false)).toMatchObject({ steer: 0, throttle: 1 });
    driver.pointer(3, 0.8);
    expect(driver.read(false)).toMatchObject({ steer: 1, drift: true });
    driver.key("ArrowLeft", true);
    expect(driver.read(false).steer).toBe(-1);
    driver.clear();
    expect(driver.read(true).throttle).toBe(1);
  });
});

describe("arcade competition", () => {
  it.each(courses)(
    "$title stays on the ribbon for a complete race",
    (track) => {
      const world = new Race(track, 0, "Sport");
      const bar = world.player.bar,
        road = pose();
      const input = racingInput();
      input.throttle = 1;
      let maxOffset = 0,
        forward = true,
        previous = -16;
      // A driver making digital corrections every tenth of a second.
      for (let j = 0; j < 12000 && !world.player.finish; j++) {
        if (j % 6 === 0) {
          const curve = world.loop.sample(
            bar.distance + bar.speed * 0.24,
            road,
          ).bend;
          const target =
            curve * bar.speed * 0.37 +
            4 * curve -
            bar.offset * 0.17 -
            bar.slip * 0.044;
          input.steer = Math.abs(target) > 0.31 ? Math.sign(target) : 0;
          input.boost = !bar.turbo && Math.abs(curve) < 0.02;
          input.drift = Math.abs(curve) > 0.022 && bar.offset * curve < 0.08;
        }
        world.step(input);
        forward &&= bar.distance >= previous;
        previous = bar.distance;
        maxOffset = Math.max(
          maxOffset,
          ...world.field.map((r) => Math.abs(r.bar.offset)),
        );
      }
      expect(maxOffset).toBeLessThan(track.width * 0.5);
      expect(forward).toBe(true);
      expect(world.player.finish).toBeGreaterThan(30);
      expect(world.player.lapTimes).toHaveLength(track.laps);
      expect(world.player.lapTimes.reduce((a, b) => a + b, 0)).toBeCloseTo(
        world.player.finish,
      );
      expect(world.player.drifts).toBeGreaterThan(0);
      expect(new Set(world.order).size).toBe(6);
      // After the flag, even a held key cannot change times.
      const ticks = world.ticks;
      world.step(input);
      expect(world.ticks).toBe(ticks);
      expect(world.order[world.position - 1]).toBe(world.player);
      const place = world.position,
        finish = world.player.finish;
      const events: string[] = [];
      world.onMoment = (e) => events.push(e);
      world.settle();
      expect(world.ticks).toBe(ticks);
      expect(world.position).toBe(place);
      expect(world.player.finish).toBe(finish);
      expect(events).toHaveLength(0);
      const times = world.order.map((r) => r.finish);
      expect(times[0]).toBeGreaterThan(0);
      expect(times).toEqual([...times].sort((a, b) => a - b));
    },
  );
  it.each(courses)(
    "$title has safe control point spacing, bends and slopes",
    (track) => {
      const { loop } = new Race(track, 1, "Chill", true);
      let steepest = 0,
        bend = 0,
        gap = Infinity;
      for (let i = 0; i < loop.length; i += 2) {
        const p = loop.sample(i, pose());
        steepest = Math.max(steepest, Math.abs(p.slope));
        bend = Math.max(bend, Math.abs(p.bend));
        for (let j = i + 36; j <= i + loop.length - 36; j += 3) {
          const q = loop.sample(j, pose());
          gap = Math.min(gap, Math.hypot(p.x - q.x, p.z - q.z));
        }
      }
      expect(gap).toBeGreaterThan(track.width + 6);
      expect(steepest).toBeLessThan(0.27);
      expect(bend * track.width * 0.5).toBeLessThan(0.9);
    },
  );
  it("awards pickups once per lap and prevents resetting to farm them", () => {
    const race = new Race(courses[0]!, 0, "Chill", true);
    const bar = race.player.bar;
    const f = race.features.find((o) => o.kind === "bubble" && o.offset === 0)!;
    bar.distance = f.at;
    race.step(racingInput());
    expect(bar.boosts).toBe(2);
    const at = bar.distance;
    race.resetLine();
    expect(bar.distance).toBe(at);
    race.step(racingInput());
    expect(bar.boosts).toBe(2);
    bar.distance += race.loop.length;
    race.step(racingInput());
    expect(bar.boosts).toBe(3);
  });
  it("climbs the board, launches at the lip and lands a roll without spending boost", () => {
    const world = new Race(courses[0]!, 0, "Sport", true);
    const bar = world.player.bar;
    const ramp = world.features.find((f) => f.kind === "ramp")!;
    bar.distance = ramp.at - 5;
    bar.offset = ramp.offset;
    bar.speed = 27;
    const moments: string[] = [];
    world.onMoment = (e) => moments.push(e);
    const input = { ...racingInput(), throttle: 1, drift: true };
    world.step(input);
    expect(bar.altitude).toBeGreaterThan(0.25);
    expect(bar.flight).toBe(0);
    for (let i = 0; i < 71; i++) world.step(input);
    expect(moments).toContain("jump");
    expect(moments).toContain("trick");
    expect(world.player.tricks).toBe(1);
    expect(bar.boosts).toBeGreaterThanOrEqual(1);
  });
  it("hits the moving obstacle at its visible position but clears it in the air", () => {
    for (const jump of [false, true]) {
      const world = new Race(courses[0]!, 0, "Sport", true);
      const obstacle = world.features.find((f) => f.kind === "sweep")!;
      const bar = world.player.bar;
      bar.speed = 30;
      bar.distance = obstacle.at;
      bar.offset = obstacle.lane(world.elapsed);
      if (jump) bar.flight = 0.5;
      world.step(racingInput());
      expect(bar.spin !== 0).toBe(!jump);
      expect(world.player.crashes).toBe(jump ? 0 : 1);
    }
  });
  it("gives a full boost at release and records a slipstream combo once", () => {
    const race = new Race(courses[0]!, 0, "Sport", true);
    race.player.bar.charge = FULL_CHARGE;
    const moments: string[] = [];
    race.onMoment = (event) => moments.push(event);
    race.step(racingInput());
    race.step(racingInput());
    expect(race.player.drifts).toBe(1);
    expect(moments).toEqual(["super"]);
  });
  it("is deterministic, including opponents and moving targets", () => {
    const run = () => {
      const race = new Race(courses[2]!, 3, "Turbo");
      const input = racingInput();
      input.throttle = 1;
      for (let i = 0; i < 3950; i++) {
        input.steer = Math.sign(Math.sin(i * 0.097));
        input.boost = i % 311 === 0;
        race.step(input);
      }
      return race.order.map((r) => [
        r.grid,
        r.bar.speed,
        wrap(r.bar.distance, race.loop.length),
        r.pickups,
        r.crashes,
      ]);
    };
    expect(run()).toEqual(run());
  });
});
describe("rival balance", () => {
  // Wide limits on scripted drivers. They catch a broken difficulty, while
  // the exact feel is left to playtesting.
  const finish = (
    track: (typeof courses)[number],
    difficulty: "Chill" | "Sport" | "Turbo",
    seed: number,
    steers: boolean,
  ) => {
    const race = new Race(track, 0, difficulty, false, undefined, seed);
    const { bar } = race.player;
    const input = racingInput(),
      road = pose();
    input.throttle = 1;
    while (!race.player.finish && race.elapsed < 240) {
      // An unhurried player: five corrections a second and no racing line.
      if (steers && race.ticks % 12 === 0) {
        const { bend } = race.loop.sample(bar.distance + bar.speed * 0.2, road);
        const target =
          bend * bar.speed * 0.37 - bar.offset * 0.17 - bar.slip * 0.044;
        input.steer = Math.abs(target) > 0.4 ? Math.sign(target) : 0;
        input.drift = Math.abs(bend) > 0.022;
        input.boost = !bar.turbo && Math.abs(bend) < 0.02;
      }
      race.step(input);
    }
    expect(race.player.finish).toBeGreaterThan(0);
    return race.position;
  };
  const sweep = (difficulty: "Chill" | "Sport" | "Turbo", steers: boolean) =>
    courses.flatMap((track) =>
      [1, 2, 3].map((seed) => finish(track, difficulty, seed, steers)),
    );
  const mean = (places: number[]) =>
    places.reduce((a, b) => a + b, 0) / places.length;

  it("never lets a player win Chill without steering", () => {
    expect(Math.min(...sweep("Chill", false))).toBeGreaterThan(1);
  });
  it("keeps an unhurried driver in contention and orders the three classes", () => {
    const chill = sweep("Chill", true),
      sport = sweep("Sport", true),
      turbo = sweep("Turbo", true);
    expect(mean(chill)).toBeLessThan(mean(sport));
    expect(mean(sport)).toBeLessThan(mean(turbo));
    expect(mean(chill)).toBeLessThan(2.5);
    expect(turbo.filter((place) => place < 6).length).toBeGreaterThan(
      turbo.length / 2,
    );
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
describe("profile, championship and ghost", () => {
  it("recovers known preferences without accepting unknown tracks or impossible unlocks", () => {
    const p = readProfile({
      options: { wide: true, music: 95, effects: "text" },
      skin: 7,
      records: { "desk-derby": -2 },
      trials: { "toybox-twist": 91, unknown: 12 },
      drifts: -34,
      tour: { cup: 3 },
    });
    expect(p.skin).toBe(0);
    expect(p.options.music).toBe(1);
    expect(p.options.camera).toBe("Wide");
    expect(
      readProfile({ options: { camera: "Soap cam" } }).options.camera,
    ).toBe("Soap cam");
    expect(readProfile({ options: { camera: 77 } }).options.camera).toBe(
      "Chase",
    );
    expect(p.options.effects).toBe(blankProfile().options.effects);
    expect(p.records).toEqual({});
    expect(p.trials).toEqual({ "toybox-twist": 91 });
    expect(p.tour).toBeNull();
    expect(p.drifts).toBe(0);
  });
  it("takes the system motion preference until a game preference is saved", () => {
    expect(readProfile(null, true).options.calm).toBe(true);
    expect(readProfile({ options: { calm: false } }, true).options.calm).toBe(
      false,
    );
    expect(readProfile({ options: { calm: true } }, false).options.calm).toBe(
      true,
    );
  });
  it("tracks best placing by rival difficulty and ignores invalid placements", () => {
    const p = readProfile({
      placings: {
        Chill: { unknown: 1, "desk-derby": 0, "Bubble Bay": 1 },
        Turbo: { "bubble-bay": 19 },
        Other: { "bubble-bay": 1 },
      },
    });
    expect(p.placings).toEqual({ Chill: {}, Sport: {}, Turbo: {} });
    const track = courses[0]!;
    const first = new Race(track, 0, "Chill");
    first.order.splice(0, 6, ...first.field);
    first.player.finish = 54;
    award(p, first, null);
    const second = new Race(track, 0, "Sport");
    second.player.finish = 48;
    second.order.splice(
      0,
      6,
      second.field[2]!,
      second.player,
      second.field[1]!,
      ...second.field.slice(3),
    );
    award(p, second, null);
    const third = new Race(track, 0, "Chill");
    third.player.finish = 61;
    award(p, third, null);
    expect(readProfile(p).placings).toEqual({
      Chill: { [track.id]: 1 },
      Sport: { [track.id]: 2 },
      Turbo: {},
    });
    expect(p.records[track.id]).toBe(48);
  });
  it("drops inconsistent cup standings without losing other records", () => {
    const p = blankProfile();
    const tour = startCup(p, cups[1]!);
    const records = { "spin-city": 117 };
    tour.round = 1;
    tour.scores = [12, 9, 7, 5, 3, 1];
    expect(readProfile({ tour, records }).tour).toEqual(tour);
    tour.scores[3] = 12;
    expect(readProfile({ tour, records })).toMatchObject({
      tour: null,
      records,
    });
    tour.round = 2;
    tour.scores = [13, 12, 12, 12, 12, 13];
    expect(readProfile({ tour }).tour).toEqual(tour);
    tour.order = [0, 0, 2, 3, 4, 5];
    expect(readProfile({ tour }).tour).toBeNull();
  });
  it("restores each completed round and counts a championship only after the third race", () => {
    let p = blankProfile();
    for (const cup of cups) {
      for (const [i, track] of cup.tracks.entries()) {
        const race = new Race(track, p.skin, "Sport");
        const tour = p.tour ?? startCup(p, cup);
        race.order.splice(0, 6, ...race.field);
        race.player.finish = 71;
        award(p, race, tour);
        p = readProfile(JSON.parse(JSON.stringify(p)));
        expect(standings(tour)[0]).toBe(0);
        if (i < 2) {
          expect(p.tour?.round).toBe(i + 1);
          expect(p.medals[cup.name]).toBeUndefined();
          expect(p.tour?.scores[0]).toBe(12 * (i + 1));
        } else {
          expect(p.medals[cup.name]).toBe(1);
          expect(p.placings.Sport[cup.name]).toBe(1);
          expect(p.placings.Chill[cup.name]).toBeUndefined();
          expect(p.tour).toBeNull();
        }
      }
    }
    expect(bars.at(-1)!.unlocked(p)).toBe(true);
  });
  it.each(courses)("keeps the $title medal boundaries inclusive", (track) => {
    const [gold, silver, bronze] = track.targets;
    expect(medal(track, bronze + 0.001)).toBeUndefined();
    expect(nextTarget(track)).toContain("Bronze");
    expect(medal(track, bronze)).toBe("Bronze");
    expect(medal(track, silver)).toBe("Silver");
    expect(nextTarget(track, silver)).toContain("Gold");
    expect(medal(track, gold)).toBe("Gold");
    expect(nextTarget(track, gold)).toBe("");
  });
  it("preserves the faster trial, with no wins or race records from solo runs", () => {
    const p = blankProfile();
    const world = new Race(courses[0]!, 1, "Sport", true);
    world.player.finish = 90;
    expect(award(p, world, null).best).toBe(true);
    world.player.finish = 91;
    expect(award(p, world, null).best).toBe(false);
    expect(p.trials[world.track.id]).toBe(90);
    expect(p.records).toEqual({});
    expect(p.placings.Sport).toEqual({});
    expect(p.wins).toBe(0);
  });
  it("rejects oversized ghost moves, non-monotonic distance, and broken poses", () => {
    const good = [-1600, 0, 0, 0, -1399, 324, 44, 93];
    expect(validFrames(good, 0.12)).toBe(true);
    expect(validFrames(good, 22)).toBe(false);
    for (const [channel, value] of [
      [4, -1601],
      [4, 0],
      [5, 5000],
      [6, 200],
      [7, -1],
      [7, 120],
      [6, "zero"],
    ] as const) {
      const broken: unknown[] = [...good];
      broken[channel] = value;
      expect(validFrames(broken, 0.13)).toBe(false);
    }
  });
  it("finds the ghost split by distance, independently of render time", () => {
    const ghost = new Replay([
      -1600, 0, 0, 0, -1500, 0, 0, 0, -1100, 0, 0, 0, -800, 0, 0, 0,
    ]);
    expect(ghost.timeAt(-16)).toBe(0);
    expect(ghost.timeAt(-13)).toBeCloseTo(0.15);
    expect(ghost.timeAt(-8.75)).toBeCloseTo(0.275);
    expect(ghost.timeAt(0)).toBeCloseTo(0.3);
  });
  it("uses the measured crossing for the short last replay interval", () => {
    const ghost = new Replay(
      [-1600, 0, 0, 0, -1400, 0, 0, 0, -1300, 20, 10, 0],
      0.15,
      1,
    );
    expect(ghost.timeAt(-14)).toBeCloseTo(0.1);
    expect(ghost.timeAt(-13.5)).toBeCloseTo(0.125);
    expect(ghost.timeAt(-12)).toBeCloseTo(0.15);
    expect(ghost.read(7.5)).toBe(true);
    expect(ghost.bar.distance).toBeCloseTo(-13.5);
    expect(ghost.read(9)).toBe(false);
    expect(ghost.skin).toBe(1);
  });
  it("keeps the matching ghost in this tab on a blocked profile or a full disk", () => {
    const race = new Race(courses[0]!, 1, "Sport", true);
    const input = racingInput();
    input.throttle = 1;
    const tape = new Tape(race);
    tape.capture();
    while (!race.player.finish && race.elapsed < 180) {
      race.step(input);
      tape.capture();
    }
    const time = race.player.finish;
    const id = race.track.id;
    expect(time).toBeGreaterThan(0);
    const write = vi.fn<() => void>().mockImplementationOnce(() => {
      throw new Error("Storage quota");
    });
    const read = vi.fn<() => string | null>().mockReturnValue(null);
    vi.stubGlobal("localStorage", { setItem: write, getItem: read });
    try {
      expect(tape.save(false)).toBe("session");
      expect(write).not.toHaveBeenCalled();
      expect(loadReplay(id, time)?.skin).toBe(1);
      expect(tape.save(true)).toBe("session");
      expect(write).toHaveBeenCalledOnce();
      expect(loadReplay(id, time)?.read(10)).toBe(true);
      expect(loadReplay(id, time + 1)).toBeNull();
      // A newer stored time from another tab must still find its own tape.
      read.mockReturnValueOnce(
        JSON.stringify({
          time: 0.1,
          skin: 0,
          frames: [-1600, 0, 0, 0, -1450, 0, 0, 0],
        }),
      );
      expect(loadReplay(id, 0.1)?.skin).toBe(0);
      expect(loadReplay(id, time)?.skin).toBe(1);
      // A later successful save clears the memory fallback.
      expect(tape.save(true)).toBe("saved");
      expect(loadReplay(id, time)).toBeNull();
      race.player.finish = 361;
      expect(tape.save(true)).toBe("too-long");
      expect(write).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("keeps a ghost on the ramp before crossing the takeoff point", () => {
    const ghost = new Replay([
      -1600, 0, 0, 0, -1300, 0, 0, 89, -1000, 0, 0, 79,
    ]);
    ghost.read(1);
    expect(ghost.bar.flight).toBe(0);
    expect(ghost.bar.altitude).toBeLessThan(1);
    ghost.read(4);
    expect(ghost.bar.flight).toBeCloseTo(0.92333);
    expect(ghost.bar.altitude).toBeGreaterThan(0.93);
  });
  it("interpolates recorded ghost poses and stops exactly at the end", () => {
    const ghost = new Replay([0, -120, 20, 45, 200, 120, 0, 35]);
    expect(ghost.read(3)).toBe(true);
    expect(ghost.bar.distance).toBe(1);
    expect(ghost.bar.offset).toBe(0);
    expect(ghost.bar.yaw).toBe(0.1);
    expect(ghost.bar.flight).toBe(0.4);
    expect(ghost.read(6)).toBe(false);
  });
});

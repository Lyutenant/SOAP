import { describe, expect, it, vi } from "vitest";
import type { Circuit } from "@soap/track-schema";
import { RAMP_HEIGHT, racingInput, wrap } from "@soap/physics";
import { courses, medal, nextTarget } from "./catalog";
import { BALL, Race, ROW, type Obstacle } from "./race";
import { StandIn } from "./standIn";
import { award, blankProfile, readProfile } from "./profile";
import { Driver } from "./controls";
import { loadReplay, Replay, Tape, validFrames } from "./replay";

/** What the bar gets while nobody touches anything, while it brakes, and while
 * it also steers. */
const GO = { ...racingInput(), throttle: 1 };
const BRAKE = racingInput();
const THROW = { ...BRAKE, steer: 1, drift: true };
/** The bar on the road, over a gap and off a ramp. */
const ROAD = { gap: false, flight: 0 };
const GAP = { gap: true, flight: 0 };
const RAMP = { gap: false, flight: 0.5 };
type Press = (driver: Driver, down: boolean) => void;
const brakes: [string, Press][] = [
  ...["Space", "KeyS", "ArrowDown"].map((code): [string, Press] => [
    code,
    (driver, down) => driver.key(code, down),
  ]),
  ["the right button", (driver, down) => driver.pointer(down ? 2 : 0, 0.5)],
  [
    "a thumb",
    (driver, down) => (down ? driver.press(1, "brake") : driver.lift(1)),
  ],
];

describe("desktop controls", () => {
  it("preserves a very quick boost tap but clears it on blur", () => {
    const driver = new Driver();
    driver.key("ShiftRight", true);
    driver.key("ShiftRight", false);
    expect(driver.read(ROAD).boost).toBe(true);
    expect(driver.read(ROAD).boost).toBe(false);
    driver.key("ShiftLeft", true);
    driver.key("Space", true);
    driver.key("KeyA", true);
    driver.clear();
    expect(driver.read(ROAD)).toEqual(GO);
  });
  it("spends once for a held boost and once for a quick second tap between steps", () => {
    const driver = new Driver();
    const race = new Race(courses[0]!, 0, "Sport", true);
    const bar = race.player.bar;
    bar.boosts = 3;
    const tick = () => race.step(driver.read(ROAD));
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
    expect(driver.read(ROAD)).toEqual(GO);
    driver.pointer(3, 0.8);
    expect(driver.read(ROAD)).toEqual(THROW);
    driver.key("ArrowLeft", true);
    expect(driver.read(ROAD).steer).toBe(-1);
    // A pointer that's only near the middle doesn't throw the bar.
    driver.key("ArrowLeft", false);
    driver.pointer(3, 0.55);
    const near = driver.read(ROAD);
    expect(near.steer).toBeGreaterThan(0.1);
    expect(near).toMatchObject({ throttle: 0, drift: false });
    // Without the left button the mouse doesn't steer.
    driver.pointer(2, 0.8);
    expect(driver.read(ROAD)).toEqual(BRAKE);
  });
  it("accelerates by itself, whatever W and the left button do", () => {
    const driver = new Driver();
    expect(driver.read(ROAD)).toEqual(GO);
    driver.key("KeyW", true);
    driver.key("ArrowUp", true);
    expect(driver.read(ROAD)).toEqual(GO);
    driver.key("KeyW", false);
    driver.key("ArrowUp", false);
    expect(driver.read(ROAD)).toEqual(GO);
    driver.pointer(1, 0.5);
    expect(driver.read(ROAD)).toEqual(GO);
    driver.pointer(0, 0.5);
    expect(driver.read(ROAD)).toEqual(GO);
  });
  describe.each(brakes)("braking with %s", (_, press) => {
    it("stops accelerating until it's let go, and throws the bar while it steers", () => {
      const driver = new Driver();
      driver.go();
      press(driver, true);
      expect(driver.read(ROAD)).toEqual(BRAKE);
      driver.key("KeyD", true);
      expect(driver.read(ROAD)).toEqual(THROW);
      driver.key("KeyD", false);
      expect(driver.read(ROAD)).toEqual(BRAKE);
      press(driver, false);
      expect(driver.read(ROAD)).toEqual(GO);
    });
    it.each([GAP, RAMP])(
      "rolls in the air, and brakes after the landing only when pressed again (%o)",
      (air) => {
        const driver = new Driver();
        press(driver, true);
        expect(driver.read(ROAD)).toEqual(BRAKE);
        expect(driver).toMatchObject({ braking: true, spent: false });
        expect(driver.read(air)).toEqual({ ...GO, drift: true });
        for (let i = 0; i < 30; i++) {
          // A held key repeats, and a held button reports every move.
          press(driver, true);
          expect(driver.read(ROAD)).toEqual(GO);
          expect(driver).toMatchObject({ braking: false, spent: true });
        }
        // Too quick for a step in between.
        press(driver, false);
        press(driver, true);
        expect(driver.read(ROAD)).toEqual(BRAKE);
      },
    );
    it("doesn't hold the bar back at the start", () => {
      const driver = new Driver();
      press(driver, true);
      driver.go();
      expect(driver.read(ROAD)).toEqual(GO);
      press(driver, false);
      press(driver, true);
      expect(driver.read(ROAD)).toEqual(BRAKE);
    });
  });
  it("counts a second brake as the same press", () => {
    const driver = new Driver();
    driver.key("Space", true);
    driver.read(GAP);
    driver.key("KeyS", true);
    expect(driver.read(ROAD)).toEqual(GO);
    driver.key("Space", false);
    expect(driver.read(ROAD)).toEqual(GO);
    driver.key("KeyS", false);
    driver.key("Space", true);
    expect(driver.read(ROAD)).toEqual(BRAKE);
  });
  it("knows whether the player drives with the mouse", () => {
    const driver = new Driver();
    expect(driver.byMouse).toBe(false);
    // Moving it isn't enough.
    driver.pointer(0, 0.3);
    expect(driver.byMouse).toBe(false);
    driver.pointer(1, 0.3);
    driver.pointer(0, 0.3);
    expect(driver.byMouse).toBe(true);
    driver.key("KeyA", false);
    expect(driver.byMouse).toBe(true);
    driver.key("KeyA", true);
    expect(driver.byMouse).toBe(false);
    // The repeats of a key that's still held say nothing new.
    driver.pointer(1, 0.3);
    driver.key("KeyA", true);
    expect(driver.byMouse).toBe(true);
  });
});

describe("a finger on the screen", () => {
  it("steers for as long as it holds a side", () => {
    const driver = new Driver();
    driver.press(1, "left");
    expect(driver.read(ROAD)).toEqual({ ...GO, steer: -1 });
    expect(driver.way).toBe(-1);
    // Over to the other side.
    driver.slide(1, "right");
    expect(driver.read(ROAD)).toEqual({ ...GO, steer: 1 });
    driver.lift(1);
    expect(driver.read(ROAD)).toEqual(GO);
  });
  it("only brakes at the bottom, unless it slides there from a side", () => {
    const driver = new Driver();
    driver.press(1, "brake");
    expect(driver.read(ROAD)).toEqual(BRAKE);
    driver.slide(1, "right");
    expect(driver.read(ROAD)).toEqual({ ...GO, steer: 1 });
    driver.slide(1, "brake");
    expect(driver.read(ROAD)).toEqual(THROW);
    driver.slide(1, "left");
    expect(driver.read(ROAD)).toEqual({ ...GO, steer: -1 });
  });
  it("lets another finger steer once it slid to the brake", () => {
    const driver = new Driver();
    driver.press(1, "right");
    driver.slide(1, "brake");
    driver.press(2, "left");
    expect(driver.read(ROAD)).toEqual({ ...THROW, steer: -1 });
  });
  it("steers while others brake and boost, until each one lifts", () => {
    const driver = new Driver();
    driver.press(1, "right");
    driver.press(2, "brake");
    driver.press(3, "boost");
    expect(driver.read(ROAD)).toEqual({ ...THROW, boost: true });
    expect(driver.read(ROAD)).toEqual(THROW);
    // Another finger on the brake changes nothing, and neither does the mouse.
    driver.press(4, "brake");
    driver.pointer(0, 0.1);
    driver.lift(2);
    expect(driver.read(ROAD)).toEqual(THROW);
    driver.lift(1);
    expect(driver.read(ROAD)).toEqual(BRAKE);
    driver.lift(4);
    expect(driver.read(ROAD)).toEqual(GO);
  });
  it("goes straight with both sides held, like the keys", () => {
    const driver = new Driver();
    driver.press(1, "right");
    driver.press(2, "left");
    expect(driver.read(ROAD)).toEqual(GO);
    driver.lift(1);
    expect(driver.read(ROAD).steer).toBe(-1);
    driver.key("KeyD", true);
    expect(driver.read(ROAD).steer).toBe(0);
  });
  it("spends a boost for each tap, but not for sliding over the button", () => {
    const driver = new Driver();
    for (let i = 0; i < 2; i++) {
      driver.press(1, "boost");
      driver.slide(1, "left");
      expect(driver.way).toBe(0);
      driver.lift(1);
      expect(driver.read(ROAD)).toEqual({ ...GO, boost: true });
      expect(driver.read(ROAD)).toEqual(GO);
    }
    driver.press(1, "right");
    driver.slide(1, "boost");
    expect(driver.read(ROAD)).toEqual({ ...GO, steer: 1 });
  });
  it("has to land again after a pause", () => {
    const driver = new Driver();
    driver.press(1, "right");
    driver.press(2, "brake");
    driver.clear();
    driver.slide(1, "left");
    expect(driver.read(ROAD)).toEqual(GO);
    driver.lift(1);
    driver.press(1, "left");
    expect(driver.read(ROAD)).toEqual({ ...GO, steer: -1 });
  });
});

describe("the brake on the road", () => {
  /** A bar at speed on a flat part of The Plunge, with one hand on the keys. */
  function drive(...hands: [keys: string[], seconds: number][]) {
    const race = new Race(courses[0]!, 0, "Sport", true);
    const { bar } = race.player;
    const driver = new Driver();
    Object.assign(bar, { distance: 1000, along: 50 });
    let widest = 0;
    for (const [keys, seconds] of hands) {
      for (const key of keys) driver.key(key, true);
      for (let i = 0; i < seconds * 60; i++) {
        race.step(driver.read(bar));
        widest = Math.max(widest, bar.broadside);
      }
      for (const key of keys) driver.key(key, false);
    }
    const { speed, broadside } = bar;
    return { speed, broadside, widest, hits: race.player.crashes };
  }
  it("slows the bar down, and more while steering into a bend", () => {
    const off = drive([[], 0.5]),
      brake = drive([["Space"], 0.5]),
      turn = drive([["KeyA"], 0.5]),
      both = drive([["KeyA", "Space"], 0.5]);
    expect(off.speed).toBeGreaterThan(50);
    expect(brake.speed).toBeLessThan(off.speed - 8);
    expect(brake.widest).toBeLessThan(0.1);
    expect(both.speed).toBeLessThan(turn.speed - 5);
    expect(both.speed).toBeLessThan(brake.speed);
    expect(both.widest).toBeGreaterThan(turn.widest + 0.1);
    expect(both.hits).toBe(0);
  });
  it("lets the bar straighten up when it brakes after a bend", () => {
    const { widest, broadside, hits } = drive(
      [["KeyA"], 0.3],
      [["Space"], 0.6],
    );
    expect(widest).toBeGreaterThan(0.3);
    expect(broadside).toBeLessThan(0.15);
    expect(hits).toBe(0);
  });
});

describe("arcade competition", () => {
  it.each(courses)("keeps everyone on $title for a whole race", (track) => {
    const world = new Race(track, 0, "Sport");
    const { bar } = world.player;
    // Not an expert, who may never have to throw the bar.
    const driver = new StandIn(0, 0.5);
    let maxOffset = 0,
      forward = true,
      previous = -16;
    while (!world.player.finish && world.elapsed < 400) {
      driver.aim(world);
      world.step(driver.drive(world.loop, bar));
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
    world.step({ ...racingInput(), throttle: 1 });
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
  });
  it("awards pickups once per lap and prevents resetting to farm them", () => {
    const race = new Race(courses[0]!, 0, "Chill", true);
    const bar = race.player.bar;
    const f = race.features.find((o) => o.kind === "bubble")!;
    bar.distance = f.at;
    bar.offset = f.offset;
    race.step(racingInput());
    expect(bar.boosts).toBe(2);
    const at = bar.distance;
    race.resetLine();
    expect(bar.distance).toBe(at);
    bar.offset = f.offset;
    race.step(racingInput());
    expect(bar.boosts).toBe(2);
    bar.distance += race.loop.length;
    race.step(racingInput());
    expect(bar.boosts).toBe(3);
  });
  it("lifts a bar that takes the board from the side bit by bit", () => {
    const race = new Race(courses.at(-1)!, 0, "Chill", true);
    const { bar } = race.player;
    const ramp = race.features.find((f) => f.kind === "ramp")!;
    const edge = ramp.halfWidth + 0.74;
    Object.assign(bar, { distance: ramp.at - 12, offset: edge + 1, along: 20 });
    let highest = 0;
    while (bar.distance < ramp.at - 2) {
      const { altitude } = bar;
      // Onto the board from beside it, and off it again.
      bar.offset = edge + (bar.distance < ramp.at - 5 ? -0.1 : 1);
      race.step(racingInput());
      expect(Math.abs(bar.altitude - altitude)).toBeLessThan(0.31);
      highest = Math.max(highest, bar.altitude);
    }
    expect(highest).toBeGreaterThan(1);
    expect(bar.altitude).toBe(0);
  });
  it.each([6, 3, 0.5])(
    "throws nobody into the air who reaches the board %s m before its place",
    (gap) => {
      const race = new Race(courses.at(-1)!, 0, "Chill", true);
      const { bar } = race.player;
      const ramp = race.features.find((f) => f.kind === "ramp")!;
      const edge = ramp.halfWidth + 0.74;
      Object.assign(bar, { distance: ramp.at - 12, along: 45 });
      while (bar.distance < ramp.at + 10) {
        const { altitude } = bar;
        bar.offset = edge + (bar.distance < ramp.at - gap ? 1 : -0.5);
        race.step(racingInput());
        expect(Math.abs(bar.altitude - altitude)).toBeLessThan(0.31);
      }
    },
  );
  it("climbs the board, launches at the lip and lands a roll without spending boost", () => {
    // The bathroom has no ramp, so put one on the first level straight.
    const { features } = courses[0]!;
    const [, at] = features.find(([kind]) => kind === "pad")!;
    const track = { ...courses[0]!, features: [["ramp", at, 0] as const] };
    const world = new Race(track as unknown as Circuit, 0, "Sport", true);
    const bar = world.player.bar;
    const [ramp] = world.features as [Obstacle];
    bar.distance = ramp.at - 5;
    bar.offset = ramp.offset;
    bar.along = 27;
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
      bar.along = 30;
      bar.distance = obstacle.at;
      bar.offset = obstacle.lane(world.elapsed);
      if (jump) bar.flight = 0.5;
      world.step(racingInput());
      expect(bar.turning !== 0).toBe(!jump);
      expect(world.player.crashes).toBe(jump ? 0 : 1);
    }
  });
  it("lets a bar past a row of balls, and between them and the one that's out", () => {
    const { features } = courses[0]!;
    const [, at] = features.find(([kind]) => kind === "pad")!;
    const track = {
      ...courses[0]!,
      room: "office",
      features: [["sweep", at, 0]],
    } as unknown as Circuit;
    const race = new Race(track, 0, "Sport", true);
    const [cradle] = race.features as [Obstacle];
    const row = (ROW * BALL) / 2;
    const seen = new Set<number>();
    for (let i = 0; i < 240; i++) {
      race.step(racingInput());
      const { offset, home } = cradle;
      const side = Math.sign(offset - home);
      // How far the ball at one end is from its place beside the others.
      const out = 2 * Math.abs(offset - home);
      const hit = (lane: number) => cradle.blocks(lane);
      expect(hit(home)).toBe(true);
      expect(hit(home - side * (row - 0.1))).toBe(true);
      expect(hit(home - side * (row + 0.8))).toBe(false);
      expect(hit(home + side * (row - BALL / 2 + out))).toBe(true);
      expect(hit(home + side * (row + out + 0.8))).toBe(false);
      expect(cradle.push(home - side * row)).toBe(-side);
      if (out < 2) continue;
      expect(hit(home + side * (row - BALL + out / 2))).toBe(false);
      // Whoever clips the ball from the gap isn't knocked through it.
      const ball = home + side * (row - BALL / 2 + out);
      expect(cradle.push(ball - side * 0.3)).toBe(-side);
      expect(cradle.push(ball + side * 0.3)).toBe(side);
      seen.add(side);
    }
    expect([...seen].sort()).toEqual([-1, 1]);
  });
  it("is deterministic, including opponents and moving targets", () => {
    const run = () => {
      const race = new Race(courses[0]!, 3, "Turbo");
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
describe("profile and ghost", () => {
  it("recovers known preferences without accepting unknown tracks or impossible unlocks", () => {
    const p = readProfile({
      options: { wide: true, music: 95, effects: "text" },
      skin: 7,
      records: { "the-plunge": -2 },
      trials: { "the-plunge": 191, unknown: 12 },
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
    expect(p.trials).toEqual({ "the-plunge": 191 });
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
        Chill: { unknown: 1, "the-plunge": 0, "The Plunge": 1 },
        Turbo: { "the-plunge": 19 },
        Other: { "the-plunge": 1 },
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
      [6, 2e6],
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
    while (!race.player.finish && race.elapsed < 400) {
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
  it("records a ghost that can be replayed after the bar has spun round", () => {
    const race = new Race(courses[0]!, 0, "Sport", true);
    const { bar } = race.player;
    const driver = new StandIn();
    const tape = new Tape(race);
    tape.capture();
    const spin = { ...racingInput(), throttle: 1, steer: 1, drift: true };
    while (!race.player.finish && race.elapsed < 400) {
      const spun = Math.abs(bar.yaw) > 3;
      race.step(spun ? driver.drive(race.loop, bar) : spin);
      tape.capture();
    }
    expect(Math.abs(bar.yaw)).toBeGreaterThan(3);
    vi.stubGlobal("localStorage", { getItem: () => null });
    try {
      expect(tape.save(false)).toBe("session");
      const ghost = loadReplay(race.track.id, race.player.finish)!;
      expect(ghost.read(race.ticks - 1)).toBe(true);
      expect(ghost.bar.yaw).toBeCloseTo(bar.yaw, 0);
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
    ghost.read(4);
    expect(ghost.bar.flight).toBeCloseTo(0.92333);
    expect(ghost.bar.altitude).toBeGreaterThan(RAMP_HEIGHT);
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

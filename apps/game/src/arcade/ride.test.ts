import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  frame,
  LEAP_SPEED,
  racingInput,
  Soap,
  type RacingInput,
  type Vector,
} from "@soap/physics";
import { plans } from "../art/plans";
import { bars, courses, medal } from "./catalog";
import { Race, type Obstacle } from "./race";
import { loadReplay, Tape } from "./replay";
import { StandIn } from "./standIn";

const input = (change: Partial<RacingInput> = {}): RacingInput => ({
  ...racingInput(),
  ...change,
});
/** What the bar gets while nobody touches the controls. */
const GO = input({ throttle: 1 });
/** 50 km/h, the speed that counts as moving again. */
const MOVING = 50 / 3.6;
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const gap = (a: Vector, b: Vector) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** What each circuit has, so that nothing gets lost by accident. */
interface Layout {
  /** Spiral ramps, and times that the road crosses itself from above. A long
   * crossing counts more than once. */
  spirals: number;
  crossings: number;
  /** How many of each thing are on its road. */
  things: Record<Obstacle["kind"], number>;
  /** The control point in the middle of a turn that leans right, and a place in
   * a flat bend to the left where a bar can slide. */
  leans: number;
  bend: number;
}
const layouts: Record<string, Layout> = {
  "the-plunge": {
    spirals: 3,
    crossings: 60,
    things: { bubble: 12, pad: 4, sticky: 4, block: 4, sweep: 1, ramp: 0 },
    leans: 82,
    bend: 1000,
  },
  "boiling-point": {
    spirals: 1,
    crossings: 40,
    things: { bubble: 12, pad: 4, sticky: 3, block: 0, sweep: 5, ramp: 1 },
    leans: 107,
    bend: 500,
  },
  "paper-jam": {
    spirals: 1,
    crossings: 40,
    things: { bubble: 12, pad: 4, sticky: 4, block: 0, sweep: 3, ramp: 1 },
    leans: 76,
    bend: 700,
  },
};

describe.each(courses.map((c) => [c.title, c] as const))("%s", (_, track) => {
  const layout = layouts[track.id]!;
  const { low, high } = plans[track.room].light;
  const start = (skin = 0) => new Race(track, skin, "Sport", true);
  const { loop: ride, player } = start();
  const { path, width, jets, leaps } = ride;
  const { handling } = player.bar;

  /** One bar anywhere on the road, without a race. */
  class Drive {
    readonly soap = new Soap(handling);
    time = 0;
    hits = 0;
    constructor(place: Partial<Soap>) {
      Object.assign(this.soap, place);
    }
    step(keys: RacingInput) {
      ride.step(this.soap, keys);
      this.time += 1 / 60;
      if (this.soap.wallHit) this.hits++;
    }
  }
  function finish(race: Race, keys: () => RacingInput, tape?: Tape) {
    tape?.capture();
    while (!race.player.finish && race.elapsed < 400) {
      race.step(keys());
      tape?.capture();
    }
    return race;
  }
  function scripted(lane: number, wait: number, tape = false) {
    const race = start();
    const driver = new StandIn(lane, undefined, wait);
    const recorder = tape ? new Tape(race) : undefined;
    const keys = () => {
      driver.aim(race);
      return driver.drive(race.loop, race.player.bar);
    };
    finish(race, keys, recorder);
    return { race, recorder, time: race.player.finish };
  }
  const hold = finish(start(), () => GO).player;

  describe("the layout", () => {
    it("is about four kilometres long", () => {
      expect(path.length).toBeGreaterThan(3900);
      expect(path.length).toBeLessThan(4096);
    });
    it("stays inside the room, including the edges of banked turns", () => {
      for (let d = 0; d < path.length; d += 0.5)
        for (const side of [-1, 1]) {
          const { at } = path.sample(d, frame(), side * (width / 2 + 0.55));
          for (let j = 0; j < 3; j++) {
            expect(at[j]).toBeGreaterThan(low[j]! + 0.5);
            // The hoops need room below the ceiling.
            expect(at[j]).toBeLessThan(high[j]! - (j === 1 ? 10 : 0.5));
          }
        }
    });
    it("crosses itself all over the room without touching", () => {
      // A road needs this much, with its rails, its hoops and the camera.
      const half = width / 2 + 0.6,
        top = 8,
        bottom = -1.3;
      const outline = [-1, -0.5, 0, 0.5, 1].flatMap((x) =>
        [bottom, 0, Math.abs(x) === 1 ? 5 : 7.6].map((y) => [x * half, y]),
      );
      const step = 2;
      const frames = Array.from(
        { length: Math.floor(path.length / step) },
        (_, i) => path.sample(i * step, frame()),
      );
      const n = frames.length;
      let crossings = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const apart = Math.abs(i - j);
          if (Math.min(apart, n - apart) * step < 46) continue;
          const a = frames[i]!,
            b = frames[j]!;
          // The decks of a ramp lie along each other. Those aren't crossings.
          const across = Math.abs(dot(a.forward, b.forward)) < 0.95;
          const over = Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < 1;
          if (j > i && across && over) crossings++;
          if (gap(a.at, b.at) > 30) continue;
          for (const [x, y] of outline) {
            const to = a.at.map(
              (v, k) => b.at[k]! + b.right[k]! * x! + b.up[k]! * y! - v,
            ) as Vector;
            if (Math.abs(dot(to, a.forward)) > 1.2) continue;
            const up = dot(to, a.up);
            const inside =
              Math.abs(dot(to, a.right)) < half && up < top && up > bottom;
            expect(inside, `${i * step} m and ${j * step} m`).toBe(false);
          }
        }
      expect(crossings).toBeGreaterThan(layout.crossings);
    });
    it("is half flat road, with spiral ramps", () => {
      const here = frame(),
        next = frame();
      const step = 2;
      let flat = 0,
        turned = 0,
        rise = 0,
        spirals = 0;
      for (let d = 0; d < path.length; d += step) {
        const { right, forward, at } = path.sample(d, here);
        const { forward: ahead, at: to } = path.sample(d + step, next);
        // Level from side to side, and no steeper than a road for cars.
        if (Math.abs(right[1]) < 0.03 && Math.abs(forward[1]) < 0.09) {
          flat += step;
          turned += Math.atan2(
            forward[2] * ahead[0] - forward[0] * ahead[2],
            forward[0] * ahead[0] + forward[2] * ahead[2],
          );
          rise += to[1] - at[1];
          continue;
        }
        // A level road that goes round the room isn't one.
        if (Math.abs(turned) > 2 * Math.PI && Math.abs(rise) > 10) spirals++;
        turned = rise = 0;
      }
      expect(flat / path.length).toBeGreaterThan(0.45);
      expect(spirals).toBe(layout.spirals);
    });
    it("climbs on the jets and falls through the leaps", () => {
      const height = (i: number) => path.sample(path.marks[i]!, frame()).at[1];
      for (const [from, to] of jets)
        expect(height(to) - height(from)).toBeGreaterThan(20);
      for (const [from, to] of leaps)
        expect(height(to) - height(from)).toBeLessThan(0);
    });
  });

  describe("the bubbles", () => {
    const all = start().features;
    const features = all.filter((f) => f.kind === "bubble");
    it("lie on flat road, well apart and clear of the rails", () => {
      for (const [i, { at, offset }] of features.entries()) {
        const { right, forward } = path.sample(at, frame());
        expect(Math.abs(right[1]), `bank at ${at} m`).toBeLessThan(0.05);
        expect(Math.abs(forward[1]), `slope at ${at} m`).toBeLessThan(0.1);
        expect(path.find(at, [...jets, ...leaps])).toBeUndefined();
        expect(Math.abs(offset)).toBeLessThan(width / 2 - 4);
        expect(at - (features[i - 1]?.at ?? 0)).toBeGreaterThan(100);
      }
    });
    it("each give one boost a lap to a bar that steers for them", () => {
      const race = start();
      const { bar, taken } = race.player;
      for (const lap of [0, 1])
        for (const f of features) {
          const { at, offset } = f;
          const distance = at + lap * path.length;
          Object.assign(bar, { distance: distance - 5, offset, boosts: 0 });
          Object.assign(bar, { along: 45, slip: 0, yaw: 0, turning: 0 });
          while (bar.distance < distance + 3) race.step(GO);
          expect(taken[all.indexOf(f)]).toBe(lap);
          expect(bar.boosts).toBe(1);
        }
    });
  });

  describe("the things on the road", () => {
    const { features } = start();
    const things = features.filter((f) => f.kind !== "bubble");
    const inTheWay = things.filter((f) => !["pad", "ramp"].includes(f.kind));
    const LANES = Array.from({ length: 81 }, (_, i) => (i - 40) / 4);

    /** How far past a thing to watch: until the water ends, or the drag of the
     * paste. A bar that hit something soon meets the rail. */
    const after: Partial<Record<Obstacle["kind"], number>> = {
      pad: 45,
      sticky: 14,
      ramp: 75,
    };
    /** Until a thing is near the middle of its swing. At the end there is no
     * room between it and the rail. */
    const waitFor = (f: Obstacle) => {
      let wait = 100;
      while (Math.abs(f.lane(wait / 60 + 9 / 50) - f.home) > 3) wait++;
      return wait;
    };
    /** Takes the bar past a thing at 180 km/h, `aside` metres from its middle. */
    const pass = (f: Obstacle, aside = 0, wait = 0) => {
      const race = start();
      for (let i = 0; i < wait; i++) race.step(input());
      const { bar } = race.player;
      const events: string[] = [];
      race.onMoment = (event) => events.push(event);
      Object.assign(bar, { distance: f.at - 9, along: 50, slip: 0, yaw: 0 });
      let slowest = Infinity,
        wet = 0;
      // Held in its lane, to test the thing and not the steering.
      const lane = f.lane(race.elapsed + 9 / 50) + aside;
      while (bar.distance < f.at + (after[f.kind] ?? 8)) {
        if (!events.length || f.kind === "pad")
          Object.assign(bar, { offset: lane, slip: 0, yaw: 0, turning: 0 });
        race.step(GO);
        if (race.player.carried) wet++;
        slowest = Math.min(slowest, bar.speed);
      }
      return { race, events, slowest, wet };
    };

    it("are all there, on level road and clear of jets and leaps", () => {
      for (const [kind, count] of Object.entries(layout.things))
        expect(features.filter((f) => f.kind === kind)).toHaveLength(count);
      for (const { at, before, behind, offset, halfWidth } of things) {
        for (const d of [at - before, at, at + behind])
          expect(path.find(d, [...jets, ...leaps]), `${d} m`).toBeUndefined();
        expect(Math.abs(offset) + halfWidth).toBeLessThan(width / 2 - 2);
      }
      for (const { at } of inTheWay) {
        const { right, forward } = path.sample(at, frame());
        expect(Math.abs(right[1]), `bank at ${at} m`).toBeLessThan(0.12);
        expect(Math.abs(forward[1]), `slope at ${at} m`).toBeLessThan(0.18);
      }
    });
    it("always leave a wide way past, wherever the moving ones are", () => {
      for (const { at } of inTheWay)
        for (let time = 0; time < 4; time += 0.05) {
          // Everything that a bar meets within a third of a second.
          const near = inTheWay.filter((f) => Math.abs(f.at - at) < 16);
          let run = 0,
            widest = 0;
          for (const lane of LANES) {
            const free = near.every((f) => {
              const at = f.lane(time);
              return Math.abs(lane - at) > f.half(at) + 0.74;
            });
            run = free ? run + 1 : 0;
            widest = Math.max(widest, run);
          }
          // Lanes are a quarter of a metre apart. This is twice a bar's length.
          expect(widest / 4, `${at} m at ${time} s`).toBeGreaterThan(5);
          for (const f of near)
            expect(Math.abs(f.lane(time))).toBeLessThan(
              width / 2 - f.half(f.lane(time)),
            );
        }
    });
    it("carry, slow or turn a bar that touches them, once a lap", () => {
      const expected = {
        pad: ["pad"],
        ramp: ["jump", "land"],
        sticky: ["sticky"],
        block: ["hit"],
        sweep: ["hit"],
      };
      for (const f of things) {
        const { events, slowest, wet, race } = pass(f, 0, waitFor(f));
        expect(
          events.filter((e) => e !== "bump"),
          `${f.kind} at ${f.at} m`,
        ).toEqual(expected[f.kind as keyof typeof expected]);
        if (f.kind === "pad") {
          expect(wet).toBeGreaterThan(30);
          expect(race.player.bar.speed).toBeGreaterThan(48);
          expect(race.player.carried).toBe(false);
        } else if (f.kind === "ramp") {
          // It flies and lands freely, so a rail too close would show.
          expect(events).toEqual(["jump", "land"]);
          expect(slowest).toBeGreaterThan(48);
        } else {
          expect(wet).toBe(0);
          expect(slowest).toBeLessThan(40);
          expect(slowest).toBeGreaterThan(20);
        }
      }
    });
    it("do nothing to a bar that goes round them", () => {
      for (const f of things)
        for (const side of [-1, 1]) {
          const aside = side * (f.halfWidth + 1.4);
          const { events, wet } = pass(f, aside, waitFor(f));
          expect(events.filter((e) => e !== "bump")).toEqual([]);
          expect(wet).toBe(0);
        }
    });
    it("rinse the mark off a bar on a pad", () => {
      const tap = things.find((f) => f.kind === "pad")!;
      const race = start();
      const { bar } = race.player;
      Object.assign(bar, { distance: tap.at - 20, along: 50 });
      while (bar.distance < tap.at + 25) {
        bar.offset = tap.offset;
        race.step(GO);
      }
      expect(race.marks.lane(0, tap.at - 8)).toBeDefined();
      expect(race.marks.lane(0, tap.at + 15)).toBeUndefined();
    });
  });

  describe("driving", () => {
    it("waits on a level grid", () => {
      const race = start();
      const { bar } = race.player;
      for (let d = bar.distance - 4; d <= 0; d++) {
        const { right, forward } = path.sample(d, frame());
        expect(Math.abs(right[1])).toBeLessThan(0.03);
        expect(Math.abs(forward[1])).toBeLessThan(0.03);
      }
      for (let i = 0; i < 180; i++) race.step(input());
      expect(bar.speed).toBeLessThan(0.5);
      expect(Math.abs(bar.offset)).toBeLessThan(0.5);
    });
    it("pulls a slow bar down a bank and holds a fast one in a turn", () => {
      const place = (along: number) => {
        const run = new Drive({ distance: path.marks[layout.leans]!, along });
        for (let i = 0; i < 30; i++) run.step(GO);
        return run.soap.offset;
      };
      expect(place(5)).toBeGreaterThan(0.3);
      expect(place(60)).toBeLessThan(place(5) - 0.3);
    });
    it("needs steering in every turn, flat or banked", () => {
      let turns = 0;
      for (let d = 0; d < path.length; d += 20) {
        const { forward: a } = path.sample(d, frame()),
          { forward: b } = path.sample(d + 40, frame());
        const turn = Math.atan2(
          a[2] * b[0] - a[0] * b[2],
          a[0] * b[0] + a[2] * b[2],
        );
        if (Math.abs(turn) < 0.6 || path.find(d, leaps)) continue;
        turns++;
        const run = new Drive({ distance: d, along: 45 });
        while (!run.hits && run.time < 3) run.step(GO);
        expect(run.hits, `let go at ${d} m`).toBeGreaterThan(0);
      }
      expect(turns).toBeGreaterThan(80);
    });
    /** Holds A in a flat bend to the left. */
    const slide = (drift: boolean, seconds: number) => {
      const run = new Drive({ distance: layout.bend, along: 50 });
      let widest = 0;
      while (run.time < seconds) {
        run.step(input({ throttle: 1, steer: -1, drift }));
        widest = Math.max(widest, run.soap.broadside);
      }
      const degrees = (Math.asin(widest) * 180) / Math.PI;
      return { degrees, kept: run.soap.speed / 50, hits: run.hits };
    };
    it("swings the back out when a key is held in a bend", () => {
      const { degrees, kept, hits } = slide(false, 0.6);
      expect(degrees).toBeGreaterThan(30);
      expect(degrees).toBeLessThan(50);
      expect(kept).toBeGreaterThan(0.85);
      expect(hits).toBe(0);
    });
    it("swings further in a throw, but doesn't spin round or stop", () => {
      const { degrees, kept, hits } = slide(true, 0.8);
      expect(degrees).toBeGreaterThan(45);
      expect(degrees).toBeLessThan(70);
      expect(kept).toBeGreaterThan(0.75);
      expect(hits).toBe(0);
    });
    it("gets a stopped bar moving again anywhere on the road", () => {
      for (let distance = 0; distance < path.length; distance += 4) {
        if (path.find(distance, leaps)) continue;
        for (const offset of [-5, 0, 5])
          for (const yaw of [0, Math.PI / 2]) {
            const run = new Drive({ distance, offset, yaw });
            while (run.soap.along < MOVING && run.time < 10) run.step(GO);
            expect(run.time, `at ${distance} m, offset ${offset}`).toBeLessThan(
              3,
            );
          }
      }
    });
  });

  describe.each(jets)("jet from point %i", (...jet) => {
    const climb = (offset: number, yaw: number, throttle: number) => {
      const run = new Drive({ distance: path.marks[jet[0]]!, along: 25 });
      const { soap } = run;
      let slowest = Infinity;
      while (path.within(soap.distance, jet) && run.time < 10) {
        // Hold the lane and the angle, to test the jet and not the steering.
        soap.offset = offset;
        soap.yaw = yaw;
        soap.turning = soap.slip = 0;
        run.step(input({ throttle }));
        slowest = Math.min(slowest, soap.along);
      }
      return { slowest, time: run.time, speed: soap.along };
    };
    it("never lets a bar stall, whatever it does", () => {
      for (const offset of [-5.7, -3, 0, 3, 5.7])
        for (const yaw of [0, 0.8, Math.PI / 2, 2.4])
          for (const throttle of [0, 1])
            expect(climb(offset, yaw, throttle).slowest).toBeGreaterThan(20);
    });
    it("is fastest in the middle", () => {
      expect(climb(0, 0, 1).time).toBeLessThan(climb(5, 0, 1).time);
      expect(climb(0, 0, 1).speed).toBeGreaterThan(55);
    });
  });

  describe.each(leaps)("leap from point %i", (...leap) => {
    const edge = path.marks[leap[0]]! - 0.2;
    it("carries slow and sideways bars to the landing without a rail hit", () => {
      for (const [along, slip] of [
        [3, 0],
        [40, 0],
        [35, 9],
        [35, -9],
      ] as const) {
        const run = new Drive({ distance: edge, along, slip });
        let slowest = Infinity;
        while (run.soap.distance < path.marks[leap[1]]! && run.time < 10) {
          run.step(GO);
          if (run.soap.gap) slowest = Math.min(slowest, run.soap.along);
        }
        expect(run.time).toBeLessThan(4);
        expect(run.hits).toBe(0);
        expect(slowest).toBeGreaterThan(LEAP_SPEED - 2);
        run.step(GO);
        expect(run.soap.gap).toBe(false);
      }
    });
    it("announces the leap and the landing, and R goes back to the edge", () => {
      const race = start();
      const { bar } = race.player;
      const events: string[] = [];
      race.onMoment = (event) => events.push(event);
      Object.assign(bar, { distance: edge, along: 40 });
      while (bar.distance < path.marks[leap[0]]! + 9) race.step(GO);
      expect(bar.gap).toBe(true);
      race.resetLine();
      expect(bar.gap).toBe(false);
      expect(bar.distance).toBeCloseTo(path.marks[leap[0]]! - 0.5, 6);
      while (bar.distance < path.marks[leap[1]]! + 3 && race.elapsed < 9)
        race.step(GO);
      expect(bar.gap).toBe(false);
      expect(events).toEqual(["jump", "reset", "jump", "land"]);
    });
    it("announces a roll in place of the landing, and counts it", () => {
      const race = start();
      const { bar } = race.player;
      const events: string[] = [];
      race.onMoment = (event) => events.push(event);
      Object.assign(bar, { distance: edge, along: 45 });
      while (bar.distance < path.marks[leap[1]]! + 3)
        race.step(input({ throttle: 1, drift: bar.gap }));
      expect(events).toEqual(["jump", "trick"]);
      expect(race.player.tricks).toBe(1);
      expect(bar.turbo).toBeGreaterThan(0);
    });
  });

  describe("a time trial", () => {
    const disk = new Map<string, string>();
    beforeEach(() => {
      disk.clear();
      vi.stubGlobal("localStorage", {
        getItem: (key: string) => disk.get(key) ?? null,
        setItem: (key: string, value: string) => disk.set(key, value),
      });
    });
    afterEach(() => vi.unstubAllGlobals());

    it("can be driven fast, and steering beats doing nothing", () => {
      const runs = [-2, 0, 2].flatMap((lane) =>
        [0, 3, 5].map((wait) => scripted(lane, wait).race.player),
      );
      expect(hold.finish).toBeGreaterThan(0);
      for (const { finish } of runs) {
        expect(finish).toBeGreaterThan(0);
        expect(finish).toBeLessThan(0.75 * hold.finish);
      }
      // The scripted driver isn't perfect. This is about one hit a lap.
      const hits = runs.reduce((sum, run) => sum + run.crashes, 0);
      expect(hits / runs.length).toBeLessThan(3);
      expect(hold.crashes).toBeGreaterThan(20);
    });
    it("isn't faster for braking wherever it steers", () => {
      const race = start();
      const driver = new StandIn();
      finish(race, () => {
        driver.aim(race);
        const { bar } = race.player;
        const keys = driver.drive(race.loop, bar);
        if (bar.gap || bar.flight > 0 || !keys.steer) return keys;
        return { ...keys, drift: true, throttle: 0 };
      });
      expect(race.player.finish).toBeGreaterThan(scripted(0, 0).time);
    });
    it("gives a medal for steering, never for doing nothing with any soap", () => {
      expect(medal(track, scripted(0, 0).time)).toBeDefined();
      for (let skin = 0; skin < bars.length; skin++) {
        const { finish: time } = finish(start(skin), () => GO).player;
        expect(time).toBeGreaterThan(track.targets[2]);
      }
    });
    it("gives the same run every time, whose laps add up", () => {
      const a = scripted(1, 2),
        b = scripted(1, 2);
      expect(b.race.player.lapTimes).toEqual(a.race.player.lapTimes);
      expect(b.race.marks.trails).toEqual(a.race.marks.trails);
      expect(a.race.player.lapTimes).toHaveLength(2);
      const [first, second] = a.race.player.lapTimes;
      expect(first! + second!).toBeCloseTo(a.time, 6);
    });
    it("leaves a mark on the road but not on the water or in the air", () => {
      const race = start();
      const driver = new StandIn();
      const others = race.features.filter(
        ({ kind }) => kind === "pad" || kind === "ramp",
      );
      let marked = 0,
        bare = 0;
      while (!race.player.lapTimes.length) {
        driver.aim(race);
        race.step(driver.drive(race.loop, race.player.bar));
        const behind = race.player.bar.distance - 3;
        // The water of a tap and the flight off a ramp have tests of their own.
        const near = others.some(
          ({ kind, at, behind: end }) =>
            behind > at - 2 && behind < at + (kind === "ramp" ? 60 : end + 2),
        );
        if (race.elapsed < 2 || near) continue;
        const lane = race.marks.lane(0, behind);
        // A mark ends within a step of the edge.
        const off = [-2, 2].map((d) =>
          path.find(behind + d, [...jets, ...leaps]),
        );
        if (off.every(Boolean)) {
          expect(lane, `at ${behind} m`).toBeUndefined();
          bare++;
        } else if (!off.some(Boolean)) {
          expect(lane, `at ${behind} m`).toBeDefined();
          marked++;
        }
      }
      expect(bare).toBeGreaterThan(100);
      expect(marked).toBeGreaterThan(3000);
    });
    it("has no passing mode, and R wipes the mark", () => {
      const race = start();
      while (race.elapsed < 3) {
        race.step(GO);
        expect(race.towed).toBe(false);
      }
      const { distance } = race.player.bar;
      expect(race.marks.lane(0, distance - 5)).toBeDefined();
      race.resetLine();
      expect(race.marks.lane(0, distance - 5)).toBeUndefined();
    });
    it("saves a ghost that follows the run, leaps and jets included", () => {
      const { race, recorder, time } = scripted(0, 0, true);
      expect(recorder!.save(true)).toBe("saved");
      const ghost = loadReplay(track.id, time)!;
      expect(ghost.skin).toBe(0);
      const driver = new StandIn();
      const again = start();
      let checked = 0,
        strayed = 0;
      while (!again.player.finish) {
        driver.aim(again);
        again.step(driver.drive(again.loop, again.player.bar));
        if (!ghost.read(again.ticks, again)) break;
        const { bar } = again.player;
        // A knock that falls between two of its samples can't be drawn exactly.
        const off = Math.abs(ghost.bar.distance - bar.distance);
        expect(off).toBeLessThan(1);
        strayed += off;
        expect(Math.abs(ghost.bar.offset - bar.offset)).toBeLessThan(0.6);
        // Only a ramp makes a bar fly. A leap would draw the ghost high above it.
        expect(Math.abs(ghost.bar.altitude - bar.altitude)).toBeLessThan(0.4);
        checked++;
      }
      expect(checked).toBeGreaterThan(8500);
      expect(strayed / checked).toBeLessThan(0.05);
      expect(race.player.finish).toBe(time);
    });
  });
});

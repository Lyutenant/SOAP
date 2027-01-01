import { Ray } from "@babylonjs/core/Culling/ray";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { frame, racingInput } from "@soap/physics";
import { describe, expect, it } from "vitest";
import { courses } from "../../arcade/catalog";
import { Race, ROW } from "../../arcade/race";
import { rooms, thingOf } from "../../arcade/rooms";
import { StandIn } from "../../arcade/standIn";
import { RADIUS } from "../kitchen/orange";
import { plans } from "../plans";
import { Clearance } from "./clearance";
import { CM } from "./plan";
import { DESKTOP, engineFor, SIDEWAYS, UPRIGHT } from "./testScreens";
import { RoomView } from "./view";

const start = (track = courses[0]!) => new Race(track, 0, "Sport", true);
const DT = 1 / 60;
/** How long there is to react to what slows a bar down, in seconds. A pad only
 * helps, so it may show a little later. */
const NOTICE = 1.5;
const PAD_NOTICE = 1.25;

describe.each(courses.map((c) => [c.title, c] as const))(
  "the things on the road of %s",
  { timeout: 60_000 },
  (_, track) => {
    const { room } = track;
    const plan = plans[room];
    const race = start(track);
    const view = new RoomView(new NullEngine(), plan, race);
    const { scene } = view;
    const mesh = (name: string, n = 0) =>
      scene.meshes.filter((made) => made.name === name)[n] as Mesh;
    const things = race.features.filter(({ kind }) => kind !== "bubble");
    const solid = things.filter(
      ({ kind }) => kind === "block" || kind === "sweep",
    );

    it("have a model for each name", () => {
      for (const kind of ["standing", "moving", "spills", "pads"] as const) {
        const names = rooms[room][kind].map(({ name }) => name);
        expect(Object.keys(plan[kind])).toEqual(names);
      }
    });

    const wide = { ...DESKTOP, width: 1600 };
    it.each([
      { ...wide, shot: "Chase" as const },
      { ...SIDEWAYS, shot: "Chase" as const },
      { ...SIDEWAYS, shot: "Wide" as const },
      { ...UPRIGHT, shot: "Chase" as const },
    ])("are in sight in time on $on, in $shot", (screen) => {
      const run = start(track);
      const view = new RoomView(engineFor(screen), plan, run);
      const { scene } = view;
      const camera = scene.activeCamera!;
      view.enter(run);
      view.phone = screen.phone;
      const driver = new StandIn();
      const { loop, player } = run;
      const shots: { at: number; eye: Vector3; toScreen: Matrix }[] = [];
      while (!player.finish && player.bar.distance < things.at(-1)!.at + 1) {
        view.remember();
        driver.aim(run);
        run.step(driver.drive(loop, player.bar));
        view.render(DT, run.elapsed, screen.shot);
        const eye = camera.position.clone();
        const rotation = new Matrix();
        camera.absoluteRotation.toRotationMatrix(rotation);
        shots.push({
          at: player.bar.distance,
          eye,
          toScreen: rotation.transpose(),
        });
      }
      const solids = ["road", "furniture", "shell"].map((name) =>
        scene.getMeshByName(name)!,
      );
      const high = Math.tan(camera.fov / 2),
        wide = (high * screen.width) / screen.height;
      const f = frame();
      for (const thing of things) {
        const { kind, at, home, amplitude } = thing;
        const there = shots.findIndex((shot) => shot.at >= at);
        // Spills and pads lie flat. Any part will do, since a hoop or a rod may
        // cross it for a moment.
        const flat = kind === "sticky" || kind === "pad";
        const tall = flat ? [0.25] : kind === "ramp" ? [0.3, 1.8] : [1, 2];
        const spots = [-1, 0, 1].flatMap((x) =>
          (flat ? [-2, 0, 2] : [0]).flatMap((z) =>
            tall.map((y) => {
              loop.path.sample(at + z, f, home + x);
              return f.at.map((v, j) => v + f.up[j]! * y);
            }),
          ),
        );
        const notice = kind === "pad" ? PAD_NOTICE : NOTICE;
        for (let back = notice; back > 0.25; back -= 0.125) {
          const { eye, toScreen } = shots[there - Math.round(back / DT)]!;
          const seen = spots.some((spot) => {
            const to = new Vector3(...spot).subtract(eye);
            const { x, y, z } = Vector3.TransformNormal(to, toScreen);
            if (z < 0 || Math.abs(x) > z * wide || Math.abs(y) > z * high)
              return false;
            const long = to.length();
            const ray = new Ray(eye, to.normalize(), long - 0.6);
            return !solids.some((solid) => solid.intersects(ray, true).hit);
          });
          expect(seen, `${kind} at ${at.toFixed(0)}, ${back} s ahead`).toBe(
            true,
          );
        }
        // Nothing moves out over the rail.
        const half = thing.half(home + amplitude);
        expect(Math.abs(home) + amplitude + half).toBeLessThan(loop.width / 2);
      }
      view.dispose();
    });

    const what = (f: (typeof solid)[number]) =>
      thingOf(room, f, race.features).name;
    /** Its mesh, or that of each ball in a row. */
    const modelsOf = (thing: (typeof solid)[number]) => {
      const same = solid.filter((b) => what(b) === what(thing));
      const balls = "frame" in (plan.moving[what(thing)] ?? {}) ? ROW : 1;
      return Array.from({ length: balls }, (_, i) =>
        mesh(what(thing), same.indexOf(thing) * balls + i),
      );
    };

    it("stand astride the road clear of every other stretch", () => {
      const clearance = new Clearance(race.loop);
      const f = frame();
      for (const thing of solid) {
        if (!("frame" in (plan.moving[what(thing)] ?? {}))) continue;
        // Over the hoops, and beside the rails.
        for (let y = 1; y < 16; y += 1.5)
          for (let z = -3; z <= 3; z += 1.5)
            for (let x = -13.5; x <= 13.5; x += 1.5) {
              if (y < 8.5 && Math.abs(x) < 12) continue;
              race.loop.path.sample(thing.at + z, f, x);
              const p = f.at.map((v, j) => v + f.up[j]! * y) as typeof f.at;
              expect(clearance.blocks(p), `${what(thing)} at ${p}`).toBe(false);
            }
      }
    });

    it("hang clear of every other stretch of the road", () => {
      const clearance = new Clearance(race.loop);
      view.enter(race);
      view.render(DT, 0);
      const hanging = solid.filter(
        (f) => "drop" in (plan.moving[what(f)] ?? {}),
      );
      for (const thing of hanging) {
        const { x, y, z } = modelsOf(thing)[0]!.position;
        for (const swing of [-1, -0.5, 0, 0.5, 1]) {
          const lane = thing.home + swing * thing.amplitude;
          const { at } = race.loop.path.sample(thing.at, frame(), lane);
          // Further down is the room above its own road.
          for (let high = y; high > at[1] + 9; high -= 0.5) {
            const k = (y - high) / (y - at[1]);
            const p = [x + (at[0] - x) * k, high, z + (at[2] - z) * k] as const;
            // Just out of reach is enough for something so thin.
            expect(clearance.blocks(p, -0.8), `${what(thing)} at ${p}`).toBe(
              false,
            );
          }
        }
      }
    });

    it("are as wide as what a bar hits, and stand on the road", () => {
      view.enter(race);
      for (const thing of solid) {
        // What moves is a little away from its middle. What swings rises further
        // out.
        const away = () => Math.abs(thing.offset - thing.home);
        const middle = Math.min(3.2, thing.amplitude - 0.2);
        while (thing.amplitude && Math.abs(away() - middle) > 0.2)
          race.step(racingInput());
        view.remember();
        view.render(DT, 0);
        const prop = what(thing);
        const here = race.loop.path.sample(thing.at, frame(), thing.offset);
        let low = Infinity,
          left = Infinity,
          right = -Infinity;
        for (const model of modelsOf(thing)) {
          const world = model.computeWorldMatrix(true);
          const at = model.getVerticesData("position")!;
          for (let i = 0; i < at.length; i += 3) {
            const p = Vector3.TransformCoordinates(
              new Vector3(at[i], at[i + 1], at[i + 2]),
              world,
            ).subtractFromFloats(...here.at);
            const high = Vector3.Dot(p, new Vector3(...here.up));
            low = Math.min(low, high);
            // Above that is what it hangs from.
            if (high > 3.5) continue;
            const side = Vector3.Dot(p, new Vector3(...here.right));
            left = Math.min(left, side);
            right = Math.max(right, side);
          }
        }
        expect(Math.abs(low), prop).toBeLessThan(0.3);
        for (const reach of [-left, right]) {
          expect(reach, prop).toBeGreaterThan(thing.halfWidth - 0.4);
          expect(reach, prop).toBeLessThan(thing.halfWidth + 0.4);
        }
      }
    });
  },
);

describe("a thing on the road", { timeout: 60_000 }, () => {
  it("jumps out of the way when a bar hits it, and settles again", () => {
    const run = start();
    const view = new RoomView(new NullEngine(), plans.bathroom, run);
    view.enter(run);
    const index = run.features.findIndex(({ kind }) => kind === "block");
    const duck = run.features[index]!;
    const model = view.scene.getMeshByName("duck") as Mesh;
    const show = (calm = false) => view.render(DT, 0, "Chase", calm);
    show();
    const before = model.position.clone();
    const turned = model.rotationQuaternion!.clone();
    const hit = (lap: number) => {
      const { bar } = run.player;
      bar.recenter();
      Object.assign(bar, {
        distance: duck.at - 3 + lap * run.loop.length,
        offset: duck.home + 0.5,
        along: 40,
      });
      for (let i = 0; i < 10; i++) run.step(racingInput());
      expect(run.player.taken[index]).toBe(lap);
    };
    hit(0);
    const { right, up } = run.loop.path.sample(duck.at, frame());
    /** How far it goes up and aside. */
    const reach = (calm: boolean) => {
      let high = 0,
        aside = 0;
      for (let i = 0; i < 60; i++) {
        show(calm);
        const moved = model.position.subtract(before);
        high = Math.max(high, Vector3.Dot(moved, new Vector3(...up)));
        aside = Math.min(aside, Vector3.Dot(moved, new Vector3(...right)));
      }
      for (let i = 0; i < 180; i++) show(calm);
      return [high, -aside] as const;
    };
    const [high, aside] = reach(false);
    expect(high).toBeGreaterThan(1);
    // Low enough to stay out of the camera's way.
    expect(high).toBeLessThan(2.2);
    // The bar came from the right.
    expect(aside).toBeGreaterThan(1.5);
    const settled = () => {
      expect(Vector3.Distance(model.position, before)).toBeLessThan(1e-3);
      expect(Math.abs(model.rotationQuaternion!.dot(turned))).toBeGreaterThan(
        0.999999,
      );
    };
    settled();
    // With reduced motion they only slide aside and back.
    hit(1);
    const [still, slid] = reach(true);
    expect(still).toBeLessThan(0.01);
    expect(slid).toBeGreaterThan(1.5);
    settled();
  });

  it("rolls without slipping", () => {
    const track = courses.find(({ room }) => room === "kitchen")!;
    const run = start(track);
    const view = new RoomView(new NullEngine(), plans.kitchen, run);
    view.enter(run);
    const orange = run.features.find(
      (f) =>
        f.kind === "sweep" &&
        thingOf("kitchen", f, run.features).name === "orange",
    )!;
    const model = view.scene.getMeshByName("orange") as Mesh;
    const { up } = run.loop.path.sample(orange.at, frame());
    const world = () => {
      run.step(racingInput());
      view.render(DT, 0);
      return model.computeWorldMatrix(true).clone();
    };
    // The part that touches the road stays there while the middle moves on.
    const before = world();
    const middle = model.position.clone();
    const touch = middle.subtract(new Vector3(...up).scaleInPlace(RADIUS * CM));
    const part = Vector3.TransformCoordinates(touch, before.invert());
    const after = world();
    const moved = Vector3.Distance(model.position, middle);
    expect(moved).toBeGreaterThan(0.02);
    expect(
      Vector3.Distance(Vector3.TransformCoordinates(part, after), touch),
    ).toBeLessThan(moved * 0.1);
  });
});

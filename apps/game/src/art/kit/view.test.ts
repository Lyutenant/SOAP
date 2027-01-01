import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { frame, racingInput } from "@soap/physics";
import { describe, expect, it } from "vitest";
import { courses } from "../../arcade/catalog";
import type { CameraView } from "../../arcade/profile";
import { Race } from "../../arcade/race";
import { Replay } from "../../arcade/replay";
import { StandIn } from "../../arcade/standIn";
import { plans } from "../plans";
import { DESKTOP, engineFor, SIDEWAYS, UPRIGHT } from "./testScreens";
import { RoomView, shotOf } from "./view";

const start = (skin = 0, solo = true, track = courses[0]!) =>
  new Race(track, skin, "Sport", solo);
const { bathroom } = plans;
const DT = 1 / 60;
const W = { ...racingInput(), throttle: 1 };

const laps = courses.flatMap((track) =>
  [DESKTOP, SIDEWAYS, UPRIGHT].map(
    (screen) => [track.title, screen.on, track, screen] as const,
  ),
);
describe.each(laps)(
  "the chase camera on %s, on %s",
  { timeout: 30_000 },
  (_title, _on, track, screen) => {
    const plan = plans[track.room];
    const view = new RoomView(engineFor(screen), plan, start(0, true, track));
    view.phone = screen.phone;
    const shape = screen.width / screen.height;
    const { reach } = shotOf("Chase", screen.phone, shape);
    const { low, high: top } = plan.light;
    it.each([false, true])(
      "stays in the room, above the road and pointed at the bar (reduced motion: %s)",
      (calm) => {
        const race = start(0, true, track);
        view.enter(race);
        const { path } = race.loop;
        const { player } = race;
        const driver = new StandIn(2);
        const camera = view.scene.activeCamera!;
        const bar = frame(),
          under = frame();
        let tilt = 0;
        while (!player.lapTimes.length && race.elapsed < 120) {
          view.remember();
          race.step(driver.drive(race.loop, player.bar));
          view.render(DT, race.elapsed, "Chase", calm, 1, 0, true);
          const eye = camera.position.asArray();
          for (let j = 0; j < 3; j++) {
            expect(eye[j]).toBeGreaterThan(low[j]! + 2);
            expect(eye[j]).toBeLessThan(top[j]! - 2);
          }
          path.sample(player.bar.distance - reach, under);
          const from = (way: number[]) =>
            way.reduce((sum, v, j) => sum + v * (eye[j]! - under.at[j]!), 0);
          expect(from(under.up)).toBeGreaterThan(4);
          // The hoops are square enough to clear it this far out.
          expect(Math.abs(from(under.right))).toBeLessThan(6);

          path.sample(player.bar.distance, bar, player.bar.offset);
          const toBar = new Vector3(...bar.up)
            .scale(player.bar.altitude)
            .add(new Vector3(...bar.at))
            .subtract(camera.position);
          const depth =
            Vector3.Dot(toBar, camera.getDirection(Vector3.Forward())) *
            Math.tan(camera.fov / 2);
          const high = Vector3.Dot(toBar, camera.getDirection(Vector3.Up()));
          const across = Vector3.Dot(
            toBar,
            camera.getDirection(Vector3.Right()),
          );
          // The screen's edges are at 1. Leave room for the bar itself, and on
          // a phone for the brake below it.
          const room = screen.phone ? 0.51 : 0.8;
          expect(Math.abs(high / depth)).toBeLessThan(room);
          expect(Math.abs(across / depth / shape)).toBeLessThan(0.8);
          tilt = Math.max(
            tilt,
            Math.abs(camera.getDirection(Vector3.Right()).y),
          );
          expect(camera.getDirection(Vector3.Up()).y).toBeGreaterThan(0);
        }
        expect(player.lapTimes).toHaveLength(1);
        // A phone has a wider lens.
        const { fov } = shotOf("Chase", false, shape);
        expect(camera.fov > fov).toBe(screen.phone);
        if (calm) expect(tilt).toBeLessThan(0.001);
        else expect(tilt).toBeGreaterThan(0.3);
      },
    );
  },
);

describe("a race in a room", { timeout: 30_000 }, () => {
  const race = start();
  const view = new RoomView(new NullEngine(), bathroom, race);
  /** A ghost that leaves at 20 m/s while the bar waits. */
  const frames = Array.from({ length: 40 }, (_, i) => [
    -1600 + i * 200,
    0,
    0,
    0,
  ]);
  const leaving = new Replay(frames.flat(), undefined, 2);
  const shown = (name: string) =>
    view.scene.meshes.filter((m: AbstractMesh) => m.name === name);
  const render = (count = 0, showReplay = true) =>
    view.render(DT, 0, "Chase", false, 1, count, showReplay);

  it("lights one lamp for each beat, then turns green", () => {
    view.enter(race);
    const lit = [4, 3, 2, 1, 0].map((count) => {
      render(count);
      return shown("signal").map((lamp) => lamp.isVisible);
    });
    expect(lit).toEqual([
      [false, false, false, false],
      [true, false, false, false],
      [true, true, false, false],
      [true, true, true, false],
      [false, false, false, true],
    ]);
  });
  it("shows the ghost away from the bar, unless it's turned off", () => {
    const waiting = start(1);
    view.enter(waiting, leaving);
    const [, ghost] = shown("soap");
    const seen = (seconds: number, on = true) => {
      while (waiting.elapsed < seconds) waiting.step(racingInput());
      render(0, on);
      return ghost!.isVisible;
    };
    expect(shown("soap")).toHaveLength(2);
    expect(seen(0.05)).toBe(false);
    expect(seen(2)).toBe(true);
    expect(seen(2, false)).toBe(false);
    // Its run is over.
    expect(seen(4)).toBe(false);
  });
  it("starts again in the same room, with a clean road and one bar", () => {
    const { scene } = view;
    view.enter(start(), leaving);
    const meshes = scene.meshes.length,
      materials = scene.materials.length;
    view.enter(start());
    expect(view.scene).toBe(scene);
    expect(shown("soap")).toHaveLength(1);
    // The ghost is gone and nothing piles up.
    expect(scene.meshes).toHaveLength(meshes - 1);
    view.enter(start());
    expect(scene.meshes).toHaveLength(meshes - 1);
    expect(scene.materials).toHaveLength(materials);
  });
  it("glides to a stop on the road after the finish", () => {
    const last = start();
    view.enter(last);
    const { bar } = last.player;
    Object.assign(bar, { distance: last.finishLine - 3, along: 50, offset: 4 });
    last.player.lapTimes.push(100);
    while (!last.player.finish) {
      view.remember();
      last.step(W);
      render();
    }
    const [soap] = shown("soap");
    const places: Vector3[] = [];
    /** How far the camera is in front of the bar. */
    const front = () => {
      const { forward } = last.loop.path.sample(bar.distance, frame());
      const eye = view.scene.activeCamera!.position;
      return Vector3.Dot(eye.subtract(soap!.position), new Vector3(...forward));
    };
    expect(front()).toBeLessThan(-8);
    for (let i = 0; i < 96; i++) {
      render();
      places.push(soap!.position.clone());
    }
    // It ends on the bar's face, unless the player wants less motion.
    expect(front()).toBeGreaterThan(4);
    view.render(DT, 0, "Chase", true, 1, 0, true);
    expect(front()).toBeLessThan(-8);
    const moved = (i: number) =>
      Vector3.Distance(places[i]!, places[i + 1]!) / DT;
    expect(moved(0)).toBeGreaterThan(30);
    expect(moved(94)).toBeLessThan(0.2 * moved(0));
    for (const at of places) expect(Number.isFinite(at.y)).toBe(true);
  });
  it.each([false, true])("rolls over a leap (reduced motion: %s)", (calm) => {
    const run = start();
    view.enter(run);
    const { bar } = run.player;
    const { path, leaps } = run.loop;
    const [from, to] = leaps[0]!;
    Object.assign(bar, { distance: path.marks[from]! - 1, along: 45 });
    const [soap] = shown("soap");
    let upright = 1;
    while (bar.distance < path.marks[to]! + 3) {
      view.remember();
      run.step({ ...W, drift: bar.gap });
      view.render(DT, 0, "Chase", calm);
      const { up } = path.sample(bar.distance, frame());
      const top = soap!.getDirection(Vector3.Up());
      upright = Math.min(upright, Vector3.Dot(top, new Vector3(...up)));
    }
    expect(run.player.tricks).toBe(1);
    if (calm) expect(upright).toBeGreaterThan(0.8);
    else expect(upright).toBeLessThan(-0.9);
  });
  it("shows six soaps in their own light, until they finish", () => {
    const { scene } = view;
    const count = () => [scene.meshes.length, scene.materials.length];
    const field = start(2, false);
    view.enter(field);
    render();
    const before = count();
    view.enter(start(2, false));
    expect(count()).toEqual(before);

    view.enter(field);
    const soaps = shown("soap");
    expect(soaps).toHaveLength(6);
    expect(new Set(soaps.map((soap) => soap.material)).size).toBe(6);
    for (let i = 0; i < 90; i++) {
      view.remember();
      field.step(W);
    }
    field.field[3]!.finish = 1;
    render();
    expect(soaps.map((soap) => soap.isVisible)).toEqual(
      field.field.map((racer) => !racer.finish),
    );
    const { path } = field.loop;
    for (const [i, { bar, finish }] of field.field.entries()) {
      if (finish) continue;
      const { at } = path.sample(bar.distance, frame(), bar.offset);
      const off = soaps[i]!.position.subtract(new Vector3(...at));
      expect(off.length()).toBeLessThan(1);
    }
  });
  it("draws a mark behind each soap that fades and follows it", () => {
    const field = start(0, false);
    view.enter(field);
    while (field.elapsed < 4) {
      view.remember();
      field.step(W);
      render();
    }
    const [marks] = shown("marks");
    const at = marks!.getVerticesData("position")!,
      paint = marks!.getVerticesData("color")!;
    const { path } = field.loop;
    for (const [i, { bar }] of field.field.entries()) {
      // Two corners for each place: the bar's own and one for every step before.
      const first = i * 61 * 2;
      const middle = (steps: number) =>
        [0, 1, 2].map((j) => {
          const v = (first + steps * 2) * 3 + j;
          return (at[v]! + at[v + 3]!) / 2;
        });
      const off = (steps: number, distance: number) =>
        Math.hypot(
          ...path
            .sample(distance, frame(), bar.offset)
            .at.map((v, j) => v - middle(steps)[j]!),
        );
      expect(off(0, bar.distance)).toBeLessThan(0.1);
      expect(off(60, bar.distance)).toBeGreaterThan(10);
      const age = [0, 20, 40, 60].map((k) => paint[(first + k * 2) * 4]!);
      expect(age[0]).toBe(0);
      expect(age[3]).toBeCloseTo(1);
      expect([...age].sort((a, b) => a - b)).toEqual(age);
    }
    // Alone there's only the player's own, and the others are gone.
    view.enter(start());
    render();
    const left = marks!.getVerticesData("color")!;
    expect(left.slice(61 * 2 * 4).every((v) => v === 0)).toBe(true);
  });
  /** The third bubble, among all the features. */
  const third = race.features.indexOf(
    race.features.filter(({ kind }) => kind === "bubble")[2]!,
  );
  it("hides a bubble that the player took until the next lap", () => {
    const again = start();
    view.enter(again);
    const { player, features, loop } = again;
    const { at } = features[third]!;
    const count = features.filter(({ kind }) => kind === "bubble").length;
    const seen = (distance: number, setting: CameraView = "Chase") => {
      player.bar.distance = distance;
      view.remember();
      view.render(DT, 0, setting, false);
      const all = ["bubble", "bolt"].map((name) => shown(name));
      for (const made of all) expect(made).toHaveLength(count);
      const [shell, bolt] = all.map((made) => made[2]!.isVisible);
      expect(shell).toBe(bolt);
      return shell;
    };
    expect(seen(at - 30)).toBe(true);
    player.taken[third] = 0;
    expect(seen(at + 1)).toBe(false);
    expect(seen(at - 30 + loop.length)).toBe(true);
    player.taken[third] = 1;
    expect(seen(at + 1 + loop.length)).toBe(false);
    // Looking back must not show it whole again.
    expect(seen(at + 60 + loop.length)).toBe(false);
  });
  it("clears a bubble away from the lens when the bar can't take it", () => {
    const full = start();
    view.enter(full);
    const { player, features } = full;
    const { at, offset } = features[third]!;
    const seen = (distance: number) => {
      Object.assign(player.bar, { distance, offset });
      view.remember();
      view.render(DT, 0, "Soap cam", false);
      return shown("bubble")[2]!.isVisible;
    };
    expect(seen(at - 6)).toBe(true);
    expect(seen(at)).toBe(false);
  });
});

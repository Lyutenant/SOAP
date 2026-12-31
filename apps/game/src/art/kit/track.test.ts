import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Path, Ride, type Stretch } from "@soap/physics";
import { describe, expect, it } from "vitest";
import { courses } from "../../arcade/catalog";
import { Race } from "../../arcade/race";
import { bathroom } from "../bathroom/plan";
import { DROP } from "../bathroom/plug";
import { jetSheet } from "./track";
import { RoomView } from "./view";

// What The Plunge doesn't have, but the next circuit may.
describe("a road through any room", () => {
  it("has water on every jet, before the first leap too", () => {
    const ring = Array.from({ length: 24 }, (_, i) => {
      const turn = (i * Math.PI) / 12;
      return [60 * Math.sin(turn), 60 * Math.cos(turn), 40, 0] as const;
    });
    const jets: Stretch[] = [
      [4, 6],
      [16, 18],
    ];
    const ride = new Ride(new Path(ring), 22, jets, [[12, 13]]);
    const [early, late] = jets.map((jet) => jetSheet(ride, jet, "water").size);
    expect(early).toBeGreaterThan(100);
    expect(late).toBe(early);
  });

  it("hangs each thing that swings from its own hook", () => {
    const race = new Race(
      {
        ...courses[0]!,
        features: [
          ["sweep", 142.1, 0],
          ["sweep", 250, 0],
        ],
      },
      0,
      "Sport",
      true,
    );
    const view = new RoomView(new NullEngine(), bathroom, race);
    view.enter(race);
    view.render(1 / 60, 0, "Chase");
    const { scene } = view;
    const all = (name: string) => scene.meshes.filter((m) => m.name === name);
    const hooks = all("hook").map(({ position }) => position.y);
    const pivots = all("plug").map(({ position }) => position.y);
    expect(pivots).toHaveLength(2);
    for (const [i, y] of pivots.entries())
      expect(y + DROP).toBeCloseTo(hooks[i]!, 3);
  });
});

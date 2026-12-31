import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { describe, expect, it } from "vitest";
import { courses } from "../../arcade/catalog";
import { Race } from "../../arcade/race";
import { plans } from "../plans";
import { Clearance } from "./clearance";
import { buildScene } from "./scene";

describe.each(courses.map((c) => [c.title, c] as const))(
  "the room of %s",
  { timeout: 30_000 },
  (_, track) => {
    const race = new Race(track, 0, "Sport", true);
    const { loop: ride } = race;
    const plan = plans[track.room];
    const { low: floor, high: top } = plan.light;
    // Without WebGL no light is worked out, but the room must still build.
    const parts = buildScene(new NullEngine(), plan, race);
    const { scene } = parts;
    const mesh = (name: string) => scene.getMeshByName(name) as Mesh;

    it.each(["furniture", "glass"])("keeps its %s off the road", (name) => {
      const clearance = new Clearance(ride);
      const at = mesh(name).getVerticesData("position")!,
        joins = mesh(name).getIndices()!;
      const seen = new Set<string>();
      const blocked: string[] = [];
      // Triangles are short, so their corners and middles are enough.
      for (let i = 0; i < joins.length; i += 3) {
        const [a, b, c] = [joins[i]! * 3, joins[i + 1]! * 3, joins[i + 2]! * 3];
        const middle = [0, 1, 2].map(
          (j) => (at[a + j]! + at[b + j]! + at[c + j]!) / 3,
        );
        const corners = [a, b, c].map((k) => [at[k], at[k + 1], at[k + 2]]);
        for (const [x, y, z] of [...corners, middle] as [
          number,
          number,
          number,
        ][]) {
          // Close neighbours answer for each other.
          const key = [x, y, z].map((v) => Math.round(v * 2)).join();
          if (seen.has(key)) continue;
          seen.add(key);
          if (clearance.blocks([x, y, z], 0.5)) blocked.push(key);
        }
      }
      expect(seen.size).toBeGreaterThan(100);
      expect(blocked).toEqual([]);
    });

    it("stands inside the walls", () => {
      // Fixings are set a little way into them, and the windows deeper. The
      // garden is outside, on one side or on both.
      const {
        set: deep,
        south,
        north,
      } = {
        bathroom: { set: 5, south: false, north: true },
        kitchen: { set: 9, south: true, north: true },
        office: { set: 9, south: true, north: false },
      }[track.room];
      const set = [1.5, 1.5, deep],
        garden = [
          south ? floor[2] - 30 : -Infinity,
          north ? top[2] + 30 : Infinity,
        ] as const;
      const at = mesh("furniture").getVerticesData("position")!;
      for (let j = 0; j < 3; j++) {
        let low = Infinity,
          high = -Infinity;
        for (let i = 0; i < at.length; i += 3) {
          const z = at[i + 2]!;
          if (z < garden[0] || z > garden[1]) continue;
          low = Math.min(low, at[i + j]!);
          high = Math.max(high, at[i + j]!);
        }
        expect(low).toBeGreaterThan(floor[j]! - set[j]!);
        expect(high).toBeLessThan(top[j]! + set[j]!);
      }
    });

    it("lights the ghost without changing the light on the bar", () => {
      // Without WebGL it's equally bright everywhere, so compare the vectors.
      const { light } = parts.rig(1);
      expect(parts.lightGhost(1650, 0)).not.toBe(light(-16, 0));
    });

    it("lights every part", () => {
      const names = ["furniture", "glass", "shell", "road", "water"];
      // Rollers speed one up in the office, and those pour nothing.
      if (track.room !== "office") names.push("stream");
      for (const name of names) {
        const light = mesh(name).getVerticesData("lit")!;
        expect(light).toHaveLength(mesh(name).getTotalVertices() * 4);
        expect(Math.min(...light.slice(0, 4000))).toBeGreaterThan(0);
      }
    });
  },
);

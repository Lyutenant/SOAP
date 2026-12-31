import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { frame } from "@soap/physics";
import { describe, expect, it } from "vitest";
import { courses } from "../../arcade/catalog";
import { Race } from "../../arcade/race";
import { StandIn } from "../../arcade/standIn";
import { plans } from "../plans";
import { RoomView } from "./view";

const DT = 1 / 60;

// `view.test.ts` checks the chase view.
describe.each(courses.map((c) => [c.title, c] as const))(
  "the other cameras on %s",
  { timeout: 30_000 },
  (_, track) => {
    it.each(
      (["Wide", "Soap cam", "Rear"] as const).flatMap((shot) => [
        { shot, calm: false },
        { shot, calm: true },
      ]),
    )(
      "keeps $shot between the road and the hoops (reduced motion: $calm)",
      ({ shot, calm }) => {
        const race = new Race(track, 0, "Sport", true);
        const view = new RoomView(new NullEngine(), plans[track.room], race);
        view.enter(race);
        view.rear = shot === "Rear";
        const { path } = race.loop;
        const { player } = race;
        const driver = new StandIn(2);
        const camera = view.scene.activeCamera!;
        const road = frame();
        const along = { Wide: -12, "Soap cam": -0.7, Rear: 7.7 }[shot];
        let tilt = 0;
        while (!player.lapTimes.length && race.elapsed < 120) {
          view.remember();
          race.step(driver.drive(race.loop, player.bar));
          if (race.ticks % 3) continue;
          const setting = shot === "Rear" ? "Chase" : shot;
          view.render(3 * DT, race.elapsed, setting, calm, 1, 0, true);
          path.sample(player.bar.distance + along, road);
          const from = camera.position.subtract(new Vector3(...road.at));
          const high = Vector3.Dot(from, new Vector3(...road.up)),
            side = Vector3.Dot(from, new Vector3(...road.right));
          expect(high).toBeGreaterThan(1.8);
          // The hoops bow in towards the top, 7.8 m up and 11.3 m to each side.
          const hoop = 0.6 + 7.2 * (1 - (side / 11.28) ** 4) ** 0.25;
          expect(hoop - high).toBeGreaterThan(0.5);

          const ahead = camera.getDirection(Vector3.Forward());
          const way = Vector3.Dot(ahead, new Vector3(...road.forward));
          if (shot === "Rear") expect(way).toBeLessThan(-0.6);
          else expect(way).toBeGreaterThan(0.6);
          tilt = Math.max(
            tilt,
            Math.abs(camera.getDirection(Vector3.Right()).y),
          );
          expect(camera.getDirection(Vector3.Up()).y).toBeGreaterThan(0);
        }
        expect(player.lapTimes).toHaveLength(1);
        if (calm) expect(tilt).toBeLessThan(0.001);
        else expect(tilt).toBeGreaterThan(0.3);
        view.dispose();
      },
    );
  },
);

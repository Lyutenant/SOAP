import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { frame } from "@soap/physics";
import { describe, expect, it } from "vitest";
import { courses } from "../../arcade/catalog";
import { Race } from "../../arcade/race";
import { StandIn } from "../../arcade/standIn";
import { plans } from "../plans";
import { DESKTOP, engineFor, SIDEWAYS, UPRIGHT } from "./testScreens";
import { RoomView, shotOf } from "./view";

const DT = 1 / 60;

// `view.test.ts` checks the chase view too.
const laps = courses.flatMap((track) => [
  [
    track.title,
    DESKTOP.on,
    track,
    DESKTOP,
    ["Wide", "Soap cam", "Rear"],
  ] as const,
  // The others are the same there.
  [track.title, SIDEWAYS.on, track, SIDEWAYS, ["Chase", "Wide"]] as const,
  [
    track.title,
    UPRIGHT.on,
    track,
    UPRIGHT,
    ["Chase", "Wide", "Soap cam", "Rear"],
  ] as const,
]);
describe.each(laps)(
  "the other cameras on %s, on %s",
  { timeout: 30_000 },
  (_title, _on, track, screen, shots) => {
    const start = () => new Race(track, 0, "Sport", true);
    const view = new RoomView(engineFor(screen), plans[track.room], start());
    view.phone = screen.phone;
    it.each(
      shots.flatMap((shot) => [
        { shot, calm: false },
        { shot, calm: true },
      ]),
    )(
      "keeps $shot between the road and the hoops (reduced motion: $calm)",
      ({ shot, calm }) => {
        const race = start();
        view.enter(race);
        view.rear = shot === "Rear";
        const { path } = race.loop;
        const { player } = race;
        const driver = new StandIn(2);
        const camera = view.scene.activeCamera!;
        const road = frame();
        const shape = screen.width / screen.height;
        const { reach } = shotOf(shot, screen.phone, shape);
        let tilt = 0;
        while (!player.lapTimes.length && race.elapsed < 120) {
          view.remember();
          race.step(driver.drive(race.loop, player.bar));
          if (race.ticks % 3) continue;
          const setting = shot === "Rear" ? "Chase" : shot;
          view.render(3 * DT, race.elapsed, setting, calm, 1, 0, true);
          path.sample(player.bar.distance - reach, road);
          const from = camera.position.subtract(new Vector3(...road.at));
          const high = Vector3.Dot(from, new Vector3(...road.up)),
            side = Vector3.Dot(from, new Vector3(...road.right));
          expect(high).toBeGreaterThan(1.8);
          // The hoops bow in towards the top, 7.8 m up and 11.3 m to each side.
          const hoop = 0.6 + 7.2 * (1 - (side / 11.28) ** 4) ** 0.25;
          expect(hoop - high).toBeGreaterThan(0.5);

          path.sample(player.bar.distance, road);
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
      },
    );
  },
);

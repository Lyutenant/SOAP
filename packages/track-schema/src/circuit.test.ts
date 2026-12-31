import { describe, it, expect } from "vitest";
import { parseCircuits } from "./circuit";

const points = Array.from({ length: 40 }, (_, i) => {
  const turn = (i * Math.PI) / 20;
  return [
    120 * Math.sin(turn),
    120 * Math.cos(turn),
    40 + 30 * Math.sin(turn),
    -20,
  ];
});
const ride = { speed: 50, grip: 2.8, jets: [[2, 6]], leaps: [[12, 14]] };
const track = {
  id: "ring",
  title: "Ring",
  room: "bathroom",
  laps: 3,
  width: 18,
  targets: [40, 48, 58],
  points,
  ride,
  features: [] as unknown[],
};
const reject = (circuit: object, message: string) =>
  expect(() => parseCircuits([circuit])).toThrow(message);

describe("built-in circuits", () => {
  it("validates an empty road and a populated one", () => {
    expect(parseCircuits([track])[0]!.ride).toEqual(ride);
    const features = [
      ["pad", 25, 0.2],
      ["ramp", 821, 0.5],
    ];
    expect(parseCircuits([{ ...track, features }])[0]!.features).toEqual(
      features,
    );
  });
  it("rejects unsafe or ambiguous content with a path", () => {
    reject({ ...track, script: "run()" }, "/0");
    reject({ ...track, ride: { ...ride, script: "run()" } }, "/0/ride");
    reject({ ...track, title: "<script>" }, "/0/title");
    reject({ ...track, id: "../../malformed" }, "/0/id");
    expect(() => parseCircuits([track, track])).toThrow("/1/id");
    reject({ ...track, features: [["remote", 56, 0]] }, "/0/features/0/0");
    reject({ ...track, features: [["pad", 98, -2]] }, "/0/features/0/2");
  });
  it("needs a room, a ride and a bank at each point", () => {
    reject({ ...track, ride: undefined }, "/0");
    reject({ ...track, room: "bath" }, "/0/room");
    const level = points.map((p) => p.slice(0, 3));
    reject({ ...track, points: level }, "/0/points/0");
  });
  it("blocks invalid sizes and medal times", () => {
    reject({ ...track, targets: [40, 40, 60] }, "/0/targets");
    reject({ ...track, width: 0 }, "/0/width");
  });
});

describe("the road of a circuit", () => {
  const change = (index: number, point: number[]) => ({
    ...track,
    points: points.map((p, i) => (i === index ? point : p)),
  });

  it("can't be broken, too steep, leaning too far or too long", () => {
    const [x, z, y] = points[9]!;
    reject(change(9, [x! + 40, z!, y!, 0]), "/0/points/8");
    reject(change(9, [x!, z!, 100, 0]), "/0/points/8");
    reject(change(9, [x!, z!, y!, 71]), "/0/points/9/3");
    const long = Array.from({ length: 256 }, (_, i) => {
      const turn = (i * Math.PI) / 128;
      return [490 * Math.sin(turn), 490 * Math.cos(turn), (i % 2) * 16, 0];
    });
    reject({ ...track, points: long }, "Too long at /0/points");
  });
  it("can't have a jet in a leap, back to front or past the last point", () => {
    const bad = (jets: number[][]) => ({ ...track, ride: { ...ride, jets } });
    reject(bad([[10, 13]]), "point 12");
    reject(bad([[6, 2]]), "point 6");
    reject(bad([[38, 40]]), "point 38");
    reject(
      bad([
        [2, 6],
        [5, 8],
      ]),
      "point 5",
    );
  });
  it("has its leaps in order, away from the grid", () => {
    const bad = (leaps: number[][]) => ({ ...track, ride: { ...ride, leaps } });
    reject(
      bad([
        [20, 22],
        [12, 14],
      ]),
      "Unordered leaps at /0/ride/leaps/1",
    );
    // Points are 19 m apart.
    reject(
      { ...bad([[1, 2]]), ride: { ...ride, jets: [], leaps: [[1, 2]] } },
      "/0/ride/leaps/0",
    );
    reject(bad([[36, 39]]), "No road for the grid at /0/ride/leaps/0");
  });
  it("has nothing on it in a leap, or so near that a jump ends there", () => {
    // The leap goes from 300 to 350 thousandths of a lap of 754 m.
    const place = (kind: string, at: number) => ({
      ...track,
      features: [[kind, at, 0]],
    });
    reject(place("block", 320), "Too near a leap at /0/features/0");
    reject(place("bubble", 355), "Too near a leap at /0/features/0");
    reject(place("ramp", 215), "Too near a leap at /0/features/0");
    expect(() => parseCircuits([place("block", 215)])).not.toThrow();
    expect(() => parseCircuits([place("ramp", 200)])).not.toThrow();
  });
});

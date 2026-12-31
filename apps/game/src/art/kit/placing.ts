import type { Point } from "../sculpt";
import { CM, type Hands } from "./plan";

/** Ways to put things in a room, which are drawn in centimetres. `put` stands
 * them anywhere. `against` sets them against a wall, so many units along it and
 * so many centimetres up. */
export function placing(
  { s, glass }: Hands,
  [x0, y0, z0]: Readonly<Point>,
  [x1, , z1]: Readonly<Point>,
) {
  /** Which way a wall faces, as a turn about Y, and where it is. */
  const walls = {
    west: { turn: Math.PI / 2, at: (z: number): Point => [x0, y0, z] },
    east: { turn: -Math.PI / 2, at: (z: number): Point => [x1, y0, z] },
    south: { turn: 0, at: (x: number): Point => [x, y0, z0] },
    north: { turn: Math.PI, at: (x: number): Point => [x, y0, z1] },
  };
  const put = (at: Point, turn: number, draw: () => void) =>
    s.group(
      at,
      [0, turn, 0],
      () => glass.group(at, [0, turn, 0], draw, CM),
      CM,
    );
  const against = (
    side: keyof typeof walls,
    along: number,
    height: number,
    draw: () => void,
  ) => {
    const { turn, at } = walls[side];
    const [x, y, z] = at(along);
    put([x, y + height * CM, z], turn, draw);
  };
  return { put, against };
}

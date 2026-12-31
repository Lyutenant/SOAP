import { frame, type Ride, type Vector } from "@soap/physics";

/** What the rails, the hoops and the camera need around the road: beside it,
 * above and below. */
const SIDE = 0.6;
const ABOVE = 8;
const BELOW = 1.3;
const CELL = 14;
const STEP = 1;

/** Tells whether something in the room would be in the way of the road. */
export class Clearance {
  private readonly cells = new Map<string, number[]>();

  private readonly side: number;

  constructor(private readonly ride: Ride) {
    const { path, width } = ride;
    this.side = width / 2 + SIDE;
    const f = frame();
    const reach = this.side + ABOVE;
    for (let d = 0; d < path.length; d += STEP) {
      const { at } = path.sample(d, f);
      const from = at.map((v) => Math.floor((v - reach) / CELL)),
        to = at.map((v) => Math.floor((v + reach) / CELL));
      for (let x = from[0]!; x <= to[0]!; x++)
        for (let y = from[1]!; y <= to[1]!; y++)
          for (let z = from[2]!; z <= to[2]!; z++) {
            const key = `${x},${y},${z}`;
            const cell = this.cells.get(key);
            if (cell) cell.push(d);
            else this.cells.set(key, [d]);
          }
    }
  }

  /** Whether a point is in the way, or closer than `margin` to it. */
  blocks(p: Readonly<Vector>, margin = 0) {
    const key = p.map((v) => Math.floor(v / CELL)).join();
    const f = frame();
    for (const d of this.cells.get(key) ?? []) {
      const { at, right, up, forward } = this.ride.path.sample(d, f);
      const x = p[0] - at[0],
        y = p[1] - at[1],
        z = p[2] - at[2];
      const along = x * forward[0] + y * forward[1] + z * forward[2];
      if (Math.abs(along) > STEP) continue;
      const side = x * right[0] + y * right[1] + z * right[2];
      if (Math.abs(side) > this.side + margin) continue;
      const height = x * up[0] + y * up[1] + z * up[2];
      if (height < ABOVE + margin && height > -BELOW - margin) return true;
    }
    return false;
  }
}

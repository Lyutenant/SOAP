import { frame, type Ride } from "@soap/physics";
import type { Point } from "../sculpt";

/** Places things on the road: X to the right of its middle, Y up from it and Z
 * down the road from `start`. They bend with the road. */
export class Lay {
  private readonly f = frame();
  constructor(
    private readonly ride: Ride,
    private readonly start: number,
  ) {}
  at(x: number, y: number, z: number): Point {
    const { at, up } = this.ride.path.sample(this.start + z, this.f, x);
    return at.map((v, k) => v + up[k]! * y) as Point;
  }
  /** Turns a direction at `z` in the same way. */
  way([x, y, z]: Readonly<Point>, along: number): Point {
    const { right, up, forward } = this.ride.path.sample(
      this.start + along,
      this.f,
    );
    return right.map((v, k) => v * x + up[k]! * y + forward[k]! * z) as Point;
  }
}

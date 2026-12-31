import type { Ride } from "./ride";
import { HALF_LENGTH, HALF_WIDTH, type Soap } from "./soap";

/** Steps that a mark stays on the road, which is one second. */
export const MARK_STEPS = 60;

/** The mark that one soap leaves: where it was at each step of the last second.
 * The arrays are rings, and `newest` is the last place written. */
class Trail {
  readonly distances = new Float64Array(MARK_STEPS + 1).fill(NaN);
  readonly offsets = new Float64Array(MARK_STEPS + 1);
  /** Half the width, or 0 where the soap left nothing. */
  readonly halves = new Float64Array(MARK_STEPS + 1);
  newest = 0;

  /** The place that was written `steps` ago. */
  ago(steps: number) {
    const place = this.newest - steps;
    return place < 0 ? place + MARK_STEPS + 1 : place;
  }
  add(distance: number, offset: number, half: number) {
    this.newest = (this.newest + 1) % (MARK_STEPS + 1);
    this.distances[this.newest] = distance;
    this.offsets[this.newest] = offset;
    this.halves[this.newest] = half;
  }
}

/** The marks on a ride, one behind each soap. A soap on the mark of another one
 * gets a push, so whoever follows closely can pass. */
export class Marks {
  readonly trails: readonly Trail[];
  /** Whose mark each soap was on in the last step, or -1. */
  readonly leaders: Int8Array;

  constructor(
    private readonly ride: Ride,
    soaps: number,
  ) {
    this.trails = Array.from({ length: soaps }, () => new Trail());
    this.leaders = new Int8Array(soaps).fill(-1);
  }

  /** Middle of the mark of soap `i` at this distance, if there is one. */
  lane(i: number, distance: number) {
    const trail = this.trails[i]!;
    const { distances, offsets, halves, newest } = trail;
    const { length } = this.ride;
    // The other soap can be a lap ahead or behind.
    const at =
      distance + length * Math.round((distances[newest]! - distance) / length);
    if (!(at < distances[newest]!)) return undefined;
    for (let steps = 1; steps <= MARK_STEPS; steps++) {
      const from = trail.ago(steps),
        to = trail.ago(steps - 1);
      const a = distances[from]!,
        b = distances[to]!;
      if (!(a <= at && at < b)) continue;
      if (!halves[from] || !halves[to]) return undefined;
      const share = (at - a) / (b - a);
      return offsets[from]! + (offsets[to]! - offsets[from]!) * share;
    }
    return undefined;
  }

  /** Whether soap `i` touches the mark of another soap. In the air it touches
   * nothing. Call it before the soap takes its step. */
  find(i: number, { distance, offset, flight }: Soap) {
    this.leaders[i] = -1;
    if (flight > 0) return false;
    for (let j = 0; j < this.trails.length; j++) {
      if (j === i) continue;
      const lane = this.lane(j, distance);
      if (lane === undefined || Math.abs(lane - offset) > 2 * HALF_WIDTH)
        continue;
      this.leaders[i] = j;
      return true;
    }
    return false;
  }

  /** Call it after the soap's step. The jets rinse marks off, there's no road in a
   * leap, and off a ramp the soap is above it. A soap that has finished or is
   * under a tap leaves nothing either, which only the race knows. */
  lay(i: number, soap: Soap, rinsed = false) {
    const { path, jets, leaps } = this.ride;
    const { distance, offset, broadside, flight } = soap;
    const bare =
      rinsed ||
      flight > 0 ||
      path.find(distance, jets) ||
      path.find(distance, leaps);
    const half = HALF_WIDTH + (HALF_LENGTH - HALF_WIDTH) * broadside;
    this.trails[i]!.add(distance, offset, bare ? 0 : half);
  }

  /** Wipes the mark of a soap that didn't slide to where it is now. */
  wipe(i: number) {
    this.trails[i]!.distances.fill(NaN);
  }
}

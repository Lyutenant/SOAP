import type { Ride } from "@soap/physics";
import type { Obstacle } from "../../arcade/race";
import type { Paint, Point, Sculpt } from "../sculpt";
import type { Daylight } from "./bake";
import type { ROADS } from "./surface";

/** Units per centimeter, for things drawn at their real size. A bar of soap is
 * 6 cm long. */
export const CM = 0.42;

/** Where a room's furniture is drawn. Glass is apart, because it's see-through. */
export interface Hands {
  s: Sculpt;
  glass: Sculpt;
}

/** What a stretch of road is made of. */
export interface Section {
  road: (typeof ROADS)[number];
  /** Steel has a color of its own. */
  paint: Paint;
  metal: Paint;
  rough: number;
  /** The blocks along the edges, which make the speed readable. */
  curb: [Paint, Paint];
}

/** Swings across the road, drawn downwards from its pivot. */
export interface Hanging {
  draw(s: Sculpt, length: number): void;
  /** What it hangs from, and how far below that its pivot is. */
  hook(s: Sculpt): void;
  drop: number;
}
/** Rolls across the road. Both are in centimeters. */
export interface Rolling {
  draw(s: Sculpt): void;
  radius: number;
}

/** Balls in a row that hang from a frame astride the road, in units. */
export interface Row {
  /** Stands on the middle of the road. */
  frame(s: Sculpt): void;
  /** Drawn downwards from where its strings meet the frame. */
  ball(s: Sculpt): void;
  /** From there to its underside. */
  length: number;
}

/** Everything that the kit has to know about a room. The road through it, the
 * cameras, the water, the foam and the marks are the same in every room. */
export interface Plan {
  /** Its size and its light. */
  light: Daylight;
  /** Sunlight, next to which the lamps look dim. */
  sunshine: Point;
  /** The color of the air outside, where nothing is drawn. */
  sky: Point;
  shell(s: Sculpt): void;
  furnish(hands: Hands): void;
  /** Where the room's reflections are seen from, and where its mirror hangs, if
   * it has one. */
  middle: Point;
  mirror?: Point;
  /** The road changes along the lap, so a road that crosses overhead can't be
   * mistaken for the one ahead. */
  sections: readonly Section[];
  /** The troughs that the jets run up, by turns, in the order of `jets` in
   * `rooms`. */
  troughs: readonly Section[];
  /** What the road looks like from below. Tiles are drawn on glazed surfaces. */
  under: { paint: Paint; look: number };
  /** Color of the air, and how much of it there is before things fade. */
  haze: { color: Point; density: number };
  /** Draw the pads, by the names in `rooms`. If one pours water on the road, it
   * returns that. */
  pads: Readonly<
    Record<string, (road: Sculpt, ride: Ride, pad: Obstacle) => Sculpt | void>
  >;
  /** Draws a ramp on the road, if the room has any. */
  ramp?(road: Sculpt, ride: Ride, ramp: Obstacle): void;
  /** Draw the spills, by the names in `rooms`. The seed makes each one
   * different. */
  spills: Readonly<
    Record<
      string,
      (road: Sculpt, ride: Ride, spill: Obstacle, seed: number) => void
    >
  >;
  /** What stands in the way, in centimeters, by the names in `rooms`. */
  standing: Readonly<Record<string, (s: Sculpt) => void>>;
  /** What moves across the road, by the names in `rooms`. */
  moving: Readonly<Record<string, Hanging | Rolling | Row>>;
}

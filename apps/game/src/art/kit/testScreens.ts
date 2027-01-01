import { NullEngine } from "@babylonjs/core/Engines/nullEngine";

interface Screen {
  on: string;
  width: number;
  height: number;
  phone: boolean;
}
/** The screens that the cameras are tested on, in pixels. */
export const DESKTOP: Screen = {
  on: "a desktop",
  width: 1440,
  height: 900,
  phone: false,
};
/** The narrowest. The others only show more at the sides. */
export const SIDEWAYS: Screen = {
  on: "a phone held sideways",
  width: 667,
  height: 331,
  phone: true,
};
/** What Safari leaves of it. */
export const UPRIGHT: Screen = {
  on: "a phone held upright",
  width: 402,
  height: 681,
  phone: true,
};

/** An engine that draws nothing, on a screen of this shape. */
export const engineFor = ({ width, height }: Screen) =>
  new NullEngine({
    renderWidth: width,
    renderHeight: height,
    textureSize: 512,
    deterministicLockstep: false,
    lockstepMaxSteps: 4,
  });

export { PHYSICS_STEP_HZ, PHYSICS_STEP_SECONDS } from "./fixedStep";

/** World gravity in m/s^2, Y-up. */
export const GRAVITY: readonly [number, number, number] = [0, -9.81, 0];

export type { MutableVec3 } from "./vec3";
export { vec3, set, copy, addScaled, scale, dot, length } from "./vec3";
export type { SurfaceModifier } from "./surface";
export { NEUTRAL_SURFACE_MODIFIER } from "./surface";
export type {
  SoapInput,
  SoapBodyState,
  SoapForces,
  SoapStepper,
} from "./controller";
export { createSoapBodyState, createSoapForces } from "./controller";
export type { ConsumableSoapConfig } from "./consumable";
export {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
  isStalledStep,
} from "./consumable";
export { Loop, pose, wrap, turnDelta } from "./loop";
export type { Pose } from "./loop";
export {
  Slider,
  racingInput,
  CLASSIC,
  bump,
  MINI_CHARGE,
  FULL_CHARGE,
  BOOST_CAP,
  BAR_RADIUS,
  AIR_TIME,
  TRICK_WINDOW,
  RAMP_HEIGHT,
} from "./slider";
export type { Handling, RacingInput } from "./slider";

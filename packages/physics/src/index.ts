export { PHYSICS_STEP_HZ, PHYSICS_STEP_SECONDS } from "./fixedStep";

/** World gravity in m/s^2, Y-up. */
export const GRAVITY: readonly [number, number, number] = [0, -9.81, 0];

export type { MutableVec3 } from "./vec3";
export { vec3, set, copy, addScaled, scale, dot, length } from "./vec3";
export type { SoapControllerConfig } from "./config";
export { DEFAULT_SOAP_CONTROLLER_CONFIG } from "./config";
export type { SurfaceModifier } from "./surface";
export { NEUTRAL_SURFACE_MODIFIER } from "./surface";
export type {
  SoapInput,
  SoapBodyState,
  SoapForces,
  SoapStepper,
} from "./controller";
export {
  SoapController,
  createSoapBodyState,
  createSoapForces,
} from "./controller";
export type { ConsumableSoapConfig } from "./consumable";
export {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
  isStalledStep,
} from "./consumable";

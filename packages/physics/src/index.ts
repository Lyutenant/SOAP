/** Fixed physics step rate. See docs/technical/PHYSICS.md. */
export const PHYSICS_STEP_HZ = 60;

/** Fixed physics step duration in seconds. */
export const PHYSICS_STEP_SECONDS = 1 / PHYSICS_STEP_HZ;

/** World gravity in m/s^2, Y-up. */
export const GRAVITY: readonly [number, number, number] = [0, -9.81, 0];

export type { MutableVec3 } from "./vec3";
export { vec3, set, copy, addScaled, scale, dot, length } from "./vec3";
export type { SoapControllerConfig } from "./config";
export { DEFAULT_SOAP_CONTROLLER_CONFIG } from "./config";
export type { SurfaceModifier } from "./surface";
export { NEUTRAL_SURFACE_MODIFIER } from "./surface";
export type { SoapInput, SoapBodyState, SoapForces } from "./controller";
export {
  SoapController,
  createSoapBodyState,
  createSoapForces,
} from "./controller";

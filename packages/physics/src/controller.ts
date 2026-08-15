import type { SurfaceModifier } from "./surface";
import type { MutableVec3 } from "./vec3";
import { vec3 } from "./vec3";

/** Player intent for one fixed step. All fields are normalized. */
export interface SoapInput {
  /**
   * -1 (full left) to 1 (full right). The consumable soap reads this as
   * the left/right analog brake (differential friction steering).
   */
  steer: number;
  /** 0 to 1. The game reads this as the boost button, not propulsion. */
  throttle: number;
  /** 0 to 1. The both-sided brake; also increases lateral grip ("grip"). */
  brake: number;
}

/** World-space rigid-body state read from the physics engine each step. */
export interface SoapBodyState {
  /** Unit vector along the soap's local forward axis. */
  forward: MutableVec3;
  /** Unit vector along the soap's local up axis. */
  up: MutableVec3;
  linearVelocity: MutableVec3;
  angularVelocity: MutableVec3;
}

/** World-space force and torque to apply at the center of mass for one step. */
export interface SoapForces {
  force: MutableVec3;
  torque: MutableVec3;
}

export function createSoapBodyState(): SoapBodyState {
  return {
    forward: vec3(0, 0, 1),
    up: vec3(0, 1, 0),
    linearVelocity: vec3(),
    angularVelocity: vec3(),
  };
}

export function createSoapForces(): SoapForces {
  return { force: vec3(), torque: vec3() };
}

/**
 * The per-fixed-step contract of a handling model, so the rig and the
 * test integrator can drive one without knowing its internals.
 */
export interface SoapStepper {
  step(
    state: SoapBodyState,
    input: SoapInput,
    out: SoapForces,
    surface?: Readonly<SurfaceModifier>,
  ): void;
}

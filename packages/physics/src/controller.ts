import { clamp } from "@soap/shared";
import type { SoapControllerConfig } from "./config";
import { NEUTRAL_SURFACE_MODIFIER, type SurfaceModifier } from "./surface";
import type { MutableVec3 } from "./vec3";
import { addScaled, copy, dot, length, set, vec3 } from "./vec3";

/** Player intent for one fixed step. All fields are normalized. */
export interface SoapInput {
  /** -1 (full left) to 1 (full right). */
  steer: number;
  /** 0 to 1. */
  throttle: number;
  /** 0 to 1. Brake also increases lateral grip ("grip" action). */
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
 * The per-fixed-step contract shared by every handling model, so the
 * rig and the test integrator can drive any of them interchangeably.
 */
export interface SoapStepper {
  step(
    state: SoapBodyState,
    input: SoapInput,
    out: SoapForces,
    surface?: Readonly<SurfaceModifier>,
  ): void;
}

/** Below this horizontal-heading magnitude the soap is on its side or end; propulsion and steering cut out. */
const MIN_HEADING_LENGTH = 1e-3;

/**
 * Computes propulsion, grip, steering, and stabilization as forces and
 * torques. The physics engine integrates them, so outputs are rates:
 * the controller never writes velocity, and steering only ever produces
 * torque — momentum persists through turns by construction.
 *
 * step() is allocation-free; call it only from the fixed-step loop.
 */
export class SoapController {
  private readonly headingH = vec3();
  private readonly velocityH = vec3();
  private readonly lateral = vec3();

  constructor(readonly config: SoapControllerConfig) {}

  step(
    state: SoapBodyState,
    input: SoapInput,
    out: SoapForces,
    surface: Readonly<SurfaceModifier> = NEUTRAL_SURFACE_MODIFIER,
  ): void {
    const cfg = this.config;
    const steer = clamp(input.steer, -1, 1);
    const throttle = clamp(input.throttle, 0, 1);
    const brake = clamp(input.brake, 0, 1);

    set(out.force, 0, 0, 0);
    set(out.torque, 0, 0, 0);

    // Horizontal heading. Degenerates when the soap stands on its side/end.
    set(this.headingH, state.forward.x, 0, state.forward.z);
    const headingLength = length(this.headingH);
    const hasHeading = headingLength > MIN_HEADING_LENGTH;
    if (hasHeading) {
      this.headingH.x /= headingLength;
      this.headingH.z /= headingLength;
    }

    set(this.velocityH, state.linearVelocity.x, 0, state.linearVelocity.z);
    const speed = length(this.velocityH);
    const forwardSpeed = hasHeading ? dot(this.velocityH, this.headingH) : 0;
    copy(this.lateral, this.velocityH);
    if (hasHeading) {
      addScaled(this.lateral, this.headingH, -forwardSpeed);
    }

    if (hasHeading) {
      // Propulsion, fading linearly to zero at the speed cap. Boost raises
      // both thrust and the cap; leaving a boost surface restores the cap,
      // so excess speed bleeds off through drag rather than a hard clamp.
      // A zero boost (dead surface) is zero propulsion, never 0/0 NaN.
      const boostedCap = cfg.maxForwardSpeed * surface.boostMultiplier;
      const capFactor =
        boostedCap > 0
          ? clamp(1 - Math.max(forwardSpeed, 0) / boostedCap, 0, 1)
          : 0;
      addScaled(
        out.force,
        this.headingH,
        throttle * cfg.propulsionForce * surface.boostMultiplier * capFactor,
      );

      // Brake drag against the forward velocity component.
      addScaled(
        out.force,
        this.headingH,
        -forwardSpeed * cfg.brakeDrag * brake * cfg.mass,
      );

      // Reverse: once (nearly) stopped, held brake backs the soap out,
      // fading to zero at the reverse speed cap. This is the recovery
      // path for head-on wedging (SOAP_HANDLING.md: brake/grip "helps
      // recovery"); at driving speeds brake stays a pure decelerator.
      if (forwardSpeed < cfg.reverseEngageSpeed) {
        const reverseCapFactor =
          cfg.maxReverseSpeed > 0
            ? clamp(1 - Math.max(-forwardSpeed, 0) / cfg.maxReverseSpeed, 0, 1)
            : 0;
        addScaled(
          out.force,
          this.headingH,
          -brake * cfg.reversePropulsionForce * reverseCapFactor,
        );
      }
    }

    // Baseline drag on all horizontal motion.
    addScaled(
      out.force,
      this.velocityH,
      -cfg.forwardDrag * surface.forwardDragMultiplier * cfg.mass,
    );

    // Lateral grip: gradual damping of sideways velocity, weaker at speed,
    // stronger under brake. This is what makes drift controllable.
    const grip =
      ((cfg.baseLateralGrip * surface.lateralGripMultiplier) /
        (1 + speed * cfg.gripSpeedFalloff)) *
      (1 + brake * cfg.brakeGripBoost);
    addScaled(out.force, this.lateral, -grip * cfg.mass);

    // Steering: yaw torque only, with authority fading at speed. The world
    // is right-handed Y-up (glTF), where positive yaw torque turns the nose
    // left (counterclockwise from above), so steering right is negative.
    if (hasHeading) {
      const authority = 1 / (1 + speed * cfg.steerSpeedFalloff);
      out.torque.y -=
        steer * cfg.steerTorque * surface.steeringMultiplier * authority;
    }
    out.torque.y += -state.angularVelocity.y * cfg.yawDamping;

    // Upright stabilization: spring toward world up, fading to zero beyond
    // the recovery angle so crashes can tumble instead of snapping upright.
    const cosTilt = state.up.y;
    const cosMax = Math.cos((cfg.uprightMaxAngleDeg * Math.PI) / 180);
    const springScale = clamp((cosTilt - cosMax) / (1 - cosMax), 0, 1);
    // cross(up, worldUp) with worldUp = (0, 1, 0)
    out.torque.x += -state.up.z * cfg.uprightSpring * springScale;
    out.torque.z += state.up.x * cfg.uprightSpring * springScale;

    // Roll/pitch damping caps tumbling speed.
    out.torque.x += -state.angularVelocity.x * cfg.uprightDamping;
    out.torque.z += -state.angularVelocity.z * cfg.uprightDamping;
  }
}

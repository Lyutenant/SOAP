import { clamp } from "@soap/shared";
import { PHYSICS_STEP_SECONDS } from "./fixedStep";
import type {
  SoapBodyState,
  SoapForces,
  SoapInput,
  SoapStepper,
} from "./controller";
import { NEUTRAL_SURFACE_MODIFIER, type SurfaceModifier } from "./surface";
import { addScaled, copy, dot, length, set, vec3 } from "./vec3";

/**
 * Tuning for the consumable-soap handling model (Model B). Prototype
 * status: see docs/game-design/HANDLING_EXPLORATION.md and plan 008.
 * All feel constants live here, none in the controller.
 */
export interface ConsumableSoapConfig {
  /** Soap body mass in kilograms (physics mass, not the wear resource). */
  mass: number;
  /** Baseline drag on horizontal velocity, in 1/s. */
  forwardDrag: number;
  /** Extra drag on the forward velocity component at full combined brake, in 1/s. */
  brakeDrag: number;
  /** Yaw torque in N·m at full one-sided brake and unit steering authority. */
  brakeSteerTorque: number;
  /** Shapes how friction-steering authority saturates with speed, in s/m. */
  brakeSteerSpeedFalloff: number;
  /** Lateral-velocity damping rate at standstill, in 1/s. */
  baseLateralGrip: number;
  /** How quickly lateral grip falls off with speed, in s/m. */
  gripSpeedFalloff: number;
  /** Fractional lateral-grip increase at full combined brake. */
  brakeGripBoost: number;
  /** Pad force in newtons per unit of surface boost above 1. */
  padForce: number;
  /** Forward speed in m/s at which a unit-strength pad's push fades to zero. */
  maxPadSpeed: number;
  /** Speed in m/s the game launches the soap with at the start (and restore-respawns). */
  launchSpeed: number;
  /** Wear per meter traveled at full one-sided brake, as a fraction of the bar. */
  brakeWearRate: number;
  /** Wear per meter traveled on a neutral surface, scaled by lateral grip. */
  rollingWearRate: number;
  /** Yaw angular-velocity damping, in N·m·s. */
  yawDamping: number;
  /** Upright-restoring spring torque, in N·m per unit of tilt. */
  uprightSpring: number;
  /** Roll/pitch angular-velocity damping, in N·m·s. */
  uprightDamping: number;
  /** Tilt angle in degrees beyond which the upright spring has faded to zero. */
  uprightMaxAngleDeg: number;
}

/**
 * Starting point for the A/B prototype; expected to change during feel
 * passes. Wear budget intuition: a ~90 s lap at ~3 m/s wears ~25% from
 * rolling contact, and full-brake grinding costs ~1%/m on top.
 */
export const DEFAULT_CONSUMABLE_SOAP_CONFIG: ConsumableSoapConfig = {
  mass: 0.1,
  forwardDrag: 0.15,
  brakeDrag: 2,
  brakeSteerTorque: 8e-4,
  brakeSteerSpeedFalloff: 0.35,
  baseLateralGrip: 4,
  gripSpeedFalloff: 0.3,
  brakeGripBoost: 1.5,
  padForce: 1.5,
  maxPadSpeed: 6,
  launchSpeed: 4,
  brakeWearRate: 0.01,
  rollingWearRate: 0.001,
  yawDamping: 1.2e-4,
  uprightSpring: 2e-4,
  uprightDamping: 5e-5,
  uprightMaxAngleDeg: 70,
};

/** Below this horizontal-heading magnitude the soap is on its side or end. */
const MIN_HEADING_LENGTH = 1e-3;

/**
 * Handling Model B: the soap is a consumable. No self-propulsion —
 * momentum comes from the start launch, gravity, and boost surfaces
 * read as acceleration pads. The existing SoapInput is reinterpreted:
 * steer -1/1 is the left/right analog brake, brake is both, throttle
 * is ignored. Asymmetric braking yaws the nose toward the harder-braked
 * side (differential friction); braking and rolling contact wear the
 * bar down (`massFraction`), scaled by the surface's lateral grip so
 * wet terrain wears slower than dry.
 *
 * step() is allocation-free; call it only from the fixed-step loop.
 */
export class ConsumableSoapController implements SoapStepper {
  private readonly headingH = vec3();
  private readonly velocityH = vec3();
  private readonly lateral = vec3();
  private wear = 0;

  constructor(readonly config: ConsumableSoapConfig) {}

  /** Remaining soap, 1 (fresh bar) down to 0 (worn away). */
  get massFraction(): number {
    return 1 - this.wear;
  }

  /** Restore worn soap (pickups); clamps at a fresh bar. */
  restore(amount: number): void {
    this.wear = clamp(this.wear - amount, 0, 1);
  }

  /** Reset to the given remaining fraction (spawn and zero-mass respawn). */
  resetMass(fraction = 1): void {
    this.wear = clamp(1 - fraction, 0, 1);
  }

  step(
    state: SoapBodyState,
    input: SoapInput,
    out: SoapForces,
    surface: Readonly<SurfaceModifier> = NEUTRAL_SURFACE_MODIFIER,
  ): void {
    const cfg = this.config;
    const steer = clamp(input.steer, -1, 1);
    const both = clamp(input.brake, 0, 1);
    // steer -1 is full left per SoapInput; the left pad brakes the left side.
    const brakeLeft = clamp(Math.max(-steer, 0) + both, 0, 1);
    const brakeRight = clamp(Math.max(steer, 0) + both, 0, 1);
    const combined = (brakeLeft + brakeRight) / 2;

    set(out.force, 0, 0, 0);
    set(out.torque, 0, 0, 0);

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
      // Acceleration pads: any surface boost above neutral pushes along
      // the heading, fading to zero at the pad speed cap — the model's
      // only propulsion besides gravity and the start launch.
      const padStrength = Math.max(surface.boostMultiplier - 1, 0);
      if (padStrength > 0) {
        const cap = cfg.maxPadSpeed * surface.boostMultiplier;
        const capFactor = clamp(1 - Math.max(forwardSpeed, 0) / cap, 0, 1);
        addScaled(
          out.force,
          this.headingH,
          cfg.padForce * padStrength * capFactor,
        );
      }

      // Combined brake drag against the forward velocity component.
      addScaled(
        out.force,
        this.headingH,
        -forwardSpeed * cfg.brakeDrag * combined * cfg.mass,
      );

      // Differential friction steering: one-sided drag yaws the nose
      // toward the braked side. Authority grows from zero with forward
      // speed (friction needs motion) and saturates. Positive yaw
      // torque turns the nose left in this right-handed Y-up world.
      const fwd = Math.max(forwardSpeed, 0);
      const authority = fwd / (1 + fwd * cfg.brakeSteerSpeedFalloff);
      out.torque.y +=
        (brakeLeft - brakeRight) *
        cfg.brakeSteerTorque *
        surface.steeringMultiplier *
        authority;
    }

    // Baseline drag on all horizontal motion.
    addScaled(
      out.force,
      this.velocityH,
      -cfg.forwardDrag * surface.forwardDragMultiplier * cfg.mass,
    );

    // Lateral grip, weaker at speed, stronger under brake (same drift
    // shape as the default model).
    const grip =
      ((cfg.baseLateralGrip * surface.lateralGripMultiplier) /
        (1 + speed * cfg.gripSpeedFalloff)) *
      (1 + combined * cfg.brakeGripBoost);
    addScaled(out.force, this.lateral, -grip * cfg.mass);

    out.torque.y += -state.angularVelocity.y * cfg.yawDamping;

    // Upright stabilization and tumble damping, as in the default model.
    const cosTilt = state.up.y;
    const cosMax = Math.cos((cfg.uprightMaxAngleDeg * Math.PI) / 180);
    const springScale = clamp((cosTilt - cosMax) / (1 - cosMax), 0, 1);
    out.torque.x += -state.up.z * cfg.uprightSpring * springScale;
    out.torque.z += state.up.x * cfg.uprightSpring * springScale;
    out.torque.x += -state.angularVelocity.x * cfg.uprightDamping;
    out.torque.z += -state.angularVelocity.z * cfg.uprightDamping;

    // Wear: grinding the brakes and rolling contact both consume the
    // bar, proportional to distance covered this step. Lateral grip is
    // the terrain-friction proxy, so wet (low grip) wears slowly.
    const wearRate =
      cfg.brakeWearRate * (brakeLeft + brakeRight) +
      cfg.rollingWearRate * surface.lateralGripMultiplier;
    this.wear = clamp(
      this.wear + wearRate * speed * PHYSICS_STEP_SECONDS,
      0,
      1,
    );
  }
}

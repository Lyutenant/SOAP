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
  /**
   * Forward speed in m/s where friction-steering authority peaks;
   * authority tapers off above it (fast = wider, more committed drifts).
   */
  brakeSteerPeakSpeed: number;
  /** Lateral-velocity damping rate at standstill, in 1/s. */
  baseLateralGrip: number;
  /** How quickly lateral grip falls off with speed, in s/m. */
  gripSpeedFalloff: number;
  /** Fractional lateral-grip increase at full both-sided (overlap) brake. */
  brakeGripBoost: number;
  /** Pad force in newtons per unit of surface boost above 1. */
  padForce: number;
  /** Forward speed in m/s at which a unit-strength pad's push fades to zero. */
  maxPadSpeed: number;
  /** Speed in m/s the game launches the soap with at the start and after respawns. */
  launchSpeed: number;
  /** Wear per meter traveled at full one-sided brake, as a fraction of the bar. */
  brakeWearRate: number;
  /** Wear per meter traveled on a neutral surface, scaled by lateral grip. */
  rollingWearRate: number;
  /** Horizontal speed in m/s below which the soap counts as stopped. */
  stallSpeed: number;
  /** Vertical speed in m/s above which the soap counts as falling, not stalled. */
  stallVerticalSpeed: number;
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
 * passes. Round-2 direction (owner, HANDLING_EXPLORATION.md): neutral
 * surfaces — zero baseline drag and zero rolling wear, so momentum is
 * preserved and the bar wears only when braking (~1%/m at full brake).
 */
export const DEFAULT_CONSUMABLE_SOAP_CONFIG: ConsumableSoapConfig = {
  mass: 0.1,
  forwardDrag: 0,
  brakeDrag: 2,
  // Round 3: 8e-4 was "extremely sensitive" on device — roughly 4x the
  // default model's authority at speed. Round 4 keeps the torque but
  // tapers authority above brakeSteerPeakSpeed and raises yawDamping,
  // so the peak yaw rate lands near ~130°/s instead of ~215°/s.
  brakeSteerTorque: 3e-4,
  brakeSteerPeakSpeed: 3,
  baseLateralGrip: 4,
  gripSpeedFalloff: 0.3,
  brakeGripBoost: 1.5,
  padForce: 1.5,
  maxPadSpeed: 6,
  launchSpeed: 4,
  brakeWearRate: 0.01,
  rollingWearRate: 0,
  stallSpeed: 0.2,
  stallVerticalSpeed: 0.5,
  // Round 4: doubled next to the taper — caps the terminal yaw rate and
  // stops the body's rotation sooner after the brake releases.
  yawDamping: 2e-4,
  uprightSpring: 2e-4,
  uprightDamping: 5e-5,
  uprightMaxAngleDeg: 70,
};

/** Below this horizontal-heading magnitude the soap is on its side or end. */
const MIN_HEADING_LENGTH = 1e-3;

/**
 * Model B fail-state predicate: one step counts toward stall death only
 * when the soap is stopped with no rescue in hand — a soap that is
 * falling or bouncing (vertical motion) is not stalled, and a stopped
 * soap holding boost charges waits for the player to burst out.
 * The caller owns the consecutive-step counter and its threshold.
 */
export function isStalledStep(
  config: Pick<ConsumableSoapConfig, "stallSpeed" | "stallVerticalSpeed">,
  horizontalSpeed: number,
  verticalSpeed: number,
  boostCharges: number,
): boolean {
  return (
    boostCharges === 0 &&
    horizontalSpeed < config.stallSpeed &&
    Math.abs(verticalSpeed) < config.stallVerticalSpeed
  );
}

/**
 * Handling Model B: the soap is a consumable. No self-propulsion —
 * momentum comes from the start launch, gravity, and boost surfaces
 * read as acceleration pads. The existing SoapInput is reinterpreted:
 * steer -1/1 is the left/right analog brake, brake is both, throttle
 * is ignored. Asymmetric braking yaws the nose toward the harder-braked
 * side (differential friction); braking wears the bar down
 * (`massFraction`). Optional rolling wear is still surface-scaled for
 * special terrain, but defaults to zero for neutral surfaces.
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
    // Only the both-sided component of braking adds lateral grip (round
    // 4): a one-sided brake must open a drift — body yaws, velocity
    // lags — not glue the velocity to the heading harder.
    const overlap = Math.min(brakeLeft, brakeRight);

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
      // speed (friction needs motion), peaks at brakeSteerPeakSpeed,
      // and tapers above it — going fast means wider, more committed
      // drifts (SOAP_HANDLING.md). Positive yaw torque turns the nose
      // left in this right-handed Y-up world.
      const fwd = Math.max(forwardSpeed, 0);
      const peakRatio = fwd / cfg.brakeSteerPeakSpeed;
      const authority = fwd / (1 + peakRatio * peakRatio);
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

    // Lateral grip, weaker at speed, stronger only under the both-sided
    // brake — the grip/recovery tool. Steering (one-sided braking) does
    // not add grip, so the drift it opens survives.
    const grip =
      ((cfg.baseLateralGrip * surface.lateralGripMultiplier) /
        (1 + speed * cfg.gripSpeedFalloff)) *
      (1 + overlap * cfg.brakeGripBoost);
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

    // Wear: grinding the brakes consumes the bar, proportional to
    // distance covered this step. Rolling wear is optional and uses
    // lateral grip as the terrain-friction proxy.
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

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
 * Tuning for the consumable-soap handling model — the accepted model
 * (docs/game-design/SOAP_HANDLING.md; HANDLING_EXPLORATION.md records
 * how it was reached). All feel constants live here, none in the
 * controller.
 */
export interface ConsumableSoapConfig {
  /** Soap body mass in kilograms (physics mass, not the wear resource). */
  mass: number;
  /**
   * Fixed inherent acceleration along the heading, in m/s² (round 5).
   * Together with `forwardDrag` it gives the emergent top speed
   * `cruiseAccel / forwardDrag`, which the soap converges to from
   * below (turn-scrub self-recovers) and from above (boost overspeed
   * decays); only items or booster terrain push past it.
   */
  cruiseAccel: number;
  /**
   * Extra cruise acceleration below the emergent cruise speed, as a
   * fraction of `cruiseAccel` at standstill fading linearly to zero at
   * cruise speed. Corner exits recover with time constant
   * 1/(forwardDrag·(1+boost)) instead of 1/forwardDrag, while the
   * cruise speed itself and decay from above (boost tails) are
   * untouched. Scaled down by the combined brake so the both-brake
   * floor stays put (owner report 2026-08-15: post-brake slow driving
   * felt boring).
   */
  recoveryAccelBoost: number;
  /** Speed-proportional drag on horizontal velocity, in 1/s. */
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
  /**
   * Weathervane torque in N·m: with the brakes released the nose
   * swings toward the velocity vector, so contact knocks straighten
   * out instead of being driven off-line by the cruise acceleration
   * (round 5). Any brake press disables it — held drift is untouched.
   */
  alignTorque: number;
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
 * The accepted control baseline (plan 008 rounds 4–5); expected to keep
 * moving during feel passes. Neutral surfaces — zero baseline wear, so
 * the bar wears only when braking (~1%/m at full brake).
 */
export const DEFAULT_CONSUMABLE_SOAP_CONFIG: ConsumableSoapConfig = {
  mass: 0.1,
  // Round 5 (supersedes the round-2 momentum-preservation rule):
  // auto-cruise at cruiseAccel / forwardDrag = 4 m/s = launchSpeed,
  // converging with τ = 1/forwardDrag = 2 s. Full both-sided braking
  // floors out at cruiseAccel / (forwardDrag + brakeDrag) = 0.8 m/s —
  // the soap never fully stops on open ground.
  cruiseAccel: 2,
  // Recovery time constant below cruise: 2 s → 0.8 s.
  recoveryAccelBoost: 1.5,
  forwardDrag: 0.5,
  brakeDrag: 2,
  // Round 3: 8e-4 was "extremely sensitive" on device — roughly 4x the
  // default model's authority at speed. Round 4 keeps the torque but
  // tapers authority above brakeSteerPeakSpeed and raises yawDamping,
  // so the peak yaw rate lands near ~130°/s instead of ~215°/s.
  brakeSteerTorque: 3e-4,
  brakeSteerPeakSpeed: 3,
  alignTorque: 8e-4,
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
 * Fail-state predicate: one step counts toward stall death when
 * the soap is stopped; a soap that is falling or bouncing (vertical
 * motion) is not stalled. Since round 5 the cruise acceleration makes
 * open-ground stops impossible, so a sustained stop can only mean the
 * soap is pinned nose-first against geometry — where brake steering
 * has no authority and a boost fires into the wall, so waiting for a
 * player rescue (the round-3 charge gate) would be a trap. The caller
 * owns the consecutive-step counter and its threshold.
 */
export function isStalledStep(
  config: Pick<ConsumableSoapConfig, "stallSpeed" | "stallVerticalSpeed">,
  horizontalSpeed: number,
  verticalSpeed: number,
): boolean {
  return (
    horizontalSpeed < config.stallSpeed &&
    Math.abs(verticalSpeed) < config.stallVerticalSpeed
  );
}

/**
 * The soap handling model: the soap is a consumable that auto-cruises. A fixed
 * inherent acceleration against speed-proportional drag converges the
 * soap to an emergent top speed (round 5); gravity, boost surfaces
 * (read as acceleration pads), and the start launch push past or start
 * it. The existing SoapInput is reinterpreted: steer -1/1 is the
 * left/right analog brake, brake is both, throttle is ignored.
 * Asymmetric braking yaws the nose toward the harder-braked side
 * (differential friction); braking wears the bar down (`massFraction`).
 * Optional rolling wear is still surface-scaled for special terrain,
 * but defaults to zero for neutral surfaces.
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
      // Inherent cruise acceleration (round 5): always on, so scrubbed
      // speed self-restores and the soap cannot strand. The baseline
      // drag below caps the emergent top speed. Below cruise speed a
      // recovery boost (fading to zero exactly at cruise, so the
      // equilibrium stays A/D) snaps corner exits back; the combined
      // brake scales it away so braking still floors where it always
      // did.
      const cruiseSpeed = cfg.cruiseAccel / cfg.forwardDrag;
      const recovery =
        cfg.recoveryAccelBoost *
        Math.max(0, 1 - Math.max(forwardSpeed, 0) / cruiseSpeed) *
        (1 - combined);
      addScaled(
        out.force,
        this.headingH,
        cfg.cruiseAccel * (1 + recovery) * cfg.mass,
      );

      // Acceleration pads: any surface boost above neutral pushes along
      // the heading, fading to zero at the pad speed cap.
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

      // Weathervane: brakes released, the nose swings toward the
      // velocity vector (cross_y = sin of the heading→velocity angle),
      // fading in with speed. Any brake press hands the nose fully to
      // the player, so held drift keeps its round-4 feel.
      const alignScale = 1 - Math.max(brakeLeft, brakeRight);
      if (alignScale > 0 && speed > cfg.stallSpeed) {
        const crossY =
          (this.headingH.z * this.velocityH.x -
            this.headingH.x * this.velocityH.z) /
          speed;
        out.torque.y +=
          cfg.alignTorque * crossY * alignScale * (speed / (1 + speed));
      }
    }

    // Speed-proportional drag on all horizontal motion: the other half
    // of the auto-cruise pair. The surface multiplier scales it, so
    // friction terrain lowers the local top speed and slick raises it.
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

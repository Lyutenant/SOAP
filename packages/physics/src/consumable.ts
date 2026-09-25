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
 * The soap bar's collider box in meters — the one source of truth for
 * the body size (the physics body, the visual that scales from it, the
 * test integrator's inertia, the bot's ride height). 2026-09-24: 1.4×
 * the plan-008 bar (0.05 × 0.025 × 0.08) after the owner's device pass
 * ("the soap feels too small"); `mass` and every inertia-scaled torque
 * in DEFAULT_CONSUMABLE_SOAP_CONFIG moved with it.
 */
export const SOAP_SIZE: Readonly<{
  width: number;
  height: number;
  depth: number;
}> = { width: 0.07, height: 0.035, depth: 0.112 };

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
   * untouched. Scaled away by the brake friction so the full-brake
   * floor stays put (owner report 2026-08-15: post-brake slow driving
   * felt boring).
   */
  recoveryAccelBoost: number;
  /** Speed-proportional drag on horizontal velocity, in 1/s. */
  forwardDrag: number;
  /**
   * Extra drag on the forward velocity component at full brake, in
   * 1/s. Scaled by the brake friction `brake^brakeCurve`.
   */
  brakeDrag: number;
  /**
   * Exponent shaping the brake input into friction for drag and wear
   * (2026-09-24): a light brake is a gentle scrub, a full brake bites
   * hard. Lateral grip reads the brake linearly — a light touch
   * already tightens the line without costing much speed or bar.
   */
  brakeCurve: number;
  /**
   * Target yaw rate in rad/s at full steer and peak authority
   * (2026-09-24: steering is a direct yaw input, decoupled from the
   * brake). Authority is `2r / (1 + r²)` with r = speed /
   * `steerPeakSpeed`: zero at a standstill, 1 at the peak, gently
   * tapering above it (fast = wider, more committed arcs).
   */
  steerYawRate: number;
  /** Horizontal speed in m/s where steering authority peaks. */
  steerPeakSpeed: number;
  /**
   * Yaw servo gain in N·m·s: yaw torque = gain × (target − actual yaw
   * rate). With the steer released the target is the weathervane's,
   * so this is also the yaw damping. The response time constant is
   * yaw inertia / gain — about 0.05 s for SOAP_SIZE at `mass`, so the
   * nose reaches ~90% of a new target within 0.12 s.
   */
  yawResponse: number;
  /**
   * Weathervane target yaw rate in rad/s per unit sin(drift angle):
   * with the steer released the nose swings toward the velocity vector
   * (fading in with speed), so contact knocks straighten out instead
   * of being driven off-line by the cruise acceleration (round 5).
   * Faded out by |steer| — a held turn keeps its drift.
   */
  alignYawRate: number;
  /** Lateral-velocity damping rate at standstill, in 1/s. */
  baseLateralGrip: number;
  /** How quickly lateral grip falls off with speed, in s/m. */
  gripSpeedFalloff: number;
  /** Fractional lateral-grip increase at full brake (the grip tool). */
  brakeGripBoost: number;
  /**
   * Fraction of the speed the (unbraked) lateral grip scrubs off that
   * is handed back along the heading, 0..1 (2026-09-24). Without it a
   * full-lock turn bled the soap from 5.5 to ~3.5 m/s — steering felt
   * like braking again. The drift still lags and still slides; it just
   * keeps most of its speed, and the brake stays the way to slow down.
   */
  gripRetention: number;
  /** Pad force in newtons per unit of surface boost above 1. */
  padForce: number;
  /** Forward speed in m/s at which a unit-strength pad's push fades to zero. */
  maxPadSpeed: number;
  /** Speed in m/s the game launches the soap with at the start and after respawns. */
  launchSpeed: number;
  /**
   * Wear per meter traveled at full brake, as a fraction of the bar;
   * scaled by the brake friction `brake^brakeCurve`. Braking is the
   * only source of wear on neutral terrain.
   */
  brakeWearRate: number;
  /** Wear per meter traveled on a neutral surface, scaled by lateral grip. */
  rollingWearRate: number;
  /** Horizontal speed in m/s below which the soap counts as stopped. */
  stallSpeed: number;
  /** Vertical speed in m/s above which the soap counts as falling, not stalled. */
  stallVerticalSpeed: number;
  /** Upright-restoring spring torque, in N·m per unit of tilt. */
  uprightSpring: number;
  /** Roll/pitch angular-velocity damping, in N·m·s. */
  uprightDamping: number;
  /** Tilt angle in degrees beyond which the upright spring has faded to zero. */
  uprightMaxAngleDeg: number;
}

/**
 * The control baseline, expected to keep moving during feel passes.
 * 2026-09-24 (owner device pass on plan 011): steering and braking are
 * separate inputs, cruise is faster, turning is snappier, and the bar
 * is 1.4× bigger. Neutral surfaces — zero baseline wear, so the bar
 * wears only when braking (2%/m at full brake).
 */
export const DEFAULT_CONSUMABLE_SOAP_CONFIG: ConsumableSoapConfig = {
  // 1.4³ × the plan-008 0.1 kg, so the bigger bar weighs like one.
  // Yaw/roll inertia grow 1.4⁵ ≈ 5.4×; the torque gains below carry
  // that factor.
  mass: 0.27,
  // Auto-cruise at cruiseAccel / forwardDrag = 5.5 m/s = launchSpeed
  // (was 4: "even at top speed it does not feel fast"), converging
  // with τ = 1/forwardDrag = 2 s. Full braking floors out at
  // cruiseAccel / (forwardDrag + brakeDrag) ≈ 0.83 m/s — the soap
  // never fully stops on open ground.
  cruiseAccel: 2.75,
  // Recovery time constant below cruise: 2 s → 0.8 s.
  recoveryAccelBoost: 1.5,
  forwardDrag: 0.5,
  brakeDrag: 2.8,
  brakeCurve: 2,
  // ~178°/s at cruise (the brake-steer model peaked near 130°/s after
  // a slow ramp): full steer at cruise holds a ~1.65 m radius at ~5 m/s;
  // braked down to 2.5 m/s it is ~1 m, on a 9 m/s boost ~3.5 m.
  steerYawRate: 3.1,
  steerPeakSpeed: 5,
  yawResponse: 8e-3,
  alignYawRate: 4,
  // Grip high enough that a turn carries the soap around the corner
  // (~8/s at cruise, drift ~20° in a full-lock turn), low enough that
  // the slide stays visible and grows with speed (~17° entering at
  // 3 m/s, ~24° at 9 m/s).
  baseLateralGrip: 20,
  gripSpeedFalloff: 0.3,
  brakeGripBoost: 1.5,
  gripRetention: 0.9,
  // Pads scale with the cruise: the same push per kilogram × 5.5/4,
  // capped at 8.25 m/s × boost multiplier (was 6).
  padForce: 5.5,
  maxPadSpeed: 8.25,
  launchSpeed: 5.5,
  brakeWearRate: 0.02,
  rollingWearRate: 0,
  stallSpeed: 0.2,
  stallVerticalSpeed: 0.5,
  // Plan-008 values × the 5.4× inertia growth, same tilt response.
  uprightSpring: 1.1e-3,
  uprightDamping: 2.7e-4,
  uprightMaxAngleDeg: 70,
};

/** Below this horizontal-heading magnitude the soap is on its side or end. */
const MIN_HEADING_LENGTH = 1e-3;

/**
 * Fail-state predicate: one step counts toward stall death when
 * the soap is stopped; a soap that is falling or bouncing (vertical
 * motion) is not stalled. Since round 5 the cruise acceleration makes
 * open-ground stops impossible, so a sustained stop can only mean the
 * soap is pinned nose-first against geometry — where steering has no
 * authority (it needs speed) and a boost fires into the wall, so
 * waiting for a player rescue (the round-3 charge gate) would be a
 * trap. The caller owns the consecutive-step counter and its threshold.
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
 * The soap handling model: the soap is a consumable that auto-cruises.
 * A fixed inherent acceleration against speed-proportional drag
 * converges the soap to an emergent top speed (round 5); gravity, boost
 * surfaces (read as acceleration pads), and the start launch push past
 * or start it. SoapInput (2026-09-24): steer -1..1 is a direct yaw
 * input — it turns the nose and neither slows nor wears the soap;
 * brake 0..1 is friction — forward drag, extra lateral grip, and the
 * only wear; throttle is ignored (the game reads it as the boost
 * button). The velocity is never rotated directly: lateral grip pulls
 * it toward the nose, so a turn opens a drift that grows with speed.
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
    const brake = clamp(input.brake, 0, 1);
    // Brake friction for drag and wear: light = gentle scrub, full = hard.
    const friction = Math.pow(brake, cfg.brakeCurve);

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

    // Target yaw rate: the yaw servo below drives the body toward it.
    let targetYawRate = 0;
    if (hasHeading) {
      // Inherent cruise acceleration (round 5): always on, so scrubbed
      // speed self-restores and the soap cannot strand. The baseline
      // drag below caps the emergent top speed. Below cruise speed a
      // recovery boost (fading to zero exactly at cruise, so the
      // equilibrium stays A/D) snaps corner exits back; the brake
      // friction scales it away so braking still floors where it did.
      const cruiseSpeed = cfg.cruiseAccel / cfg.forwardDrag;
      const recovery =
        cfg.recoveryAccelBoost *
        Math.max(0, 1 - Math.max(forwardSpeed, 0) / cruiseSpeed) *
        (1 - friction);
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

      // Brake drag against the forward velocity component.
      addScaled(
        out.force,
        this.headingH,
        -forwardSpeed * cfg.brakeDrag * friction * cfg.mass,
      );

      // Steering: a direct yaw-rate command. Authority grows from zero
      // at a standstill, peaks at steerPeakSpeed and tapers gently
      // above it — going fast means wider, more committed arcs
      // (SOAP_HANDLING.md). Positive yaw turns the nose left in this
      // right-handed Y-up world; steer -1 is full left.
      const ratio = speed / cfg.steerPeakSpeed;
      const authority = (2 * ratio) / (1 + ratio * ratio);
      targetYawRate =
        -steer * cfg.steerYawRate * surface.steeringMultiplier * authority;

      // Weathervane: with the steer released the nose swings toward the
      // velocity vector (cross_y = sin of the heading→velocity angle),
      // fading in with speed. A held turn keeps its drift.
      const alignScale = 1 - Math.abs(steer);
      if (alignScale > 0 && speed > cfg.stallSpeed) {
        const crossY =
          (this.headingH.z * this.velocityH.x -
            this.headingH.x * this.velocityH.z) /
          speed;
        targetYawRate +=
          cfg.alignYawRate * crossY * alignScale * (speed / (1 + speed));
      }
    }

    // Yaw servo: also the yaw damping when the target is zero.
    out.torque.y += (targetYawRate - state.angularVelocity.y) * cfg.yawResponse;

    // Speed-proportional drag on all horizontal motion: the other half
    // of the auto-cruise pair. The surface multiplier scales it, so
    // friction terrain lowers the local top speed and slick raises it.
    addScaled(
      out.force,
      this.velocityH,
      -cfg.forwardDrag * surface.forwardDragMultiplier * cfg.mass,
    );

    // Lateral grip, weaker at speed — the velocity follows the nose
    // with a lag, which is the drift. The brake adds grip linearly
    // (the grip/recovery tool: glue the path back to the nose).
    const grip =
      ((cfg.baseLateralGrip * surface.lateralGripMultiplier) /
        (1 + speed * cfg.gripSpeedFalloff)) *
      (1 + brake * cfg.brakeGripBoost);
    addScaled(out.force, this.lateral, -grip * cfg.mass);
    // Grip speed retention: the power the unbraked grip removes from the
    // lateral slide (m·g·v_lat²) is partly returned along the heading,
    // scaled by cos(drift) so a sideways spin gains nothing.
    if (hasHeading && forwardSpeed > 0 && speed > cfg.stallSpeed) {
      const baseGrip =
        (cfg.baseLateralGrip * surface.lateralGripMultiplier) /
        (1 + speed * cfg.gripSpeedFalloff);
      const lateralSq = speed * speed - forwardSpeed * forwardSpeed;
      addScaled(
        out.force,
        this.headingH,
        (cfg.gripRetention * baseGrip * lateralSq * forwardSpeed * cfg.mass) /
          (speed * speed),
      );
    }

    // Upright stabilization and tumble damping.
    const cosTilt = state.up.y;
    const cosMax = Math.cos((cfg.uprightMaxAngleDeg * Math.PI) / 180);
    const springScale = clamp((cosTilt - cosMax) / (1 - cosMax), 0, 1);
    out.torque.x += -state.up.z * cfg.uprightSpring * springScale;
    out.torque.z += state.up.x * cfg.uprightSpring * springScale;
    out.torque.x += -state.angularVelocity.x * cfg.uprightDamping;
    out.torque.z += -state.angularVelocity.z * cfg.uprightDamping;

    // Wear: braking grinds the bar, proportional to the brake friction
    // and the distance covered this step. Steering never wears it.
    // Rolling wear is optional and uses lateral grip as the
    // terrain-friction proxy.
    const wearRate =
      cfg.brakeWearRate * friction +
      cfg.rollingWearRate * surface.lateralGripMultiplier;
    this.wear = clamp(
      this.wear + wearRate * speed * PHYSICS_STEP_SECONDS,
      0,
      1,
    );
  }
}

/**
 * Tuning parameters for the soap controller. All handling behavior is
 * expressed through this configuration; the controller contains no
 * hard-coded feel constants. See docs/game-design/SOAP_HANDLING.md.
 */
export interface SoapControllerConfig {
  /** Soap mass in kilograms. */
  mass: number;
  /** Propulsion force in newtons at zero speed and full throttle. */
  propulsionForce: number;
  /** Forward speed in m/s at which propulsion fades to zero. */
  maxForwardSpeed: number;
  /** Baseline drag on horizontal velocity, in 1/s. */
  forwardDrag: number;
  /** Extra drag on the forward velocity component at full brake, in 1/s. */
  brakeDrag: number;
  /** Forward speed in m/s below which holding brake engages reverse. */
  reverseEngageSpeed: number;
  /** Reverse propulsion force in newtons at standstill and full brake. */
  reversePropulsionForce: number;
  /** Reverse speed in m/s at which reverse propulsion fades to zero. */
  maxReverseSpeed: number;
  /** Lateral-velocity damping rate at standstill, in 1/s. Higher = grippier. */
  baseLateralGrip: number;
  /** How quickly lateral grip falls off with speed, in s/m. Higher = driftier at speed. */
  gripSpeedFalloff: number;
  /** Fractional lateral-grip increase at full brake. */
  brakeGripBoost: number;
  /** Steering yaw torque in N·m at zero speed and full steer input. */
  steerTorque: number;
  /** How quickly steering authority falls off with speed, in s/m. */
  steerSpeedFalloff: number;
  /** Yaw angular-velocity damping, in N·m·s. */
  yawDamping: number;
  /** Upright-restoring spring torque, in N·m per unit of tilt (sin of tilt angle). */
  uprightSpring: number;
  /** Roll/pitch angular-velocity damping, in N·m·s. */
  uprightDamping: number;
  /** Tilt angle in degrees beyond which the upright spring has faded to zero. */
  uprightMaxAngleDeg: number;
}

/**
 * Starting point tuned for a 0.1 kg, 8 cm soap. Everything here is expected
 * to change during feel passes; regression tests assert relationships, not
 * these exact values.
 */
export const DEFAULT_SOAP_CONTROLLER_CONFIG: SoapControllerConfig = {
  mass: 0.1,
  propulsionForce: 0.6,
  maxForwardSpeed: 4,
  forwardDrag: 0.3,
  brakeDrag: 2,
  reverseEngageSpeed: 0.3,
  reversePropulsionForce: 0.3,
  maxReverseSpeed: 1.2,
  baseLateralGrip: 4,
  gripSpeedFalloff: 0.3,
  brakeGripBoost: 1.5,
  steerTorque: 6e-4,
  steerSpeedFalloff: 0.25,
  yawDamping: 1.2e-4,
  uprightSpring: 2e-4,
  uprightDamping: 5e-5,
  uprightMaxAngleDeg: 70,
};

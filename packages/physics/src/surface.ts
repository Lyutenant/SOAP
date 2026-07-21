/**
 * Per-step handling modifier for the surface under the soap. The caller
 * (surface detection lives outside this package) owns the instance and
 * passes it to SoapController.step; the controller never mutates it.
 * See docs/game-design/SURFACES_AND_HAZARDS.md.
 */
export interface SurfaceModifier {
  /** Scales lateral-velocity damping. <1 = driftier (wet porcelain). */
  lateralGripMultiplier: number;
  /** Scales baseline horizontal drag. */
  forwardDragMultiplier: number;
  /** Scales steering yaw torque. */
  steeringMultiplier: number;
  /** Scales propulsion force and the forward speed cap. >1 = boost. */
  boostMultiplier: number;
}

/** Modifier that leaves handling exactly as configured. */
export const NEUTRAL_SURFACE_MODIFIER: Readonly<SurfaceModifier> = {
  lateralGripMultiplier: 1,
  forwardDragMultiplier: 1,
  steeringMultiplier: 1,
  boostMultiplier: 1,
};

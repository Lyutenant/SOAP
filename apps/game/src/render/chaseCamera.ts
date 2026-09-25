import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";

/**
 * Chase framing for the portrait frame (docs/game-design/OVERVIEW.md):
 * a tall frame shows ~0.46x the horizontal angle of the old landscape
 * one, so the camera sits further back, more overhead, and with a wider
 * vertical fov (Babylon's fov is the vertical angle) to keep the
 * corridor ahead readable; it follows fast because corners exit the
 * narrow frame sooner. Desktop shares the tuning: the un-rotated fill
 * layout just shows more of the sides in a wide window.
 */
export const CAMERA = {
  radius: 1.6,
  beta: 1.1, // polar angle from +Y
  /** How fast the camera swings behind the soap's heading, per second. */
  followRate: 3.5,
  fov: 0.9,
  /**
   * Look-ahead: seconds of horizontal velocity the camera target leads
   * the soap by, clamped to lookAheadMax meters (plan 010). The clamp is
   * bounded by the frame: the camera hangs radius·sin(beta) ≈ 1.38 m
   * behind the target, so a lead past ~0.9 m drops the soap out of the
   * bottom of the frame. 0.5 keeps it in the lower third at cruise.
   */
  lookAheadTime: 0.35,
  lookAheadMax: 0.5,
  /**
   * Speed feel: the vertical fov widens with speed (fraction of
   * `fovFullSpeed`), up to `fovSpeedKick` radians on top of `fov` —
   * low, close, and widening is what makes a chase cam feel fast.
   */
  fovSpeedKick: 0.3,
  fovFullSpeed: 8,
  /**
   * Landscape windows (desktop): the portrait tuning shows a very wide
   * horizontal angle there and the soap reads tiny, so wide frames
   * narrow the vertical fov and pull the camera in a little.
   */
  landscapeFov: 0.72,
  landscapeRadius: 1.4,
  /**
   * Portrait frames lift the soap toward the middle of the screen: the
   * bottom ~27% belongs to the thumb pad and boost button, and a soap
   * framed there hides behind them. View-space meters at the target.
   */
  portraitScreenLift: 0.3,
};

/**
 * Code-owned chase camera: no attachControl, so touches and mouse
 * gestures (pinch, drag-orbit, wheel) can never move it during driving.
 * update() is allocation-free.
 */
/**
 * Returns the distance (m) from `from` along `direction` (unit) to the
 * first blocking surface within `maxDistance`, or Infinity.
 */
export type OcclusionProbe = (
  from: Vector3,
  direction: Vector3,
  maxDistance: number,
) => number;

export class ChaseCamera {
  readonly camera: ArcRotateCamera;
  private readonly lookAhead = new Vector3();
  private shake = 0;
  private fovKick = 0;
  private time = 0;
  private radius = CAMERA.radius;
  private readonly toCamera = new Vector3();
  /** Current look-ahead lead in meters (debug readout). */
  lead = 0;
  /**
   * Attract/title framing: pulled far back and up, swaying slowly
   * around the soap so the scenery, not the soap, fills the frame.
   */
  cinematic = false;

  constructor(
    scene: Scene,
    target: Vector3,
    /** Keeps the camera out of walls and floors (track collision). */
    private readonly occlusion?: OcclusionProbe,
  ) {
    this.camera = new ArcRotateCamera(
      "camera",
      -Math.PI / 2,
      CAMERA.beta,
      CAMERA.radius,
      target.clone(),
      scene,
    );
    this.camera.minZ = 0.01;
    this.camera.maxZ = 400;
    this.camera.fov = CAMERA.fov;
  }

  /** Add screen shake (impacts). Decays on its own. */
  kick(amount: number): void {
    this.shake = Math.min(1, this.shake + amount);
  }

  /** Snap behind a heading (spawn/respawn) so the camera does not swing in. */
  snap(position: Vector3, heading: Vector3): void {
    this.camera.target.copyFrom(position);
    if (heading.x * heading.x + heading.z * heading.z > 1e-6) {
      this.camera.alpha = Math.atan2(-heading.z, -heading.x);
    }
  }

  update(
    dt: number,
    position: Vector3,
    velocity: Vector3,
    heading: Vector3,
  ): void {
    this.time += dt;
    // Target leads along the horizontal velocity; a respawn zeroes it.
    this.lookAhead
      .set(velocity.x, 0, velocity.z)
      .scaleInPlace(CAMERA.lookAheadTime);
    const lead = this.lookAhead.length();
    if (lead > CAMERA.lookAheadMax) {
      this.lookAhead.scaleInPlace(CAMERA.lookAheadMax / lead);
    }
    this.lead = Math.min(lead, CAMERA.lookAheadMax);
    this.camera.target.copyFrom(position).addInPlace(this.lookAhead);

    // Swing behind the heading (shortest arc) so the corridor stays in frame.
    if (heading.x * heading.x + heading.z * heading.z > 1e-6) {
      const desiredAlpha = Math.atan2(-heading.z, -heading.x);
      const delta = desiredAlpha - this.camera.alpha;
      const shortest = Math.atan2(Math.sin(delta), Math.cos(delta));
      this.camera.alpha += shortest * Math.min(1, CAMERA.followRate * dt);
    }

    // Speed feel: widen the fov above cruise (boosts, downhill).
    const speed = Math.hypot(velocity.x, velocity.z);
    const kickTarget =
      CAMERA.fovSpeedKick * Math.min(1.15, speed / CAMERA.fovFullSpeed);
    this.fovKick += (kickTarget - this.fovKick) * Math.min(1, dt * 4);
    const landscape = Math.min(
      1,
      Math.max(
        0,
        (this.camera.getEngine().getAspectRatio(this.camera) - 1) / 0.6,
      ),
    );
    this.camera.fov =
      CAMERA.fov +
      (CAMERA.landscapeFov - CAMERA.fov) * landscape +
      this.fovKick;
    const wanted =
      (CAMERA.radius + (CAMERA.landscapeRadius - CAMERA.radius) * landscape) *
      (this.cinematic ? 2.3 : 1);
    this.camera.beta = this.cinematic ? 0.92 : CAMERA.beta;
    if (this.cinematic) {
      this.camera.alpha += Math.sin(this.time * 0.23) * 0.35 * dt;
    }
    // Pull in (fast) when geometry sits between soap and camera, ease
    // back out (slowly) when it clears, so curbs and ramps never fill
    // the frame or trap the camera inside a slab.
    let limit = wanted;
    if (this.occlusion !== undefined) {
      const a = this.camera.alpha;
      const b = this.camera.beta;
      this.toCamera.set(
        Math.cos(a) * Math.sin(b),
        Math.cos(b),
        Math.sin(a) * Math.sin(b),
      );
      const hit = this.occlusion(position, this.toCamera, wanted + 0.1);
      if (hit < wanted + 0.1) {
        limit = Math.max(0.35, hit - 0.12);
      }
    }
    this.radius =
      limit < this.radius
        ? limit
        : this.radius + (limit - this.radius) * Math.min(1, dt * 1.5);
    this.camera.radius = this.radius;
    this.camera.targetScreenOffset.y =
      CAMERA.portraitScreenLift * (1 - landscape);

    // Shake: decaying, smooth pseudo-noise on the target.
    if (this.shake > 0.001) {
      const s = this.shake * this.shake * 0.02;
      this.camera.target.x += Math.sin(this.time * 71) * s;
      this.camera.target.y += Math.sin(this.time * 89 + 1.3) * s;
      this.camera.target.z += Math.sin(this.time * 97 + 2.1) * s;
      this.shake *= Math.exp(-dt * 7);
    }
  }
}

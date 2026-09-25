import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
import type { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import type { Scene } from "@babylonjs/core/scene";
import type { SoapInput } from "@soap/physics";
import {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
  PHYSICS_STEP_SECONDS,
  SOAP_SIZE,
  isStalledStep,
} from "@soap/physics";
import type { TrackManifest, TrackSurface } from "@soap/track-schema";
import { SoapRig } from "../soap";
import { RaceState } from "../track/race";
import { SurfaceTracker } from "../track/surfaces";

/**
 * The soap collider size lives in @soap/physics (one source of truth);
 * re-exported for the presentation layer.
 */
export { SOAP_SIZE };

/** Fraction of the bar restored by a zero-mass respawn. */
const RESPAWN_MASS = 0.35;
const PICKUP_RADIUS = 0.25;
/** Boost-charge economy: pickups grant charges, the GO button spends one. */
export const START_CHARGES = 2;
export const MAX_CHARGES = 3;
/** Boost burst in m/s: ~64% of the 5.5 m/s cruise (was 2.5 on 4). */
const BOOST_DELTA_V = 3.5;
/** Steps of consecutive stall (isStalledStep) before the fail respawn. */
const STALL_STEPS = 60;
/**
 * Horizontal velocity change in one step (m/s) beyond what the
 * controller can cause that counts as a collision knock (feedback only:
 * shake, squash, sound — never gameplay).
 */
export const IMPACT_DV = 0.35;
/** Seconds per countdown number (3, 2, 1) before GO. */
export const COUNTDOWN_STEP = 0.75;

export type RacePhase = "countdown" | "racing" | "finished";
export type RespawnReason = "manual" | "fall" | "stall" | "worn";

/**
 * What the fixed step polls once per step. PlayerInput satisfies it;
 * the headless harness feeds the autopilot through it.
 */
export interface SimInputSource {
  update(): SoapInput;
  consumeReset(): boolean;
  consumeRestart(): boolean;
  /**
   * Boost presses as events (PlayerInput). Optional: sources without it
   * (the autopilot) boost on the throttle level's rising edge only.
   */
  consumeBoostPress?(): boolean;
}

export interface RaceSimOptions {
  /** Start racing immediately (and after restarts) instead of counting down. */
  skipCountdown?: boolean;
  /** Called once from the fixed step when the finish gate registers. */
  onFinish?(seconds: number): void;
}

/** The parts of a loaded track the simulation needs. */
export interface SimTrack {
  manifest: TrackManifest;
  surfaceBodies: ReadonlyMap<PhysicsBody, TrackSurface>;
}

export interface SimPickup {
  readonly position: Vector3;
  collected: boolean;
}

/**
 * The fixed-step race simulation: countdown gate, respawn and fail
 * states, stall counter, impact detection, pickups, boost spending,
 * surface tracking, soap forces, checkpoint progress and finish. It
 * needs only a Scene with Havok physics and the loaded track — no DOM,
 * rendering or materials — so it runs the same in the browser and in
 * the headless Node harness.
 *
 * `step()` runs from `scene.onBeforeStepObservable` (once per fixed
 * lockstep) and is allocation-free. It never emits events: it bumps the
 * `pending` counters, and the presentation layer drains them.
 */
export class RaceSim {
  readonly race: RaceState;
  readonly consumable: ConsumableSoapController;
  readonly rig: SoapRig;
  /** The physics body's mesh: an invisible box; visuals parent to it. */
  readonly soap: Mesh;
  readonly surfaces: SurfaceTracker;
  readonly pickups: readonly SimPickup[];
  /**
   * Step → render hand-off: the fixed step only sets counters/flags
   * (allocation-free); the render loop turns them into events.
   */
  readonly pending = {
    pickups: 0,
    boosts: 0,
    checkpoints: 0,
    respawn: null as null | RespawnReason,
    restart: false,
    finish: false,
    impact: 0,
  };
  /**
   * Peak speed and surfaces seen, accumulated inside the fixed step.
   * `surfaces` is preallocated with every declared surface id so the
   * step only writes existing keys (no allocations).
   */
  readonly stats = {
    maxSpeed: 0,
    surfaces: new Map<string, boolean>(),
  };
  /** Respawns per reason since construction (never reset). */
  readonly respawns: Record<RespawnReason, number> = {
    manual: 0,
    fall: 0,
    stall: 0,
    worn: 0,
  };
  phase: RacePhase;
  /** Seconds left in the 3-2-1 countdown (render time). */
  countdownLeft: number;
  charges = START_CHARGES;
  grounded = true;

  private boostHeld = false;
  private stallSteps = 0;
  private finishRecorded = false;
  private readonly stallVelocity = new Vector3();
  private readonly lastVelocity = new Vector3();

  constructor(
    scene: Scene,
    physicsPlugin: HavokPlugin,
    track: SimTrack,
    /**
     * What the fixed step reads. Swappable after construction, so a
     * driver that needs the sim itself (BotDriver) can take over.
     */
    public input: SimInputSource,
    private readonly options: RaceSimOptions = {},
  ) {
    this.race = new RaceState(track.manifest);
    this.soap = MeshBuilder.CreateBox("soap-placeholder", SOAP_SIZE, scene);
    this.soap.isVisible = false;
    this.consumable = new ConsumableSoapController(
      DEFAULT_CONSUMABLE_SOAP_CONFIG,
    );
    this.rig = new SoapRig(
      scene,
      this.soap,
      this.consumable,
      this.consumable.config.mass,
      SOAP_SIZE,
    );
    const skip = options.skipCountdown === true;
    this.phase = skip ? "racing" : "countdown";
    this.countdownLeft = skip ? 0 : COUNTDOWN_STEP * 3;
    const spawn = this.race.respawnTarget();
    this.rig.teleport(spawn.position, spawn.rotation);
    if (this.phase === "racing") {
      this.launch();
    }
    this.pickups = (track.manifest.pickups ?? []).map((pickup) => ({
      position: Vector3.FromArray(pickup.position),
      collected: false,
    }));
    this.surfaces = new SurfaceTracker(physicsPlugin, track.surfaceBodies);
    for (const surface of track.surfaceBodies.values()) {
      this.stats.surfaces.set(surface.id, false);
    }
    // Fires once per fixed lockstep, never per render frame.
    scene.onBeforeStepObservable.add(() => this.step());
  }

  private launch(): void {
    this.rig.queueLaunch(this.consumable.config.launchSpeed);
    this.stallSteps = 0;
  }

  /**
   * Advance the countdown by render time; at zero, GO launches the
   * soap. Returns true on the call that fired GO.
   */
  advanceCountdown(dt: number): boolean {
    if (this.phase !== "countdown") {
      return false;
    }
    this.countdownLeft -= dt;
    if (this.countdownLeft <= 0) {
      this.phase = "racing";
      this.launch();
      return true;
    }
    return false;
  }

  /** Back to the start grid with a fresh bar and starting charges. */
  restart(): void {
    this.race.restart();
    this.finishRecorded = false;
    const start = this.race.respawnTarget();
    this.rig.teleport(start.position, start.rotation);
    this.consumable.resetMass();
    this.charges = START_CHARGES;
    for (const pickup of this.pickups) {
      pickup.collected = false;
    }
    if (this.options.skipCountdown === true) {
      this.phase = "racing";
      this.launch();
    } else {
      this.phase = "countdown";
      this.countdownLeft = COUNTDOWN_STEP * 3;
    }
    this.pending.restart = true;
  }

  private respawn(reason: RespawnReason): void {
    // Past the finish (e.g. falling off a run-off) the soap is quietly
    // put back: no respawn event, no toast over the results.
    if (this.phase !== "finished") {
      this.pending.respawn = reason;
      this.respawns[reason] += 1;
    }
    const target = this.race.respawnTarget();
    this.rig.teleport(target.position, target.rotation);
  }

  /** One fixed physics step of race logic. Allocation-free. */
  step(): void {
    const { input, race, rig, consumable, soap, pending } = this;
    const frameInput = input.update();
    if (input.consumeRestart()) {
      this.restart();
      return;
    }
    if (this.phase === "countdown") {
      // Resting on the start grid: no controller forces until GO.
      input.consumeReset();
      return;
    }
    if (input.consumeReset() || soap.position.y < race.failHeight) {
      this.respawn(soap.position.y < race.failHeight ? "fall" : "manual");
      this.charges = Math.max(this.charges, START_CHARGES);
      this.launch();
    } else if (
      // After the finish the run is over: a soap coasting into the
      // run-off's end cap is not a failure worth a respawn.
      this.phase !== "finished" &&
      (consumable.massFraction === 0 || this.stallSteps >= STALL_STEPS)
    ) {
      // Fail states: the bar wore away, or the soap stopped — with no
      // self-propulsion, sustained near-stop is death (SOAP_HANDLING.md).
      // Respawn keeps a partial bar, refills starting charges, and
      // relaunches.
      const worn = consumable.massFraction === 0;
      this.respawn(worn ? "worn" : "stall");
      if (worn) {
        consumable.resetMass(RESPAWN_MASS);
      }
      this.charges = Math.max(this.charges, START_CHARGES);
      this.launch();
    }
    // Stall-death policy lives in isStalledStep (unit-tested): a
    // falling soap is not stalled. Auto-cruise means a sustained stop
    // is always a wall pin, so death is unconditional.
    const velocity = this.stallVelocity;
    rig.body.getLinearVelocityToRef(velocity);
    this.stallSteps = isStalledStep(
      consumable.config,
      rig.horizontalSpeed(),
      velocity.y,
    )
      ? this.stallSteps + 1
      : 0;
    // Collision knock: a horizontal velocity jump no controller force
    // could produce in one step.
    const dvx = velocity.x - this.lastVelocity.x;
    const dvz = velocity.z - this.lastVelocity.z;
    const knock = Math.sqrt(dvx * dvx + dvz * dvz);
    if (knock > IMPACT_DV && !rig.launchPending) {
      pending.impact = Math.max(pending.impact, knock);
    }
    for (const pickup of this.pickups) {
      if (!pickup.collected) {
        const at = pickup.position;
        const dx = soap.position.x - at.x;
        const dy = soap.position.y - at.y;
        const dz = soap.position.z - at.z;
        const r = PICKUP_RADIUS;
        if (dx * dx + dy * dy + dz * dz < r * r) {
          pickup.collected = true;
          this.charges = Math.min(this.charges + 1, MAX_CHARGES);
          pending.pickups += 1;
        }
      }
    }
    // The throttle input is the boost button: one charge per press —
    // a queued press event, or the level's rising edge. While a launch
    // is pending its setLinearVelocity would wipe the impulse, so the
    // press is ignored and the charge kept.
    const pressed = input.consumeBoostPress?.() ?? false;
    if (
      (pressed || (frameInput.throttle > 0 && !this.boostHeld)) &&
      this.charges > 0 &&
      !rig.launchPending
    ) {
      this.charges -= 1;
      rig.boostImpulse(BOOST_DELTA_V, consumable.config.mass);
      pending.boosts += 1;
    }
    this.boostHeld = frameInput.throttle > 0;
    this.surfaces.update(soap.position);
    this.grounded = this.surfaces.grounded;
    rig.applyStep(frameInput, this.surfaces.modifier);
    this.stats.maxSpeed = Math.max(this.stats.maxSpeed, rig.horizontalSpeed());
    const statSurface = this.surfaces.surfaceId();
    if (statSurface !== null) {
      this.stats.surfaces.set(statSurface, true);
    }
    // There is no self-throttle; the run begins at the launch itself.
    const passedBefore = race.passedCount;
    race.update(soap.position, true, PHYSICS_STEP_SECONDS);
    if (race.passedCount > passedBefore) {
      pending.checkpoints += race.passedCount - passedBefore;
    }
    if (race.finished && race.finishSeconds !== null && !this.finishRecorded) {
      this.finishRecorded = true;
      this.options.onFinish?.(race.finishSeconds);
      this.phase = "finished";
      pending.finish = true;
    }
    rig.body.getLinearVelocityToRef(this.lastVelocity);
  }
}

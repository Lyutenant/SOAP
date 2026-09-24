import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PhysicsRaycastResult } from "@babylonjs/core/Physics/physicsRaycastResult";
import type { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import type { SoapInput } from "@soap/physics";
import { PHYSICS_STEP_SECONDS } from "@soap/physics";
import type { TrackManifest, Vec3Tuple } from "@soap/track-schema";
import { TRACK_FILTER_GROUP } from "../collisionGroups";
import {
  Autopilot,
  DEFAULT_AUTOPILOT_CONFIG,
  travelDirection,
  type AutopilotConfig,
  type AutopilotState,
} from "../track/autopilot";
import {
  DEFAULT_RACING_LINE_OPTIONS,
  planRacingLine,
  routeStations,
  type LineGate,
} from "../track/racingLine";
import {
  SOAP_SIZE,
  type RaceSim,
  type RespawnReason,
  type SimInputSource,
} from "./raceSim";

/**
 * The track bot's driver, browser-safe (no Node imports): it plans a
 * racing line through the loaded collision geometry, then acts as the
 * RaceSim's input source — each fixed step it senses (rays against the
 * track), runs the pure Autopilot, and hands the sim its SoapInput. The
 * headless track bot and the in-game `?autopilot=1` / attract mode both
 * drive through it.
 */

/**
 * Driving styles. The soap's handling is chaotic enough that one tuning
 * can meet a trap another drives past; the track bot tries them all.
 */
export const BOT_STYLES = {
  racer: {},
  careful: { cornerSpeed: 1.5 },
  steady: { lookaheadBase: 0.7, maxSpeed: 3.5 },
  coast: { useBoost: false },
} satisfies Record<string, Partial<AutopilotConfig>>;

export type BotStyle = keyof typeof BOT_STYLES;

export function isBotStyle(name: string): name is BotStyle {
  return Object.prototype.hasOwnProperty.call(BOT_STYLES, name);
}

export interface BotDriverOptions {
  /** A named style, merged under `autopilot`. Default "careful". */
  style?: BotStyle;
  autopilot?: Partial<AutopilotConfig>;
  /**
   * Plan a racing line through the track geometry (default) instead of
   * pursuing the manifest centerline directly.
   */
  racingLine?: boolean;
  /**
   * Respawn manually (like pressing R) after this long without new
   * route progress — the bot's way out of a spot it cannot drive out of.
   */
  stuckSeconds?: number;
  /**
   * Where restart/respawn requests come from besides the bot (the
   * player's keys in the browser). Its steering is ignored.
   */
  fallback?: Pick<
    SimInputSource,
    "consumeReset" | "consumeRestart" | "consumeBoostPress"
  >;
  /** Called on each respawn the sim performs (the soap's last position before it). */
  onRespawn?(reason: RespawnReason, at: Vector3): void;
}

/**
 * Plan the bot's racing line (see racingLine.ts): floor heights under a
 * lattice of samples along the centerline, measured by downward rays
 * from just above wall height (so walls and obstacle tops read as
 * raised floor, while tunnel roofs above stay out of the way). Returns
 * null when no line connects start and finish. One-off at load: tens of
 * thousands of raycasts.
 */
export function planLine(
  plugin: HavokPlugin,
  manifest: TrackManifest,
): Vec3Tuple[] | null {
  const options = DEFAULT_RACING_LINE_OPTIONS;
  // Plan only up to the finish gate: centerlines may run on past it
  // (into the end wall, on test-flat and office-01).
  const allStations = routeStations(manifest.route.centerline, options.spacing);
  const finish = manifest.checkpoints.at(-1)!.position;
  let last = 0;
  allStations.forEach((station, i) => {
    const d = Math.hypot(station.x - finish[0], station.z - finish[2]);
    const best = allStations[last]!;
    if (d < Math.hypot(best.x - finish[0], best.z - finish[2])) {
      last = i;
    }
  });
  const stations = allStations.slice(0, last + 1);
  const halfWidth = manifest.route.trackWidth * 0.75;
  const offsets: number[] = [];
  const samples = Math.round(halfWidth / options.lateralStep);
  for (let j = -samples; j <= samples; j += 1) {
    offsets.push(j * options.lateralStep);
  }
  const ray = new PhysicsRaycastResult();
  const from = new Vector3();
  const to = new Vector3();
  const query = { membership: 0xffffffff, collideWith: TRACK_FILTER_GROUP };
  const floorAt = (x: number, y: number, z: number): number => {
    from.set(x, y + 0.45, z);
    to.set(x, y - 1.5, z);
    plugin.raycast(from, to, ray, query);
    return ray.hasHit ? ray.hitPointWorld.y : NaN;
  };
  const heights = stations.map((station) =>
    offsets.map((offset) => {
      const x = station.x + station.nx * offset;
      const z = station.z + station.nz * offset;
      // A ray exactly on the seam between two abutting floor boxes can
      // slip through; retry a centimeter along the route either way.
      let h = floorAt(x, station.y, z);
      for (const shift of [0.01, -0.01]) {
        if (Number.isNaN(h)) {
          h = floorAt(
            x - station.nz * shift,
            station.y,
            z + station.nx * shift,
          );
        }
      }
      return h;
    }),
  );
  // Each gate constrains the station nearest it to the gate's span.
  const gates: LineGate[] = manifest.checkpoints.map((checkpoint) => {
    const [gx, , gz] = checkpoint.position;
    let nearest = 0;
    let best = Infinity;
    stations.forEach((station, i) => {
      const d = Math.hypot(station.x - gx, station.z - gz);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    const station = stations[nearest]!;
    const center =
      (gx - station.x) * station.nx + (gz - station.z) * station.nz;
    const half = checkpoint.width / 2 - options.gateMargin;
    return {
      station: nearest,
      minOffset: center - half,
      maxOffset: center + half,
    };
  });
  const pickups = (manifest.pickups ?? []).map((pickup) => pickup.position);
  const plan = planRacingLine(stations, offsets, heights, gates, pickups);
  if (plan === null) {
    return null;
  }
  return stations.map((station, i) => {
    const offset = plan[i]!;
    const j = offsets.indexOf(offset);
    return [
      station.x + station.nx * offset,
      heights[i]![j]! + SOAP_SIZE.height / 2,
      station.z + station.nz * offset,
    ];
  });
}

const REASONS: readonly RespawnReason[] = ["manual", "fall", "stall", "worn"];

/**
 * A SimInputSource that drives. Install with `sim.input = driver`.
 * `update()` runs at the start of every fixed step and is
 * allocation-free: rays and state are preallocated.
 */
export class BotDriver implements SimInputSource {
  /** This step's controls (read it for presentation, never write it). */
  readonly current: SoapInput = { steer: 0, throttle: 0, brake: 0 };
  readonly autopilot: Autopilot;
  /** Whether a racing line was planned (else the bare centerline). */
  readonly plannedLine: boolean;
  /** Farthest route arc length reached, in meters. */
  reached = 0;

  private readonly heading = new Vector3();
  private readonly velocity = new Vector3();
  private readonly clearance: number[];
  private readonly state: AutopilotState;
  private readonly ray = new PhysicsRaycastResult();
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly query = {
    membership: 0xffffffff,
    collideWith: TRACK_FILTER_GROUP,
  };
  private readonly travel = { x: 0, z: 1 };
  private readonly lastPosition = new Vector3();
  private readonly seenRespawns: Record<RespawnReason, number>;
  private readonly stuckSteps: number;
  private bestProgress = 0;
  private stepsSinceProgress = 0;
  private resetQueued = false;

  constructor(
    private readonly sim: RaceSim,
    private readonly plugin: HavokPlugin,
    manifest: TrackManifest,
    private readonly options: BotDriverOptions = {},
  ) {
    const line =
      options.racingLine === false ? null : planLine(plugin, manifest);
    this.plannedLine = line !== null;
    this.autopilot = new Autopilot(
      {
        centerline: line ?? manifest.route.centerline,
        trackWidth: manifest.route.trackWidth,
      },
      manifest.checkpoints.map((checkpoint) => checkpoint.position),
      {
        ...DEFAULT_AUTOPILOT_CONFIG,
        ...BOT_STYLES[options.style ?? "careful"],
        ...options.autopilot,
      },
    );
    this.clearance = this.autopilot.config.rayAngles.map(() => Infinity);
    this.state = {
      position: sim.soap.position,
      heading: this.heading,
      velocity: this.velocity,
      nextGate: 0,
      clearance: this.clearance,
    };
    this.seenRespawns = { ...sim.respawns };
    this.stuckSteps = Math.round(
      (options.stuckSeconds ?? 12) / PHYSICS_STEP_SECONDS,
    );
    this.lastPosition.copyFrom(sim.soap.position);
  }

  update(): SoapInput {
    const { sim, autopilot } = this;
    // A respawn happened last step: re-find the route from the new spot.
    for (let i = 0; i < REASONS.length; i += 1) {
      const reason = REASONS[i]!;
      if (sim.respawns[reason] !== this.seenRespawns[reason]) {
        this.seenRespawns[reason] = sim.respawns[reason];
        this.options.onRespawn?.(reason, this.lastPosition);
        autopilot.relocate();
        this.bestProgress = 0;
        this.stepsSinceProgress = 0;
      }
    }
    this.lastPosition.copyFrom(sim.soap.position);
    if (sim.phase !== "racing") {
      // On the grid or past the finish: hands off.
      this.current.steer = 0;
      this.current.brake = 0;
      this.current.throttle = 0;
      return this.current;
    }

    sim.soap.getDirectionToRef(Axis.Z, this.heading);
    sim.rig.body.getLinearVelocityToRef(this.velocity);
    this.state.nextGate = sim.race.passedCount;
    travelDirection(this.heading, this.velocity, this.travel);
    const rayAngles = autopilot.config.rayAngles;
    const reach = autopilot.rayLength(
      Math.hypot(this.velocity.x, this.velocity.z),
    );
    for (let i = 0; i < rayAngles.length; i += 1) {
      this.clearance[i] = this.sense(rayAngles[i]!, reach);
    }
    autopilot.update(this.state, PHYSICS_STEP_SECONDS, this.current);

    this.reached = Math.max(this.reached, autopilot.progress);
    if (autopilot.progress > this.bestProgress + 0.05) {
      this.bestProgress = autopilot.progress;
      this.stepsSinceProgress = 0;
    } else {
      this.stepsSinceProgress += 1;
      if (this.stepsSinceProgress >= this.stuckSteps) {
        this.resetQueued = true;
        this.stepsSinceProgress = 0;
      }
    }
    return this.current;
  }

  consumeReset(): boolean {
    const bot = this.resetQueued;
    this.resetQueued = false;
    // Always drain the fallback so its queue never goes stale.
    const other = this.options.fallback?.consumeReset() ?? false;
    return bot || other;
  }

  consumeRestart(): boolean {
    return this.options.fallback?.consumeRestart() ?? false;
  }

  /** The bot boosts on its own throttle; player presses are drained and ignored. */
  consumeBoostPress(): boolean {
    this.options.fallback?.consumeBoostPress?.();
    return false;
  }

  /**
   * Free distance along one sensing ray: horizontal, a little above the
   * soap's center, `angle` off the direction of travel. Up-facing hits
   * (floors and ramps, gentler than ~37°) read as clear.
   */
  private sense(angle: number, reach: number): number {
    const { from, to, travel, ray } = this;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    from.copyFrom(this.sim.soap.position);
    from.y += 0.01;
    to.set(
      from.x + (travel.x * cos + travel.z * sin) * reach,
      from.y,
      from.z + (-travel.x * sin + travel.z * cos) * reach,
    );
    this.plugin.raycast(from, to, ray, this.query);
    if (!ray.hasHit || ray.hitNormalWorld.y > 0.8) {
      return Infinity;
    }
    return Vector3.Distance(from, ray.hitPointWorld);
  }
}

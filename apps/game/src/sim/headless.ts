/**
 * Node-only headless race harness behind the track bot: NullEngine +
 * Havok, a track package read from disk, and the RaceSim driven by the
 * autopilot at a fixed 60 Hz with no rendering. Never imported by the
 * browser bundle (it reads files with node:fs).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { isAbsolute, join, relative, resolve } from "node:path";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PhysicsRaycastResult } from "@babylonjs/core/Physics/physicsRaycastResult";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
import { Scene } from "@babylonjs/core/scene";
import HavokPhysics from "@babylonjs/havok";
import type { SoapInput } from "@soap/physics";
import type { TrackManifest, Vec3Tuple } from "@soap/track-schema";
import { GRAVITY, PHYSICS_STEP_SECONDS } from "@soap/physics";
import {
  Autopilot,
  DEFAULT_AUTOPILOT_CONFIG,
  travelDirection,
  type AutopilotConfig,
} from "../track/autopilot";
import { TRACK_FILTER_GROUP } from "../collisionGroups";
import {
  instantiateTrack,
  TrackLoadError,
  type LoadedTrack,
} from "../track/loader";
import {
  DEFAULT_RACING_LINE_OPTIONS,
  planRacingLine,
  routeStations,
  type LineGate,
} from "../track/racingLine";
import {
  RaceSim,
  SOAP_SIZE,
  type RaceSimOptions,
  type RespawnReason,
  type SimInputSource,
} from "./raceSim";

export interface BotRunOptions {
  /** Give up after this much race time, in seconds. */
  maxSeconds?: number;
  /**
   * Respawn manually (like pressing R) after this long without new
   * route progress — the bot's way out of a spot it cannot drive out of.
   */
  stuckSeconds?: number;
  autopilot?: Partial<AutopilotConfig>;
  /**
   * Plan a racing line through the track geometry (default) instead of
   * pursuing the manifest centerline directly.
   */
  racingLine?: boolean;
  /** Debug hook, called after every step. */
  onStep?(sim: RaceSim, input: SoapInput, step: number): void;
}

export interface BotResult {
  trackId: string;
  finished: boolean;
  /** Finish time, or the race time when the run gave up. */
  seconds: number;
  respawns: Record<RespawnReason, number>;
  /** Lowest remaining bar seen, 1 down to 0. */
  minMass: number;
  pickups: number;
  checkpoints: { passed: number; total: number };
  /** Where the soap was when the run ended (for unfinished runs). */
  lastPosition: [number, number, number];
  /** Route arc length reached, in meters, and the route length. */
  progress: { reached: number; length: number };
  /** Whether the bot drove a planned racing line (else the centerline). */
  plannedLine: boolean;
  /** Where each respawn happened (the soap's position the step before). */
  respawnLog: { reason: RespawnReason; at: [number, number, number] }[];
}

let havok: ReturnType<typeof HavokPhysics> | null = null;

function loadHavok(): ReturnType<typeof HavokPhysics> {
  if (havok === null) {
    const require = createRequire(import.meta.url);
    const wasmPath =
      require.resolve("@babylonjs/havok/lib/esm/HavokPhysics.wasm");
    const bytes = readFileSync(wasmPath);
    havok = HavokPhysics({
      wasmBinary: bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ),
    });
  }
  return havok;
}

/** Input source the harness writes before each step. */
export class ScriptedInput implements SimInputSource {
  readonly current: SoapInput = { steer: 0, throttle: 0, brake: 0 };
  resetQueued = false;
  restartQueued = false;
  update(): SoapInput {
    return this.current;
  }
  consumeReset(): boolean {
    const queued = this.resetQueued;
    this.resetQueued = false;
    return queued;
  }
  consumeRestart(): boolean {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }
}

/** Read a package-relative asset, refusing anything outside the package. */
function readPackageAsset(trackDir: string, asset: string): Uint8Array {
  const root = resolve(trackDir);
  const full = resolve(root, asset);
  const rel = relative(root, full);
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) {
    throw new TrackLoadError(`asset path "${asset}" escapes the track package`);
  }
  return new Uint8Array(readFileSync(full));
}

/**
 * Plan the bot's racing line (see racingLine.ts): floor heights under a
 * lattice of samples along the centerline, measured by downward rays
 * from just above wall height (so walls and obstacle tops read as
 * raised floor, while tunnel roofs above stay out of the way). Returns
 * null when no line connects start and finish.
 */
function planLine(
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

/** A race running headless: NullEngine + Havok, no rendering. */
export interface HeadlessRace {
  scene: Scene;
  plugin: HavokPlugin;
  track: LoadedTrack;
  sim: RaceSim;
  /** What the sim reads each step; write `current`, queue resets. */
  input: ScriptedInput;
  /**
   * One fixed 60 Hz step, as on a 60 Hz display: the body of
   * Scene.animate() for one deterministic lockstep, then a new render id
   * (world matrices — the soap's heading — refresh once per render id,
   * as when the browser renders the frame after its steps).
   */
  step(): void;
  dispose(): void;
}

/**
 * Load a track package from disk — validated and instantiated through
 * the same loader seam as the browser (instantiateTrack) — into a
 * NullEngine scene with Havok, and start a RaceSim on it.
 */
export async function createHeadlessRace(
  trackDir: string,
  simOptions: RaceSimOptions = { skipCountdown: true },
): Promise<HeadlessRace> {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const dispose = () => {
    scene.dispose();
    engine.dispose();
  };
  try {
    // Same space as the game: glTF and manifest coordinates agree.
    scene.useRightHandedSystem = true;
    const plugin = new HavokPlugin(true, await loadHavok());
    scene.enablePhysics(new Vector3(...GRAVITY), plugin);
    const manifest: unknown = JSON.parse(
      readFileSync(join(trackDir, "track.json"), "utf8"),
    );
    const track = await instantiateTrack(
      { manifest, asset: (path) => readPackageAsset(trackDir, path) },
      scene,
    );
    const input = new ScriptedInput();
    const sim = new RaceSim(scene, plugin, track, input, simOptions);
    return {
      scene,
      plugin,
      track,
      sim,
      input,
      step() {
        scene.onBeforeStepObservable.notifyObservers(scene);
        scene._advancePhysicsEngineStep(PHYSICS_STEP_SECONDS * 1000);
        scene.onAfterStepObservable.notifyObservers(scene);
        scene.incrementRenderId();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

/**
 * Drive one track from the start grid to the finish with the autopilot.
 * The track is validated and instantiated through the same loader seam
 * as the browser (instantiateTrack), from bytes on disk.
 */
export async function runTrackBot(
  trackDir: string,
  options: BotRunOptions = {},
): Promise<BotResult> {
  const maxSeconds = options.maxSeconds ?? 120;
  const stuckSteps = Math.round(
    (options.stuckSeconds ?? 12) / PHYSICS_STEP_SECONDS,
  );
  const race = await createHeadlessRace(trackDir);
  const { plugin, track, sim, input } = race;
  try {
    const line =
      options.racingLine === false ? null : planLine(plugin, track.manifest);
    const autopilot = new Autopilot(
      {
        centerline: line ?? track.manifest.route.centerline,
        trackWidth: track.manifest.route.trackWidth,
      },
      track.manifest.checkpoints.map((checkpoint) => checkpoint.position),
      { ...DEFAULT_AUTOPILOT_CONFIG, ...options.autopilot },
    );

    const heading = new Vector3();
    const velocity = new Vector3();
    const rayAngles = autopilot.config.rayAngles;
    const clearance = rayAngles.map(() => Infinity);
    const state = {
      position: sim.soap.position,
      heading,
      velocity,
      nextGate: 0,
      clearance,
    };
    // Sensing rays: horizontal, against track geometry, a little above
    // the soap's center. Up-facing hits (steeper than ~37°) are floors
    // and ramps, not obstacles, so they read as clear.
    const ray = new PhysicsRaycastResult();
    const from = new Vector3();
    const to = new Vector3();
    const query = { membership: 0xffffffff, collideWith: TRACK_FILTER_GROUP };
    const travel = { x: 0, z: 1 };
    const sense = (angle: number, reach: number): number => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      from.copyFrom(sim.soap.position);
      from.y += 0.01;
      to.set(
        from.x + (travel.x * cos + travel.z * sin) * reach,
        from.y,
        from.z + (-travel.x * sin + travel.z * cos) * reach,
      );
      plugin.raycast(from, to, ray, query);
      if (!ray.hasHit || ray.hitNormalWorld.y > 0.8) {
        return Infinity;
      }
      return Vector3.Distance(from, ray.hitPointWorld);
    };
    let minMass = 1;
    const before = new Vector3();
    const respawnLog: BotResult["respawnLog"] = [];
    let reached = 0;
    let bestProgress = 0;
    let stepsSinceProgress = 0;
    const maxSteps = Math.round(maxSeconds / PHYSICS_STEP_SECONDS);
    for (let step = 0; step < maxSteps && !sim.race.finished; step += 1) {
      sim.soap.getDirectionToRef(Axis.Z, heading);
      sim.rig.body.getLinearVelocityToRef(velocity);
      state.nextGate = sim.race.passedCount;
      travelDirection(heading, velocity, travel);
      const reach = autopilot.rayLength(Math.hypot(velocity.x, velocity.z));
      for (let i = 0; i < rayAngles.length; i += 1) {
        clearance[i] = sense(rayAngles[i]!, reach);
      }
      autopilot.update(state, PHYSICS_STEP_SECONDS, input.current);
      if (stepsSinceProgress >= stuckSteps) {
        input.resetQueued = true;
        stepsSinceProgress = 0;
      }

      before.copyFrom(sim.soap.position);
      race.step();

      if (sim.pending.respawn !== null) {
        respawnLog.push({
          reason: sim.pending.respawn,
          at: [before.x, before.y, before.z],
        });
        sim.pending.respawn = null;
        autopilot.relocate();
        bestProgress = 0;
      }
      options.onStep?.(sim, input.current, step);
      minMass = Math.min(minMass, sim.consumable.massFraction);
      reached = Math.max(reached, autopilot.progress);
      if (autopilot.progress > bestProgress + 0.05) {
        bestProgress = autopilot.progress;
        stepsSinceProgress = 0;
      } else {
        stepsSinceProgress += 1;
      }
    }

    const p = sim.soap.position;
    return {
      trackId: track.manifest.metadata.id,
      finished: sim.race.finished,
      seconds: sim.race.finishSeconds ?? sim.race.elapsedSeconds,
      respawns: { ...sim.respawns },
      minMass,
      pickups: sim.pickups.filter((pickup) => pickup.collected).length,
      checkpoints: { passed: sim.race.passedCount, total: sim.race.totalCount },
      lastPosition: [p.x, p.y, p.z],
      progress: {
        reached,
        length: autopilot.routeLength,
      },
      plannedLine: line !== null,
      respawnLog,
    };
  } finally {
    race.dispose();
  }
}

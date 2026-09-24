/**
 * Node-only headless race harness behind the track bot: NullEngine +
 * Havok, a track package read from disk, and the RaceSim driven by the
 * BotDriver (botDriver.ts) at a fixed 60 Hz with no rendering. Never imported by the
 * browser bundle (it reads files with node:fs).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { isAbsolute, join, relative, resolve } from "node:path";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
import { Scene } from "@babylonjs/core/scene";
import HavokPhysics from "@babylonjs/havok";
import type { SoapInput } from "@soap/physics";
import { GRAVITY, PHYSICS_STEP_SECONDS } from "@soap/physics";
import type { AutopilotConfig } from "../track/autopilot";
import {
  instantiateTrack,
  TrackLoadError,
  type LoadedTrack,
} from "../track/loader";
import { BotDriver, type BotStyle } from "./botDriver";
import {
  RaceSim,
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
  /** Driving style (default "racer"), with `autopilot` overrides on top. */
  style?: BotStyle;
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
  const race = await createHeadlessRace(trackDir);
  const { plugin, track, sim, input } = race;
  try {
    const respawnLog: BotResult["respawnLog"] = [];
    const driver = new BotDriver(sim, plugin, track.manifest, {
      style: options.style ?? "racer",
      autopilot: options.autopilot,
      racingLine: options.racingLine,
      stuckSeconds: options.stuckSeconds,
      fallback: input,
      onRespawn: (reason, at) => {
        respawnLog.push({ reason, at: [at.x, at.y, at.z] });
      },
    });
    sim.input = driver;
    let minMass = 1;
    const maxSteps = Math.round(maxSeconds / PHYSICS_STEP_SECONDS);
    for (let step = 0; step < maxSteps && !sim.race.finished; step += 1) {
      race.step();
      options.onStep?.(sim, driver.current, step);
      minMass = Math.min(minMass, sim.consumable.massFraction);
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
        reached: driver.reached,
        length: driver.autopilot.routeLength,
      },
      plannedLine: driver.plannedLine,
      respawnLog,
    };
  } finally {
    race.dispose();
  }
}

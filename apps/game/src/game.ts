import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { PhysicsRaycastResult } from "@babylonjs/core/Physics/physicsRaycastResult";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import HavokPhysics from "@babylonjs/havok";
import {
  ConsumableSoapController,
  DEFAULT_CONSUMABLE_SOAP_CONFIG,
  GRAVITY,
  PHYSICS_STEP_SECONDS,
  isStalledStep,
} from "@soap/physics";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
// GPU-dependent, tree-shaken side effects: on GPUs with float-render
// support, PBR expands its embedded BRDF texture through an rgbdDecode
// postprocess. Without these imports Babylon falls back to fetching
// ".fx" files over HTTP, and the dev/static server answers with HTML.
import "@babylonjs/core/Shaders/postprocess.vertex";
import "@babylonjs/core/Shaders/rgbdDecode.fragment";
import { DebugVectors } from "./debug";
import { DebugOverlay } from "./debugOverlay";
import { createGridTexture } from "./gridTexture";
import { Hud } from "./hud";
import { TRACK_FILTER_GROUP } from "./collisionGroups";
import { PlayerInput } from "./input";
import { SoapRig } from "./soap";
import { loadTrack } from "./track/loader";
import { RaceState } from "./track/race";
import { loadBestTime, recordTime } from "./track/storage";
import { SurfaceTracker } from "./track/surfaces";

/** Placeholder soap dimensions in meters. See docs/game-design/TRACKS_AND_ENVIRONMENTS.md. */
const SOAP_SIZE = { width: 0.05, height: 0.025, depth: 0.08 };

/**
 * Chase framing for the portrait frame (docs/game-design/OVERVIEW.md):
 * a tall frame shows ~0.46x the horizontal angle of the old landscape
 * one, so the camera sits further back, more overhead, and with a wider
 * vertical fov (Babylon's fov is the vertical angle) to keep the
 * corridor ahead readable; it follows fast because corners exit the
 * narrow frame sooner. Desktop shares the tuning: the un-rotated fill
 * layout just shows more of the sides in a wide window.
 */
const CAMERA = {
  radius: 1.7,
  beta: 0.95, // polar angle from +Y
  /** How fast the camera swings behind the soap's heading, per second. */
  followRate: 3.5,
  fov: 1.0,
  /**
   * Look-ahead: seconds of horizontal velocity the camera target leads
   * the soap by, clamped to lookAheadMax meters. 90° corners were
   * authored for the wide landscape frame and read late in the tall
   * one; leading along the velocity buys the reaction time back
   * (plan 010, the carried-forward plan-009 watch item). At the 4 m/s
   * cruise the lead is the full clamp; it fades out toward a stop.
   *
   * The clamp is bounded by the frame, not the corners: the camera
   * hangs radius·sin(beta) ≈ 1.38 m behind the target, so a lead of L
   * puts the soap only 1.38 − L m in front of the camera and it drops
   * out of the bottom of the ~57° vertical frame once L passes ~0.9
   * (owner report: "I don't see the soap at all"). 0.5 keeps the soap
   * in the lower third at full cruise.
   */
  lookAheadTime: 0.35,
  lookAheadMax: 0.5,
};

/** Fraction of the bar restored by a zero-mass respawn. */
const RESPAWN_MASS = 0.35;
const PICKUP_RADIUS = 0.25;
/** Boost-charge economy: pickups grant charges, the GO button spends one. */
const START_CHARGES = 2;
const MAX_CHARGES = 3;
const BOOST_DELTA_V = 2.5;
/** Steps of consecutive stall (isStalledStep) before the fail respawn. */
const STALL_STEPS = 60;
/** Visual-only wear: the collider stays constant (collider shrink is a
 * recorded open question, deliberately off). */
const MIN_VISUAL_SCALE = 0.35;
/** Dev-only pickups, hardcoded per track — real pickup entities are
 * track-format 1.2 work (plan 011), so these stay out of the format. */
const DEV_PICKUPS: Record<string, [number, number, number][]> = {
  // Early enough that the pickup → boost e2e choreography fits on the
  // 12 m strip before the soap coasts off the end.
  "test-flat": [[0, 0.15, 5]],
  "bathroom-01": [
    [-26.0, 0.85, 46.85],
    [-44.0, 1.35, 30.0],
  ],
  "office-01": [
    [0, 1.5, 28.0],
    [-20.5, 1.3, 30.0],
  ],
};

export interface GameHandles {
  engine: Engine;
  horizontalSpeed(): number;
  position(): [number, number, number];
  /** Id of the declared surface under the soap, or null. */
  surface(): string | null;
  /**
   * Peak speed and surfaces seen, accumulated inside the fixed step so
   * e2e assertions cannot miss short-lived states when frames stall.
   * `mass` is the remaining bar, 1 down to 0.
   */
  stepStats(): {
    maxSpeed: number;
    surfaces: string[];
    mass: number;
    charges: number;
  };
  /** e2e-only: wear the bar to zero so the zero-mass respawn can be tested. */
  wearOut(): void;
  race(): {
    passed: number;
    total: number;
    finished: boolean;
    elapsed: number;
    best: number | null;
  };
}

/**
 * Track directories sit alongside the site (see vite.config.ts). Resolved
 * relative to the page so the game works from any mount path: served at
 * /soap/, the test track is /soap/test-flat.
 */
function trackBaseUrl(): string {
  const requested =
    new URLSearchParams(window.location.search).get("track") ?? "test-flat";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(requested)) {
    throw new Error(`invalid track id "${requested}"`);
  }
  return new URL(`./${requested}`, window.location.href).pathname;
}

/**
 * Boot the engine in deterministic lockstep (fixed 60 Hz physics with
 * bounded catch-up; see docs/technical/PHYSICS.md), load the track, and
 * wire the soap controller and race state. Resolves once the first frame
 * can render. Throws TrackLoadError on invalid tracks; nothing partial
 * keeps running.
 */
export async function createGame(
  canvas: HTMLCanvasElement,
  hudElement: HTMLElement,
): Promise<GameHandles> {
  const engine = new Engine(canvas, true, {
    adaptToDeviceRatio: true,
    deterministicLockstep: true,
    lockstepMaxSteps: 4,
    timeStep: PHYSICS_STEP_SECONDS,
  });
  // Cap the render resolution on very dense screens; measure on the
  // reference device before tuning further (docs/technical/MOBILE.md).
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio, 2));
  const scene = new Scene(engine);
  // glTF is right-handed; keeping the scene right-handed means manifest
  // coordinates and GLB coordinates are the same space.
  scene.useRightHandedSystem = true;

  const camera = new ArcRotateCamera(
    "camera",
    -Math.PI / 2,
    CAMERA.beta,
    CAMERA.radius,
    new Vector3(0, SOAP_SIZE.height / 2, 0),
    scene,
  );
  camera.minZ = 0.01;
  camera.fov = CAMERA.fov;
  // The chase camera is code-owned: no attachControl, so touches and mouse
  // gestures (pinch, drag-orbit, wheel) can never move it during driving.

  const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
  light.intensity = 0.6;
  // Directional fill so vertical faces (walls) shade differently from
  // floors; without it the corridor edges read as background.
  const sun = new DirectionalLight(
    "sun",
    new Vector3(-0.4, -1, -0.55).normalize(),
    scene,
  );
  sun.intensity = 0.7;

  const havok = await HavokPhysics();
  const physicsPlugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(...GRAVITY), physicsPlugin);

  const track = await loadTrack(trackBaseUrl(), scene);
  // Flat GLB colors give no motion parallax; a shared meter-scaled grid
  // multiplies onto untextured visual materials (zone colors stay
  // authored). Tracks that ship real albedo textures keep them.
  const grid = createGridTexture(scene);
  for (const mesh of track.visualMeshes) {
    if (
      mesh.material instanceof PBRMaterial &&
      mesh.material.albedoTexture === null
    ) {
      mesh.material.albedoTexture = grid;
    }
  }
  const race = new RaceState(track.manifest);
  let bestTime = loadBestTime(track.manifest.metadata.id);
  let finishRecorded = false;

  const soap = MeshBuilder.CreateBox("soap-placeholder", SOAP_SIZE, scene);
  const soapMaterial = new StandardMaterial("soap-material", scene);
  soapMaterial.diffuseColor = new Color3(0.95, 0.87, 0.55);
  soap.material = soapMaterial;

  const consumable = new ConsumableSoapController(
    DEFAULT_CONSUMABLE_SOAP_CONFIG,
  );
  const rig = new SoapRig(
    scene,
    soap,
    consumable,
    consumable.config.mass,
    SOAP_SIZE,
  );
  let boostCharges = START_CHARGES;
  let boostHeld = false;
  let stallSteps = 0;
  const stallVelocity = new Vector3();
  const launch = () => {
    rig.queueLaunch(consumable.config.launchSpeed);
    stallSteps = 0;
  };
  const spawn = race.respawnTarget();
  rig.teleport(spawn.position, spawn.rotation);
  launch();

  const pickups = (DEV_PICKUPS[track.manifest.metadata.id] ?? []).map(
    (position, i) => {
      const mesh = MeshBuilder.CreateTorus(
        `dev-pickup-${i}`,
        { diameter: 0.3, thickness: 0.05, tessellation: 20 },
        scene,
      );
      const material = new StandardMaterial(`dev-pickup-mat-${i}`, scene);
      material.diffuseColor = new Color3(0.98, 0.83, 0.2);
      material.emissiveColor = new Color3(0.5, 0.4, 0.05);
      mesh.material = material;
      mesh.position.set(...position);
      return { mesh, collected: false };
    },
  );

  // Blob shadow: a dark disc projected onto the ground below the soap
  // gives the height/drift cue that flat lighting cannot.
  const blobShadow = MeshBuilder.CreateDisc(
    "soap-shadow",
    { radius: 0.05, tessellation: 24 },
    scene,
  );
  const blobShadowMaterial = new StandardMaterial("soap-shadow-mat", scene);
  blobShadowMaterial.diffuseColor = Color3.Black();
  blobShadowMaterial.specularColor = Color3.Black();
  blobShadowMaterial.disableLighting = true;
  blobShadowMaterial.alpha = 0.3;
  blobShadow.material = blobShadowMaterial;
  blobShadow.rotationQuaternion = Quaternion.Identity();
  blobShadow.isPickable = false;

  const surfaces = new SurfaceTracker(physicsPlugin, track.surfaceBodies);
  // Preallocated with every declared surface id so the per-step update
  // below only writes existing keys (no allocations in the fixed step).
  let statMaxSpeed = 0;
  const statSurfaces = new Map<string, boolean>();
  for (const surface of track.surfaceBodies.values()) {
    statSurfaces.set(surface.id, false);
  }

  const input = new PlayerInput();
  input.attachKeyboard(window);
  input.attachTouchControls(document);
  const analogPad = document.getElementById("analog-pad");
  const padDot = document.getElementById("pad-dot");
  if (analogPad !== null) {
    input.attachAnalogPad(analogPad, padDot ?? undefined);
  }

  // Fires once per fixed lockstep, never per render frame.
  scene.onBeforeStepObservable.add(() => {
    const frameInput = input.update();
    if (input.consumeRestart()) {
      race.restart();
      finishRecorded = false;
      const start = race.respawnTarget();
      rig.teleport(start.position, start.rotation);
      consumable.resetMass();
      boostCharges = START_CHARGES;
      launch();
      for (const pickup of pickups) {
        pickup.collected = false;
        pickup.mesh.isVisible = true;
      }
    } else if (input.consumeReset() || soap.position.y < race.failHeight) {
      const target = race.respawnTarget();
      rig.teleport(target.position, target.rotation);
      boostCharges = Math.max(boostCharges, START_CHARGES);
      launch();
    } else if (consumable.massFraction === 0 || stallSteps >= STALL_STEPS) {
      // Fail states: the bar wore away, or the soap stopped — with no
      // self-propulsion, sustained near-stop is death (SOAP_HANDLING.md).
      // Respawn keeps a partial bar, refills starting charges, and
      // relaunches.
      const target = race.respawnTarget();
      rig.teleport(target.position, target.rotation);
      if (consumable.massFraction === 0) {
        consumable.resetMass(RESPAWN_MASS);
      }
      boostCharges = Math.max(boostCharges, START_CHARGES);
      launch();
    }
    // Stall-death policy lives in isStalledStep (unit-tested): a
    // falling soap is not stalled. Auto-cruise means a sustained stop
    // is always a wall pin, so death is unconditional.
    rig.body.getLinearVelocityToRef(stallVelocity);
    stallSteps = isStalledStep(
      consumable.config,
      rig.horizontalSpeed(),
      stallVelocity.y,
    )
      ? stallSteps + 1
      : 0;
    for (const pickup of pickups) {
      if (!pickup.collected) {
        const dx = soap.position.x - pickup.mesh.position.x;
        const dy = soap.position.y - pickup.mesh.position.y;
        const dz = soap.position.z - pickup.mesh.position.z;
        const r = PICKUP_RADIUS;
        if (dx * dx + dy * dy + dz * dz < r * r) {
          pickup.collected = true;
          pickup.mesh.isVisible = false;
          boostCharges = Math.min(boostCharges + 1, MAX_CHARGES);
        }
      }
    }
    // The throttle input is the boost button: one charge per press.
    // While a launch is pending its setLinearVelocity would wipe the
    // impulse, so the press is ignored and the charge kept.
    if (
      frameInput.throttle > 0 &&
      !boostHeld &&
      boostCharges > 0 &&
      !rig.launchPending
    ) {
      boostCharges -= 1;
      rig.boostImpulse(BOOST_DELTA_V, consumable.config.mass);
    }
    boostHeld = frameInput.throttle > 0;
    surfaces.update(soap.position);
    rig.applyStep(frameInput, surfaces.modifier);
    statMaxSpeed = Math.max(statMaxSpeed, rig.horizontalSpeed());
    const statSurface = surfaces.surfaceId();
    if (statSurface !== null) {
      statSurfaces.set(statSurface, true);
    }
    // There is no self-throttle; the run begins at the launch itself.
    race.update(soap.position, true, PHYSICS_STEP_SECONDS);
    if (race.finished && race.finishSeconds !== null && !finishRecorded) {
      finishRecorded = true;
      bestTime = recordTime(track.manifest.metadata.id, race.finishSeconds);
    }
  });

  const hud = new Hud(hudElement, track.manifest.metadata.name);
  const debugVectors = new DebugVectors(scene);
  const debugVelocity = new Vector3();
  const debugHeading = new Vector3();
  const shadowRay = new PhysicsRaycastResult();
  const shadowFrom = new Vector3();
  const shadowTo = new Vector3();
  const shadowQuery = {
    membership: 0xffffffff,
    collideWith: TRACK_FILTER_GROUP,
  };
  const lookAhead = new Vector3();
  scene.onBeforeRenderObservable.add(() => {
    rig.body.getLinearVelocityToRef(debugVelocity);
    soap.getDirectionToRef(Axis.Z, debugHeading);

    // Camera target leads the soap along its horizontal velocity (see
    // CAMERA.lookAheadTime); a respawn zeroes velocity, so the target
    // snaps back with the teleport itself.
    lookAhead
      .set(debugVelocity.x, 0, debugVelocity.z)
      .scaleInPlace(CAMERA.lookAheadTime);
    const lead = lookAhead.length();
    if (lead > CAMERA.lookAheadMax) {
      lookAhead.scaleInPlace(CAMERA.lookAheadMax / lead);
    }
    camera.target.copyFrom(soap.position).addInPlace(lookAhead);

    // Swing the camera behind the soap's heading (shortest arc), so the
    // corridor ahead stays in frame through turns.
    if (
      debugHeading.x * debugHeading.x + debugHeading.z * debugHeading.z >
      1e-6
    ) {
      const desiredAlpha = Math.atan2(-debugHeading.z, -debugHeading.x);
      const delta = desiredAlpha - camera.alpha;
      const shortest = Math.atan2(Math.sin(delta), Math.cos(delta));
      const dt = engine.getDeltaTime() / 1000;
      camera.alpha += shortest * Math.min(1, CAMERA.followRate * dt);
    }

    // Project the blob shadow onto whatever track geometry is below.
    shadowFrom.copyFrom(soap.position);
    shadowTo.copyFrom(soap.position);
    shadowTo.y -= 2;
    physicsPlugin.raycast(shadowFrom, shadowTo, shadowRay, shadowQuery);
    if (shadowRay.hasHit && blobShadow.rotationQuaternion !== null) {
      blobShadow.isVisible = true;
      blobShadow.position.copyFrom(shadowRay.hitPointWorld);
      blobShadow.position.y += 0.003;
      Quaternion.FromUnitVectorsToRef(
        Axis.Z,
        shadowRay.hitNormalWorld,
        blobShadow.rotationQuaternion,
      );
    } else {
      blobShadow.isVisible = false;
    }

    // Visual wear: volume-preserving-ish shrink, floored for readability.
    // The physics shape is untouched (collider shrink is out of scope).
    const scale = Math.max(
      MIN_VISUAL_SCALE,
      Math.cbrt(consumable.massFraction),
    );
    soap.scaling.setAll(scale);

    debugVectors.update(soap.absolutePosition, debugVelocity, debugHeading);
    hud.update(race, bestTime, consumable.massFraction, boostCharges);
  });

  if (new URLSearchParams(window.location.search).get("debug") === "1") {
    const debugElement = document.getElementById("debug-overlay");
    if (debugElement !== null) {
      // Drift readout for handling tuning (plan 008 round 4): the angle
      // between horizontal heading and velocity, from the vectors the
      // render observer above keeps fresh.
      new DebugOverlay(
        debugElement,
        scene,
        engine,
        () => {
          const speed = Math.hypot(debugVelocity.x, debugVelocity.z);
          const heading = Math.hypot(debugHeading.x, debugHeading.z);
          if (speed < 0.1 || heading < 1e-3) {
            return null;
          }
          const cos =
            (debugVelocity.x * debugHeading.x +
              debugVelocity.z * debugHeading.z) /
            (speed * heading);
          return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
        },
        () => lookAhead.length(),
      );
    }
  }

  const render = () => {
    scene.render();
  };
  engine.runRenderLoop(render);
  window.addEventListener("resize", () => {
    engine.resize();
  });
  // Pause when hidden (docs/technical/MOBILE.md). Disabling the performance
  // monitor clears its last frame timestamp, so the first resumed frame does
  // not see the whole hidden period as delta — without this, lockstep drains
  // up to Scene.MaxDeltaTime (1 s) of catch-up steps and the race timer jumps.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      engine.stopRenderLoop();
      engine.performanceMonitor.disable();
      input.clear();
    } else {
      engine.performanceMonitor.enable();
      engine.runRenderLoop(render);
    }
  });

  return {
    engine,
    horizontalSpeed: () => rig.horizontalSpeed(),
    position: () => [soap.position.x, soap.position.y, soap.position.z],
    surface: () => surfaces.surfaceId(),
    stepStats: () => ({
      maxSpeed: statMaxSpeed,
      surfaces: [...statSurfaces.entries()]
        .filter(([, seen]) => seen)
        .map(([id]) => id),
      mass: consumable.massFraction,
      charges: boostCharges,
    }),
    wearOut: () => consumable.resetMass(0),
    race: () => ({
      passed: race.passedCount,
      total: race.totalCount,
      finished: race.finished,
      elapsed: race.elapsedSeconds,
      best: bestTime,
    }),
  };
}

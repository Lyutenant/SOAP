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
  DEFAULT_SOAP_CONTROLLER_CONFIG,
  GRAVITY,
  PHYSICS_STEP_SECONDS,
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
 * Chase framing (docs/game-design/OVERVIEW.md): far enough back and low
 * enough that several meters of corridor ahead stay in frame.
 */
const CAMERA_RADIUS = 1.3;
const CAMERA_BETA = 1.05; // polar angle from +Y: ~30° above the horizon, clears the walls
/** How fast the camera swings behind the soap's heading, per second. */
const CAMERA_FOLLOW_RATE = 2.5;

export interface GameHandles {
  engine: Engine;
  horizontalSpeed(): number;
  position(): [number, number, number];
  /** Id of the declared surface under the soap, or null. */
  surface(): string | null;
  /**
   * Peak speed and surfaces seen, accumulated inside the fixed step so
   * e2e assertions cannot miss short-lived states when frames stall.
   */
  stepStats(): { maxSpeed: number; surfaces: string[] };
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
    CAMERA_BETA,
    CAMERA_RADIUS,
    new Vector3(0, SOAP_SIZE.height / 2, 0),
    scene,
  );
  camera.minZ = 0.01;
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
  const rig = new SoapRig(
    scene,
    soap,
    DEFAULT_SOAP_CONTROLLER_CONFIG,
    SOAP_SIZE,
  );
  const spawn = race.respawnTarget();
  rig.teleport(spawn.position, spawn.rotation);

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

  // Fires once per fixed lockstep, never per render frame.
  scene.onBeforeStepObservable.add(() => {
    const frameInput = input.update();
    if (input.consumeRestart()) {
      race.restart();
      finishRecorded = false;
      const start = race.respawnTarget();
      rig.teleport(start.position, start.rotation);
    } else if (input.consumeReset() || soap.position.y < race.failHeight) {
      const target = race.respawnTarget();
      rig.teleport(target.position, target.rotation);
    }
    surfaces.update(soap.position);
    rig.applyStep(frameInput, surfaces.modifier);
    statMaxSpeed = Math.max(statMaxSpeed, rig.horizontalSpeed());
    const statSurface = surfaces.surfaceId();
    if (statSurface !== null) {
      statSurfaces.set(statSurface, true);
    }
    race.update(soap.position, frameInput.throttle > 0, PHYSICS_STEP_SECONDS);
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
  scene.onBeforeRenderObservable.add(() => {
    camera.target.copyFrom(soap.position);
    rig.body.getLinearVelocityToRef(debugVelocity);
    soap.getDirectionToRef(Axis.Z, debugHeading);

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
      camera.alpha += shortest * Math.min(1, CAMERA_FOLLOW_RATE * dt);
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

    debugVectors.update(soap.absolutePosition, debugVelocity, debugHeading);
    hud.update(race, bestTime);
  });

  if (new URLSearchParams(window.location.search).get("debug") === "1") {
    const debugElement = document.getElementById("debug-overlay");
    if (debugElement !== null) {
      new DebugOverlay(debugElement, scene, engine);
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
    }),
    race: () => ({
      passed: race.passedCount,
      total: race.totalCount,
      finished: race.finished,
      elapsed: race.elapsedSeconds,
      best: bestTime,
    }),
  };
}

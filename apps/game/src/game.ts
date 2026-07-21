import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import HavokPhysics from "@babylonjs/havok";
import {
  DEFAULT_SOAP_CONTROLLER_CONFIG,
  GRAVITY,
  PHYSICS_STEP_SECONDS,
} from "@soap/physics";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
import { DebugVectors } from "./debug";
import { DebugOverlay } from "./debugOverlay";
import { Hud } from "./hud";
import { PlayerInput } from "./input";
import { SoapRig } from "./soap";
import { loadTrack } from "./track/loader";
import { RaceState } from "./track/race";
import { loadBestTime, recordTime } from "./track/storage";
import { SurfaceTracker } from "./track/surfaces";

/** Placeholder soap dimensions in meters. See docs/game-design/TRACKS_AND_ENVIRONMENTS.md. */
const SOAP_SIZE = { width: 0.05, height: 0.025, depth: 0.08 };

export interface GameHandles {
  engine: Engine;
  horizontalSpeed(): number;
  position(): [number, number, number];
  /** Id of the declared surface under the soap, or null. */
  surface(): string | null;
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
    Math.PI / 3,
    0.8,
    new Vector3(0, SOAP_SIZE.height / 2, 0),
    scene,
  );
  camera.minZ = 0.01;
  // The chase camera is code-owned: no attachControl, so touches and mouse
  // gestures (pinch, drag-orbit, wheel) can never move it during driving.

  const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const havok = await HavokPhysics();
  const physicsPlugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(...GRAVITY), physicsPlugin);

  const track = await loadTrack(trackBaseUrl(), scene);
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

  const surfaces = new SurfaceTracker(physicsPlugin, track.surfaceBodies);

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
  scene.onBeforeRenderObservable.add(() => {
    camera.target.copyFrom(soap.position);
    rig.body.getLinearVelocityToRef(debugVelocity);
    soap.getDirectionToRef(Axis.Z, debugHeading);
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
    race: () => ({
      passed: race.passedCount,
      total: race.totalCount,
      finished: race.finished,
      elapsed: race.elapsedSeconds,
      best: bestTime,
    }),
  };
}

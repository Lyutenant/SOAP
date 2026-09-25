import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { PhysicsRaycastResult } from "@babylonjs/core/Physics/physicsRaycastResult";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import HavokPhysics from "@babylonjs/havok";
import { GRAVITY, PHYSICS_STEP_SECONDS } from "@soap/physics";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
// GPU-dependent, tree-shaken side effects: on GPUs with float-render
// support, PBR expands its embedded BRDF texture through an rgbdDecode
// postprocess. Without these imports Babylon falls back to fetching
// ".fx" files over HTTP, and the dev/static server answers with HTML.
import "@babylonjs/core/Shaders/postprocess.vertex";
import "@babylonjs/core/Shaders/rgbdDecode.fragment";
import { DebugVectors } from "./debug";
import { DebugOverlay } from "./debugOverlay";
import { TRACK_FILTER_GROUP } from "./collisionGroups";
import { PlayerInput } from "./input";
import {
  COUNTDOWN_STEP,
  IMPACT_DV,
  RaceSim,
  SOAP_SIZE,
  type RacePhase,
} from "./sim/raceSim";
import { BotDriver, type BotStyle } from "./sim/botDriver";
import { loadTrack } from "./track/loader";
import { manifestRotationToQuaternion } from "./track/race";
import { loadBestTime, recordTime } from "./track/storage";
import { ChaseCamera } from "./render/chaseCamera";
import { DriveEffects } from "./render/effects";
import { createEnvironment, themeFor } from "./render/environment";
import { dressTrack, surfaceLook } from "./render/materials";
import { createPostFx } from "./render/postfx";
import { createFinishArch, PickupVisual } from "./render/props";
import { FrameRateWatch, initialQuality, QUALITY } from "./render/quality";
import { SOAP_SKINS, SoapVisual, type SoapSkin } from "./render/soapVisual";
import { SoapTrail } from "./render/soapTrail";
import { createRoom } from "./render/room";
import { createSpriteTexture, TextureLibrary } from "./render/textures";

export type { RacePhase };

/** Attract mode lingers this long on a finish before going again. */
const ATTRACT_RESTART_SECONDS = 4;

/** Presentation events, emitted from the render loop (never the fixed step). */
export type GameEvent =
  | { type: "countdown"; value: number }
  | { type: "go" }
  | { type: "checkpoint"; index: number; total: number; split: number }
  | { type: "pickup"; charges: number }
  | { type: "boost"; charges: number }
  | { type: "respawn"; reason: "manual" | "fall" | "stall" | "worn" }
  | { type: "impact"; strength: number }
  | {
      type: "finish";
      seconds: number;
      best: number | null;
      previousBest: number | null;
    }
  | { type: "restart" };

export interface GameOptions {
  /** Skip the 3-2-1 countdown (e2e tests and instant restarts). */
  skipCountdown?: boolean;
  /**
   * The track bot drives (BotDriver, sim/botDriver.ts): player steering
   * and boost are ignored; restart, respawn and pause still work.
   */
  autopilot?: boolean;
  /** The bot's driving style; default "careful". */
  autopilotStyle?: BotStyle;
  /**
   * Attract mode for a title-screen backdrop: autopilot on, no
   * countdown, restarts by itself a few seconds after each finish, and
   * never records best times.
   */
  attract?: boolean;
  /** Track to load instead of the page's `?track=` (title background). */
  trackId?: string;
  skin?: SoapSkin;
  onEvent?(event: GameEvent): void;
}

/** Everything a presentation layer (HUD, audio) reads each frame. */
export interface GameSnapshot {
  phase: RacePhase;
  elapsed: number;
  passed: number;
  total: number;
  best: number | null;
  massFraction: number;
  charges: number;
  speed: number;
  brake: number;
  steer: number;
  grounded: boolean;
  surface: "neutral" | "wet" | "sticky" | "boost" | null;
  countdown: number;
}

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
    /** Manual (R / respawn button) respawns so far. */
    manualRespawns: number;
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
  snapshot(): GameSnapshot;
  input: PlayerInput;
  trackName: string;
  trackId: string;
  paused(): boolean;
  setPaused(paused: boolean): void;
  restart(): void;
  setSkin(skin: SoapSkin): void;
}

/**
 * Track directories sit alongside the site (see vite.config.ts). Resolved
 * relative to the page so the game works from any mount path: served at
 * /soap/, the test track is /soap/test-flat.
 */
function trackBaseUrl(trackId?: string): string {
  const requested =
    trackId ??
    new URLSearchParams(window.location.search).get("track") ??
    "test-flat";
  if (!/^[a-z0-9][a-z0-9-]*$/.test(requested)) {
    throw new Error(`invalid track id "${requested}"`);
  }
  return new URL(`./${requested}`, window.location.href).pathname;
}

/**
 * Boot the engine in deterministic lockstep (fixed 60 Hz physics with
 * bounded catch-up; see docs/technical/PHYSICS.md), load the track, and
 * wire the soap controller, race state, and presentation. Resolves once
 * the first frame can render. Throws TrackLoadError on invalid tracks;
 * nothing partial keeps running.
 */
export async function createGame(
  canvas: HTMLCanvasElement,
  options: GameOptions = {},
): Promise<GameHandles> {
  const quality = QUALITY[initialQuality()];
  const engine = new Engine(
    canvas,
    true,
    {
      adaptToDeviceRatio: true,
      deterministicLockstep: true,
      lockstepMaxSteps: 4,
      timeStep: PHYSICS_STEP_SECONDS,
      stencil: true,
    },
    true,
  );
  // Cap the render resolution on dense screens (quality tier); the frame
  // watch below lowers it further if the device cannot hold the budget.
  let pixelRatio = Math.min(window.devicePixelRatio, quality.maxPixelRatio);
  engine.setHardwareScalingLevel(1 / pixelRatio);
  const scene = new Scene(engine);
  // glTF is right-handed; keeping the scene right-handed means manifest
  // coordinates and GLB coordinates are the same space.
  scene.useRightHandedSystem = true;

  const havok = await HavokPhysics();
  const physicsPlugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(...GRAVITY), physicsPlugin);

  const track = await loadTrack(trackBaseUrl(options.trackId), scene);
  const trackId = track.manifest.metadata.id;
  const theme = themeFor(trackId, track.manifest.scene.theme);
  const environment = createEnvironment(scene, theme, quality);
  const textures = new TextureLibrary(scene, quality.textureSize);
  const dressing = dressTrack(
    scene,
    track.visualMeshes,
    track.manifest.surfaces ?? [],
    track.manifest.route.centerline,
    quality,
    textures,
  );
  for (const mesh of track.visualMeshes) {
    if (mesh.getTotalVertices() > 0) {
      environment.addShadowCaster(mesh);
    }
  }

  let bestTime = loadBestTime(trackId);
  let previousBest: number | null = bestTime;
  const attract = options.attract === true;
  const input = new PlayerInput();
  const sim = new RaceSim(scene, physicsPlugin, track, input, {
    skipCountdown: options.skipCountdown === true || attract,
    // Recorded from the fixed step so race().best is current the moment
    // race().finished turns true. Attract runs are not the player's.
    onFinish(seconds) {
      if (!attract) {
        previousBest = bestTime;
        bestTime = recordTime(trackId, seconds);
      }
    },
  });
  // The bot takes over the sim's input; the player's keys still reach
  // it for restart and respawn through the fallback.
  const driver =
    attract || options.autopilot === true
      ? new BotDriver(sim, physicsPlugin, track.manifest, {
          style: options.autopilotStyle,
          fallback: input,
        })
      : null;
  if (driver !== null) {
    sim.input = driver;
  }
  const { race, rig, consumable, soap, surfaces, pending } = sim;
  const bounds = {
    min: new Vector3(Infinity, Infinity, Infinity),
    max: new Vector3(-Infinity, -Infinity, -Infinity),
  };
  for (const mesh of track.visualMeshes) {
    if (mesh.getTotalVertices() > 0) {
      const box = mesh.getBoundingInfo().boundingBox;
      bounds.min.minimizeInPlace(box.minimumWorld);
      bounds.max.maximizeInPlace(box.maximumWorld);
    }
  }
  // Scenery only: the room floor sits below the fall-out height, so the
  // out-of-bounds respawn always fires before the soap could land on it.
  const room = createRoom(
    scene,
    theme,
    quality,
    bounds,
    Math.min(bounds.min.y, race.failHeight) - 0.5,
  );
  environment.bakeReflections(
    Vector3.Center(bounds.min, bounds.max).set(
      (bounds.min.x + bounds.max.x) / 2,
      race.respawnTarget().position.y + 0.5,
      (bounds.min.z + bounds.max.z) / 2,
    ),
    [...room, ...track.visualMeshes],
  );
  // The physics body's mesh stays an invisible box; the soap you see is
  // SoapVisual, parented to it.
  const visual = new SoapVisual(scene, soap, SOAP_SIZE, options.skin ?? "mint");
  environment.addShadowCaster(visual.mesh);

  const pickupMaterials = PickupVisual.materials(scene);
  const pickups = sim.pickups.map((state, i) => ({
    state,
    visual: new PickupVisual(scene, pickupMaterials, state.position, i),
  }));

  const finishCheckpoint = track.manifest.checkpoints.at(-1);
  if (finishCheckpoint !== undefined) {
    createFinishArch(
      scene,
      new Vector3(...finishCheckpoint.position),
      manifestRotationToQuaternion(finishCheckpoint.rotation, new Quaternion()),
      finishCheckpoint.width,
      finishCheckpoint.height,
    );
  }

  // Contact shadow: a soft dark disc under the bar grounds it even where
  // the real-time shadow map is off (low tier) or too coarse.
  const blobShadow = MeshBuilder.CreatePlane(
    "soap-shadow",
    // ~1.6x the bar's footprint: a soft contact pool around it.
    { size: SOAP_SIZE.depth * 1.6 },
    scene,
  );
  const blobShadowMaterial = new StandardMaterial("soap-shadow-mat", scene);
  blobShadowMaterial.diffuseTexture = createSpriteTexture(scene, "shadow");
  blobShadowMaterial.diffuseTexture.hasAlpha = true;
  blobShadowMaterial.useAlphaFromDiffuseTexture = true;
  blobShadowMaterial.diffuseColor = Color3.Black();
  blobShadowMaterial.specularColor = Color3.Black();
  blobShadowMaterial.disableLighting = true;
  blobShadowMaterial.alpha = 0.55;
  blobShadowMaterial.zOffset = -2;
  blobShadowMaterial.backFaceCulling = false;
  blobShadow.material = blobShadowMaterial;
  blobShadow.rotationQuaternion = Quaternion.Identity();
  blobShadow.isPickable = false;

  const surfaceLooks = new Map<string, GameSnapshot["surface"]>();
  for (const surface of track.surfaceBodies.values()) {
    surfaceLooks.set(surface.id, surfaceLook(surface) ?? "neutral");
  }

  input.attachKeyboard(window);
  input.attachTouchControls(document);
  const analogPad = document.getElementById("analog-pad");
  const padDot = document.getElementById("pad-dot");
  if (analogPad !== null) {
    input.attachAnalogPad(analogPad, padDot ?? undefined);
  }

  const checkpointSplits: number[] = [];

  const debugMode =
    new URLSearchParams(window.location.search).get("debug") === "1";
  const debugVectors = debugMode ? new DebugVectors(scene) : null;
  const velocity = new Vector3();
  const heading = new Vector3();
  const shadowRay = new PhysicsRaycastResult();
  const shadowFrom = new Vector3();
  const shadowTo = new Vector3();
  const shadowQuery = {
    membership: 0xffffffff,
    collideWith: TRACK_FILTER_GROUP,
  };
  const cameraRay = new PhysicsRaycastResult();
  const cameraRayTo = new Vector3();
  const chase = new ChaseCamera(scene, soap.position, (from, dir, max) => {
    cameraRayTo.copyFrom(dir).scaleInPlace(max).addInPlace(from);
    physicsPlugin.raycast(from, cameraRayTo, cameraRay, shadowQuery);
    return cameraRay.hasHit
      ? Vector3.Distance(from, cameraRay.hitPointWorld)
      : Infinity;
  });
  soap.getDirectionToRef(Axis.Z, heading);
  chase.snap(soap.position, heading);
  chase.cinematic = options.attract === true;
  const camera = chase.camera;
  const postFx = createPostFx(scene, camera, theme, quality);
  const effects = new DriveEffects(scene, quality);
  const trail = new SoapTrail(scene);
  trail.setColor(
    Color3.FromHexString(SOAP_SKINS[options.skin ?? "mint"].color),
  );
  const frameWatch = new FrameRateWatch();
  const emit = (event: GameEvent) => options.onEvent?.(event);
  let sceneSeconds = 0;
  let countdownShown = 0;
  /** Attract mode: render-time seconds until the post-finish restart. */
  let attractRestartIn = 0;
  let boostGlow = 0;
  let lastForwardSpeed = 0;
  const burstPoint = new Vector3();
  const cameraForward = new Vector3();
  const snapshot: GameSnapshot = {
    phase: sim.phase,
    elapsed: 0,
    passed: 0,
    total: race.totalCount,
    best: bestTime,
    massFraction: 1,
    charges: sim.charges,
    speed: 0,
    brake: 0,
    steer: 0,
    grounded: true,
    surface: null,
    countdown: 0,
  };
  const fxState = {
    position: soap.position,
    forward: new Vector3(),
    speed: 0,
    brake: 0,
    grounded: true,
    wet: false,
    boosting: false,
  };

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.1);
    sceneSeconds += dt;
    if (frameWatch.push(engine.getDeltaTime()) && pixelRatio > 1) {
      // Hold the frame budget: trade resolution before anything else.
      pixelRatio = Math.max(1, pixelRatio - 0.25);
      engine.setHardwareScalingLevel(1 / pixelRatio);
    }

    // Countdown runs on render time; GO launches the soap.
    if (sim.phase === "countdown") {
      const go = sim.advanceCountdown(dt);
      const shown = Math.ceil(sim.countdownLeft / COUNTDOWN_STEP);
      if (shown !== countdownShown && shown > 0) {
        countdownShown = shown;
        emit({ type: "countdown", value: shown });
      }
      if (go) {
        countdownShown = 0;
        emit({ type: "go" });
      }
    }

    if (pending.restart) {
      pending.restart = false;
      checkpointSplits.length = 0;
      for (const pickup of pickups) {
        pickup.visual.reset();
      }
      soap.getDirectionToRef(Axis.Z, heading);
      chase.snap(soap.position, heading);
      trail.cut();
      emit({ type: "restart" });
    }
    while (pending.checkpoints > 0) {
      pending.checkpoints -= 1;
      const index = race.passedCount - pending.checkpoints;
      checkpointSplits.push(race.elapsedSeconds);
      burstPoint.copyFrom(soap.position);
      burstPoint.y += 0.1;
      effects.burst(burstPoint, "bubbles", 24);
      if (index < race.totalCount) {
        emit({
          type: "checkpoint",
          index,
          total: race.totalCount,
          split: race.elapsedSeconds,
        });
      }
    }
    while (pending.pickups > 0) {
      pending.pickups -= 1;
      for (const pickup of pickups) {
        if (pickup.state.collected && pickup.visual.root.isEnabled()) {
          pickup.visual.collect(sceneSeconds);
          effects.burst(pickup.visual.position, "sparkle", 30);
          effects.burst(pickup.visual.position, "bubbles", 12);
        }
      }
      emit({ type: "pickup", charges: sim.charges });
    }
    while (pending.boosts > 0) {
      pending.boosts -= 1;
      boostGlow = 1;
      visual.punch(-1.2);
      chase.kick(0.35);
      effects.burst(soap.position, "sparkle", 20);
      emit({ type: "boost", charges: sim.charges });
    }
    if (pending.respawn !== null) {
      const reason = pending.respawn;
      pending.respawn = null;
      soap.getDirectionToRef(Axis.Z, heading);
      chase.snap(soap.position, heading);
      trail.cut();
      effects.burst(soap.position, "bubbles", 20);
      emit({ type: "respawn", reason });
    }
    if (pending.impact > 0) {
      const strength = Math.min(1, (pending.impact - IMPACT_DV) / 2.5 + 0.15);
      pending.impact = 0;
      chase.kick(strength * 0.6);
      visual.punch(strength * 2.2);
      emit({ type: "impact", strength });
    }
    if (attract && sim.phase === "finished" && !pending.finish) {
      attractRestartIn -= dt;
      if (attractRestartIn <= 0) {
        sim.restart();
      }
    }
    if (pending.finish) {
      pending.finish = false;
      attractRestartIn = ATTRACT_RESTART_SECONDS;
      effects.burst(soap.position, "sparkle", 60);
      effects.burst(soap.position, "bubbles", 40);
      emit({
        type: "finish",
        seconds: race.finishSeconds ?? race.elapsedSeconds,
        best: bestTime,
        previousBest,
      });
    }

    rig.body.getLinearVelocityToRef(velocity);
    soap.getDirectionToRef(Axis.Z, heading);
    chase.update(dt, soap.position, velocity, heading);
    environment.follow(camera.target);
    dressing.update(sceneSeconds);
    for (const pickup of pickups) {
      pickup.visual.update(sceneSeconds);
    }

    // Project the contact shadow onto whatever track geometry is below.
    shadowFrom.copyFrom(soap.position);
    shadowTo.copyFrom(soap.position);
    shadowTo.y -= 2;
    physicsPlugin.raycast(shadowFrom, shadowTo, shadowRay, shadowQuery);
    if (shadowRay.hasHit && blobShadow.rotationQuaternion !== null) {
      blobShadow.isVisible = true;
      blobShadow.position.copyFrom(shadowRay.hitPointWorld);
      blobShadow.position.y += 0.002;
      const height = soap.position.y - shadowRay.hitPointWorld.y;
      blobShadowMaterial.alpha = Math.max(0, 0.55 - height * 1.5);
      Quaternion.FromUnitVectorsToRef(
        Axis.Z,
        shadowRay.hitNormalWorld,
        blobShadow.rotationQuaternion,
      );
    } else {
      blobShadow.isVisible = false;
    }

    // Presentation state.
    const speed = Math.hypot(velocity.x, velocity.z);
    const headingLength = Math.hypot(heading.x, heading.z) || 1;
    const forwardSpeed =
      (velocity.x * heading.x + velocity.z * heading.z) / headingLength;
    const lateral =
      (velocity.x * heading.z - velocity.z * heading.x) / headingLength;
    const accel = dt > 0 ? (forwardSpeed - lastForwardSpeed) / dt : 0;
    lastForwardSpeed = forwardSpeed;
    visual.update(dt, consumable.massFraction, accel, lateral);
    boostGlow = Math.max(0, boostGlow - dt * 1.4);
    postFx.setBoost(boostGlow);

    const frameInput = driver?.current ?? input.input;
    const surfaceId = surfaces.surfaceId();
    fxState.forward.set(heading.x, 0, heading.z).normalize();
    fxState.speed = sim.phase === "countdown" ? 0 : speed;
    fxState.brake = Math.min(1, frameInput.brake);
    fxState.grounded = sim.grounded;
    fxState.wet = surfaceId !== null && surfaceLooks.get(surfaceId) === "wet";
    fxState.boosting = boostGlow > 0.3;
    camera.getDirectionToRef(Axis.Z, cameraForward);
    cameraForward.y = 0;
    cameraForward.normalize();
    effects.update(fxState, camera.target, cameraForward);
    // Soap film on the floor: only while the bar is actually touching
    // it; thinner as the bar wears, stronger under braking.
    const onFloor =
      sim.phase !== "countdown" &&
      shadowRay.hasHit &&
      soap.position.y - shadowRay.hitPointWorld.y < SOAP_SIZE.height * 1.2;
    trail.update(
      dt,
      onFloor,
      shadowRay.hitPointWorld,
      shadowRay.hitNormalWorld,
      fxState.forward,
      SOAP_SIZE.width *
        1.1 *
        Math.max(0.35, Math.cbrt(consumable.massFraction)),
      0.14 + 0.36 * fxState.brake,
    );
    postFx.setSpeed(Math.min(1, Math.max(0, (speed - 3.5) / 4)) * 0.85);

    snapshot.phase = sim.phase;
    snapshot.elapsed = race.elapsedSeconds;
    snapshot.passed = race.passedCount;
    snapshot.best = bestTime;
    snapshot.massFraction = consumable.massFraction;
    snapshot.charges = sim.charges;
    snapshot.speed = speed;
    snapshot.brake = fxState.brake;
    snapshot.steer = frameInput.steer;
    snapshot.grounded = sim.grounded;
    snapshot.surface =
      surfaceId === null ? null : (surfaceLooks.get(surfaceId) ?? "neutral");
    snapshot.countdown =
      sim.phase === "countdown"
        ? Math.ceil(sim.countdownLeft / COUNTDOWN_STEP)
        : 0;

    debugVectors?.update(soap.absolutePosition, velocity, heading);
  });

  if (debugMode) {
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
          const speed = Math.hypot(velocity.x, velocity.z);
          const length = Math.hypot(heading.x, heading.z);
          if (speed < 0.1 || length < 1e-3) {
            return null;
          }
          const cos =
            (velocity.x * heading.x + velocity.z * heading.z) /
            (speed * length);
          return (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
        },
        () => chase.lead,
      );
    }
  }

  if (import.meta.env.DEV) {
    // Dev-only inspection hook for scripts/screenshot.mjs --eval.
    (window as unknown as { __SOAP_SCENE__?: Scene }).__SOAP_SCENE__ = scene;
  }

  let isPaused = false;
  const render = () => {
    scene.render();
  };
  engine.runRenderLoop(render);
  window.addEventListener("resize", () => {
    engine.resize();
  });
  const pauseLoop = () => {
    engine.stopRenderLoop();
    engine.performanceMonitor.disable();
    input.clear();
  };
  const resumeLoop = () => {
    engine.performanceMonitor.enable();
    engine.runRenderLoop(render);
  };
  // Pause when hidden (docs/technical/MOBILE.md). Disabling the performance
  // monitor clears its last frame timestamp, so the first resumed frame does
  // not see the whole hidden period as delta — without this, lockstep drains
  // up to Scene.MaxDeltaTime (1 s) of catch-up steps and the race timer jumps.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      pauseLoop();
    } else if (!isPaused) {
      resumeLoop();
    }
  });

  return {
    engine,
    input,
    trackName: track.manifest.metadata.name,
    trackId,
    horizontalSpeed: () => rig.horizontalSpeed(),
    position: () => [soap.position.x, soap.position.y, soap.position.z],
    surface: () => surfaces.surfaceId(),
    stepStats: () => ({
      maxSpeed: sim.stats.maxSpeed,
      surfaces: [...sim.stats.surfaces.entries()]
        .filter(([, seen]) => seen)
        .map(([id]) => id),
      mass: consumable.massFraction,
      charges: sim.charges,
      manualRespawns: sim.respawns.manual,
    }),
    wearOut: () => consumable.resetMass(0),
    race: () => ({
      passed: race.passedCount,
      total: race.totalCount,
      finished: race.finished,
      elapsed: race.elapsedSeconds,
      best: bestTime,
    }),
    snapshot: () => snapshot,
    paused: () => isPaused,
    setPaused(paused) {
      if (paused === isPaused) {
        return;
      }
      isPaused = paused;
      if (paused) {
        pauseLoop();
      } else {
        resumeLoop();
      }
    },
    restart() {
      sim.restart();
    },
    setSkin(skin) {
      visual.setSkin(skin);
      trail.setColor(Color3.FromHexString(SOAP_SKINS[skin].color));
    },
  };
}

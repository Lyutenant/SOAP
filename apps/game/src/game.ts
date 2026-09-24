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
import { Hud } from "./hud";
import { TRACK_FILTER_GROUP } from "./collisionGroups";
import { PlayerInput } from "./input";
import { SoapRig } from "./soap";
import { loadTrack } from "./track/loader";
import { manifestRotationToQuaternion, RaceState } from "./track/race";
import { loadBestTime, recordTime } from "./track/storage";
import { SurfaceTracker } from "./track/surfaces";
import { ChaseCamera } from "./render/chaseCamera";
import { DriveEffects } from "./render/effects";
import { createEnvironment, themeFor } from "./render/environment";
import { dressTrack, surfaceLook } from "./render/materials";
import { createPostFx } from "./render/postfx";
import { createFinishArch, PickupVisual } from "./render/props";
import { FrameRateWatch, initialQuality, QUALITY } from "./render/quality";
import { SoapVisual, type SoapSkin } from "./render/soapVisual";
import { createRoom } from "./render/room";
import { createSpriteTexture, TextureLibrary } from "./render/textures";

/** Placeholder soap dimensions in meters. See docs/game-design/TRACKS_AND_ENVIRONMENTS.md. */
const SOAP_SIZE = { width: 0.05, height: 0.025, depth: 0.08 };

/** Fraction of the bar restored by a zero-mass respawn. */
const RESPAWN_MASS = 0.35;
const PICKUP_RADIUS = 0.25;
/** Boost-charge economy: pickups grant charges, the GO button spends one. */
const START_CHARGES = 2;
const MAX_CHARGES = 3;
const BOOST_DELTA_V = 2.5;
/** Steps of consecutive stall (isStalledStep) before the fail respawn. */
const STALL_STEPS = 60;
/**
 * Horizontal velocity change in one step (m/s) beyond what the
 * controller can cause that counts as a collision knock (feedback only:
 * shake, squash, sound — never gameplay).
 */
const IMPACT_DV = 0.35;
/** Seconds per countdown number (3, 2, 1) before GO. */
const COUNTDOWN_STEP = 0.75;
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

export type RacePhase = "countdown" | "racing" | "finished";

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
 * wire the soap controller, race state, and presentation. Resolves once
 * the first frame can render. Throws TrackLoadError on invalid tracks;
 * nothing partial keeps running.
 */
export async function createGame(
  canvas: HTMLCanvasElement,
  hudElement: HTMLElement,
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

  const track = await loadTrack(trackBaseUrl(), scene);
  const trackId = track.manifest.metadata.id;
  const theme = themeFor(trackId);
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

  const race = new RaceState(track.manifest);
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
  let bestTime = loadBestTime(trackId);
  let finishRecorded = false;

  // The physics body's mesh stays an invisible box; the soap you see is
  // SoapVisual, parented to it.
  const soap = MeshBuilder.CreateBox("soap-placeholder", SOAP_SIZE, scene);
  soap.isVisible = false;
  const visual = new SoapVisual(scene, soap, SOAP_SIZE, options.skin ?? "mint");
  environment.addShadowCaster(visual.mesh);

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
  let phase: RacePhase =
    options.skipCountdown === true ? "racing" : "countdown";
  let countdownLeft = options.skipCountdown === true ? 0 : COUNTDOWN_STEP * 3;
  const spawn = race.respawnTarget();
  rig.teleport(spawn.position, spawn.rotation);
  if (phase === "racing") {
    launch();
  }

  const pickupMaterials = PickupVisual.materials(scene);
  const pickups = (DEV_PICKUPS[trackId] ?? []).map((position, i) => {
    const pickup = new PickupVisual(
      scene,
      pickupMaterials,
      new Vector3(...position),
      i,
    );
    return { visual: pickup, collected: false };
  });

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
    { size: 0.13 },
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

  const surfaces = new SurfaceTracker(physicsPlugin, track.surfaceBodies);
  // Preallocated with every declared surface id so the per-step update
  // below only writes existing keys (no allocations in the fixed step).
  let statMaxSpeed = 0;
  const statSurfaces = new Map<string, boolean>();
  const surfaceLooks = new Map<string, GameSnapshot["surface"]>();
  for (const surface of track.surfaceBodies.values()) {
    statSurfaces.set(surface.id, false);
    surfaceLooks.set(surface.id, surfaceLook(surface) ?? "neutral");
  }

  const input = new PlayerInput();
  input.attachKeyboard(window);
  input.attachTouchControls(document);
  const analogPad = document.getElementById("analog-pad");
  const padDot = document.getElementById("pad-dot");
  if (analogPad !== null) {
    input.attachAnalogPad(analogPad, padDot ?? undefined);
  }

  // Step → render hand-off: the fixed step only sets counters/flags
  // (allocation-free); the render loop turns them into events.
  const pending = {
    pickups: 0,
    boosts: 0,
    checkpoints: 0,
    respawn: null as null | "manual" | "fall" | "stall" | "worn",
    restart: false,
    finish: false,
    impact: 0,
  };
  let previousBest: number | null = bestTime;
  const lastVelocity = new Vector3();
  let grounded = true;
  const checkpointSplits: number[] = [];

  const resetRun = () => {
    race.restart();
    finishRecorded = false;
    const start = race.respawnTarget();
    rig.teleport(start.position, start.rotation);
    consumable.resetMass();
    boostCharges = START_CHARGES;
    for (const pickup of pickups) {
      pickup.collected = false;
      pickup.visual.reset();
    }
    checkpointSplits.length = 0;
    if (options.skipCountdown === true) {
      phase = "racing";
      launch();
    } else {
      phase = "countdown";
      countdownLeft = COUNTDOWN_STEP * 3;
    }
    pending.restart = true;
  };

  // Fires once per fixed lockstep, never per render frame.
  scene.onBeforeStepObservable.add(() => {
    const frameInput = input.update();
    if (input.consumeRestart()) {
      resetRun();
      return;
    }
    if (phase === "countdown") {
      // Resting on the start grid: no controller forces until GO.
      input.consumeReset();
      return;
    }
    if (input.consumeReset() || soap.position.y < race.failHeight) {
      pending.respawn = soap.position.y < race.failHeight ? "fall" : "manual";
      const target = race.respawnTarget();
      rig.teleport(target.position, target.rotation);
      boostCharges = Math.max(boostCharges, START_CHARGES);
      launch();
    } else if (consumable.massFraction === 0 || stallSteps >= STALL_STEPS) {
      // Fail states: the bar wore away, or the soap stopped — with no
      // self-propulsion, sustained near-stop is death (SOAP_HANDLING.md).
      // Respawn keeps a partial bar, refills starting charges, and
      // relaunches.
      pending.respawn = consumable.massFraction === 0 ? "worn" : "stall";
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
    // Collision knock: a horizontal velocity jump no controller force
    // could produce in one step.
    const dvx = stallVelocity.x - lastVelocity.x;
    const dvz = stallVelocity.z - lastVelocity.z;
    const knock = Math.sqrt(dvx * dvx + dvz * dvz);
    if (knock > IMPACT_DV && !rig.launchPending) {
      pending.impact = Math.max(pending.impact, knock);
    }
    for (const pickup of pickups) {
      if (!pickup.collected) {
        const at = pickup.visual.position;
        const dx = soap.position.x - at.x;
        const dy = soap.position.y - at.y;
        const dz = soap.position.z - at.z;
        const r = PICKUP_RADIUS;
        if (dx * dx + dy * dy + dz * dz < r * r) {
          pickup.collected = true;
          boostCharges = Math.min(boostCharges + 1, MAX_CHARGES);
          pending.pickups += 1;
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
      pending.boosts += 1;
    }
    boostHeld = frameInput.throttle > 0;
    surfaces.update(soap.position);
    grounded = surfaces.grounded;
    rig.applyStep(frameInput, surfaces.modifier);
    statMaxSpeed = Math.max(statMaxSpeed, rig.horizontalSpeed());
    const statSurface = surfaces.surfaceId();
    if (statSurface !== null) {
      statSurfaces.set(statSurface, true);
    }
    // There is no self-throttle; the run begins at the launch itself.
    const passedBefore = race.passedCount;
    race.update(soap.position, true, PHYSICS_STEP_SECONDS);
    if (race.passedCount > passedBefore) {
      pending.checkpoints += race.passedCount - passedBefore;
    }
    if (race.finished && race.finishSeconds !== null && !finishRecorded) {
      finishRecorded = true;
      previousBest = bestTime;
      bestTime = recordTime(trackId, race.finishSeconds);
      phase = "finished";
      pending.finish = true;
    }
    rig.body.getLinearVelocityToRef(lastVelocity);
  });

  const hud = new Hud(hudElement, track.manifest.metadata.name);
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
  const chase = new ChaseCamera(scene, soap.position);
  soap.getDirectionToRef(Axis.Z, heading);
  chase.snap(soap.position, heading);
  const camera = chase.camera;
  const postFx = createPostFx(scene, camera, theme, quality);
  const effects = new DriveEffects(scene, quality);
  const frameWatch = new FrameRateWatch();
  const emit = (event: GameEvent) => options.onEvent?.(event);
  let sceneSeconds = 0;
  let countdownShown = 0;
  let boostGlow = 0;
  let lastForwardSpeed = 0;
  const burstPoint = new Vector3();
  const snapshot: GameSnapshot = {
    phase,
    elapsed: 0,
    passed: 0,
    total: race.totalCount,
    best: bestTime,
    massFraction: 1,
    charges: boostCharges,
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
    if (phase === "countdown") {
      countdownLeft -= dt;
      const shown = Math.ceil(countdownLeft / COUNTDOWN_STEP);
      if (shown !== countdownShown && shown > 0) {
        countdownShown = shown;
        emit({ type: "countdown", value: shown });
      }
      if (countdownLeft <= 0) {
        phase = "racing";
        countdownShown = 0;
        launch();
        emit({ type: "go" });
      }
    }

    if (pending.restart) {
      pending.restart = false;
      soap.getDirectionToRef(Axis.Z, heading);
      chase.snap(soap.position, heading);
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
        if (pickup.collected && pickup.visual.root.isEnabled()) {
          pickup.visual.collect(sceneSeconds);
          effects.burst(pickup.visual.position, "sparkle", 30);
          effects.burst(pickup.visual.position, "bubbles", 12);
        }
      }
      emit({ type: "pickup", charges: boostCharges });
    }
    while (pending.boosts > 0) {
      pending.boosts -= 1;
      boostGlow = 1;
      visual.punch(-1.2);
      chase.kick(0.35);
      effects.burst(soap.position, "sparkle", 20);
      emit({ type: "boost", charges: boostCharges });
    }
    if (pending.respawn !== null) {
      const reason = pending.respawn;
      pending.respawn = null;
      soap.getDirectionToRef(Axis.Z, heading);
      chase.snap(soap.position, heading);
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
    if (pending.finish) {
      pending.finish = false;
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

    const frameInput = input.input;
    const surfaceId = surfaces.surfaceId();
    fxState.forward.set(heading.x, 0, heading.z).normalize();
    fxState.speed = phase === "countdown" ? 0 : speed;
    fxState.brake = Math.min(
      1,
      Math.abs(frameInput.steer) * 0.7 + frameInput.brake,
    );
    fxState.grounded = grounded;
    fxState.wet = surfaceId !== null && surfaceLooks.get(surfaceId) === "wet";
    fxState.boosting = boostGlow > 0.3;
    effects.update(fxState, camera.target);

    snapshot.phase = phase;
    snapshot.elapsed = race.elapsedSeconds;
    snapshot.passed = race.passedCount;
    snapshot.best = bestTime;
    snapshot.massFraction = consumable.massFraction;
    snapshot.charges = boostCharges;
    snapshot.speed = speed;
    snapshot.brake = fxState.brake;
    snapshot.steer = frameInput.steer;
    snapshot.grounded = grounded;
    snapshot.surface =
      surfaceId === null ? null : (surfaceLooks.get(surfaceId) ?? "neutral");
    snapshot.countdown =
      phase === "countdown" ? Math.ceil(countdownLeft / COUNTDOWN_STEP) : 0;

    debugVectors?.update(soap.absolutePosition, velocity, heading);
    hud.update(race, bestTime, consumable.massFraction, boostCharges);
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
      resetRun();
    },
    setSkin(skin) {
      visual.setSkin(skin);
    },
  };
}

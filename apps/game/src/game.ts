import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Axis } from "@babylonjs/core/Maths/math.axis";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
import { PhysicsMotionType } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
import { PhysicsShapeBox } from "@babylonjs/core/Physics/v2/physicsShape";
import HavokPhysics from "@babylonjs/havok";
import {
  DEFAULT_SOAP_CONTROLLER_CONFIG,
  GRAVITY,
  PHYSICS_STEP_SECONDS,
} from "@soap/physics";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";
import { DebugVectors } from "./debug";
import { KeyboardInput } from "./input";
import { SoapRig } from "./soap";

/** Placeholder soap dimensions in meters. See docs/game-design/TRACKS_AND_ENVIRONMENTS.md. */
const SOAP_SIZE = { width: 0.05, height: 0.025, depth: 0.08 };

export interface GameHandles {
  engine: Engine;
  horizontalSpeed(): number;
  position(): [number, number, number];
}

/**
 * Boot the engine in deterministic lockstep (fixed 60 Hz physics with
 * bounded catch-up; see docs/technical/PHYSICS.md), build the flat test
 * scene, and wire the soap controller. Resolves once the first frame can
 * render.
 */
export async function createGame(
  canvas: HTMLCanvasElement,
): Promise<GameHandles> {
  const engine = new Engine(canvas, true, {
    adaptToDeviceRatio: true,
    deterministicLockstep: true,
    lockstepMaxSteps: 4,
    timeStep: PHYSICS_STEP_SECONDS,
  });
  const scene = new Scene(engine);

  const camera = new ArcRotateCamera(
    "camera",
    -Math.PI / 2,
    Math.PI / 3,
    0.6,
    new Vector3(0, SOAP_SIZE.height / 2, 0),
    scene,
  );
  camera.minZ = 0.01;
  camera.attachControl(canvas, true);
  // Arrow keys belong to driving; without this the camera also orbits on them.
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");

  const light = new HemisphericLight("light", new Vector3(0, 1, 0), scene);
  light.intensity = 0.9;

  const ground = MeshBuilder.CreateGround(
    "ground",
    { width: 2, height: 2 },
    scene,
  );
  const groundMaterial = new StandardMaterial("ground-material", scene);
  groundMaterial.diffuseColor = new Color3(0.75, 0.78, 0.8);
  ground.material = groundMaterial;

  const soap = MeshBuilder.CreateBox("soap-placeholder", SOAP_SIZE, scene);
  soap.position.y = SOAP_SIZE.height / 2 + 0.001;
  const soapMaterial = new StandardMaterial("soap-material", scene);
  soapMaterial.diffuseColor = new Color3(0.95, 0.87, 0.55);
  soap.material = soapMaterial;

  const havok = await HavokPhysics();
  scene.enablePhysics(new Vector3(...GRAVITY), new HavokPlugin(true, havok));

  // Static ground collider with its top face at y = 0. Contact friction is
  // low on purpose: handling comes from the soap controller.
  const groundShape = new PhysicsShapeBox(
    new Vector3(0, -0.01, 0),
    Quaternion.Identity(),
    new Vector3(2, 0.02, 2),
    scene,
  );
  groundShape.material = { friction: 0.05, restitution: 0.1 };
  const groundBody = new PhysicsBody(
    ground,
    PhysicsMotionType.STATIC,
    false,
    scene,
  );
  groundBody.shape = groundShape;

  const rig = new SoapRig(
    scene,
    soap,
    DEFAULT_SOAP_CONTROLLER_CONFIG,
    SOAP_SIZE,
  );
  const input = new KeyboardInput();
  input.attach(window);

  // Fires once per fixed lockstep, never per render frame.
  scene.onBeforeStepObservable.add(() => {
    const frameInput = input.update();
    if (input.consumeReset()) {
      rig.reset();
    }
    rig.applyStep(frameInput);
  });

  const debugVectors = new DebugVectors(scene);
  const debugVelocity = new Vector3();
  const debugHeading = new Vector3();
  scene.onBeforeRenderObservable.add(() => {
    camera.target.copyFrom(soap.position);
    rig.body.getLinearVelocityToRef(debugVelocity);
    soap.getDirectionToRef(Axis.Z, debugHeading);
    debugVectors.update(soap.absolutePosition, debugVelocity, debugHeading);
  });

  engine.runRenderLoop(() => {
    scene.render();
  });
  window.addEventListener("resize", () => {
    engine.resize();
  });

  return {
    engine,
    horizontalSpeed: () => rig.horizontalSpeed(),
    position: () => [soap.position.x, soap.position.y, soap.position.z],
  };
}

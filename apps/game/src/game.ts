import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import HavokPhysics from "@babylonjs/havok";
import { GRAVITY } from "@soap/physics";
import "@babylonjs/core/Physics/v2/physicsEngineComponent";

/** Placeholder soap dimensions in meters. See docs/game-design/TRACKS_AND_ENVIRONMENTS.md. */
const SOAP_SIZE = { width: 0.05, height: 0.025, depth: 0.08 };

/**
 * Boot the engine, create the empty test scene, and initialize Havok.
 * Resolves once the first frame can render.
 */
export async function createGame(canvas: HTMLCanvasElement): Promise<Engine> {
  const engine = new Engine(canvas, true, { adaptToDeviceRatio: true });
  const scene = new Scene(engine);

  const camera = new ArcRotateCamera(
    "camera",
    -Math.PI / 2,
    Math.PI / 3,
    0.5,
    new Vector3(0, SOAP_SIZE.height / 2, 0),
    scene,
  );
  camera.minZ = 0.01;
  camera.attachControl(canvas, true);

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
  soap.position.y = SOAP_SIZE.height / 2;
  const soapMaterial = new StandardMaterial("soap-material", scene);
  soapMaterial.diffuseColor = new Color3(0.95, 0.87, 0.55);
  soap.material = soapMaterial;

  const havok = await HavokPhysics();
  const havokPlugin = new HavokPlugin(true, havok);
  scene.enablePhysics(new Vector3(...GRAVITY), havokPlugin);

  engine.runRenderLoop(() => {
    scene.render();
  });
  window.addEventListener("resize", () => {
    engine.resize();
  });

  return engine;
}

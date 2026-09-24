import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Quaternion } from "@babylonjs/core/Maths/math.vector";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";

/**
 * A boost-charge pickup: an iridescent soap bubble with a glowing star
 * core, bobbing and turning. Collected pickups hide; `reset` shows them.
 */
export class PickupVisual {
  readonly root: TransformNode;
  private readonly bubble: Mesh;
  private readonly core: Mesh;
  private readonly base: Vector3;
  private readonly phase: number;
  private collectedAt: number | null = null;

  constructor(
    scene: Scene,
    materials: { bubble: PBRMaterial; core: StandardMaterial },
    position: Vector3,
    index: number,
  ) {
    this.base = position.clone();
    this.phase = index * 1.7;
    this.root = new TransformNode(`pickup-${index}`, scene);
    this.root.position.copyFrom(position);
    this.bubble = MeshBuilder.CreateSphere(
      `pickup-bubble-${index}`,
      { diameter: 0.16, segments: 20 },
      scene,
    );
    this.bubble.material = materials.bubble;
    this.bubble.parent = this.root;
    this.bubble.isPickable = false;
    this.core = MeshBuilder.CreatePolyhedron(
      `pickup-core-${index}`,
      { type: 2, size: 0.028 },
      scene,
    );
    this.core.material = materials.core;
    this.core.parent = this.root;
    this.core.isPickable = false;
  }

  static materials(scene: Scene): {
    bubble: PBRMaterial;
    core: StandardMaterial;
  } {
    const bubble = new PBRMaterial("pickup-bubble-mat", scene);
    bubble.albedoColor = new Color3(0.9, 0.95, 1);
    bubble.metallic = 0;
    bubble.roughness = 0.02;
    bubble.alpha = 0.28;
    bubble.iridescence.isEnabled = true;
    bubble.iridescence.intensity = 1;
    bubble.iridescence.indexOfRefraction = 1.3;
    bubble.iridescence.minimumThickness = 250;
    bubble.iridescence.maximumThickness = 650;
    bubble.environmentIntensity = 1.6;
    bubble.emissiveColor = new Color3(0.05, 0.08, 0.12);
    const core = new StandardMaterial("pickup-core-mat", scene);
    core.emissiveColor = new Color3(1.0, 0.85, 0.35);
    core.diffuseColor = Color3.Black();
    core.specularColor = Color3.Black();
    core.disableLighting = true;
    return { bubble, core };
  }

  get position(): Vector3 {
    return this.base;
  }

  /** Per render frame; `seconds` is wall-clock scene time. */
  update(seconds: number): void {
    if (this.collectedAt !== null) {
      // Pop: a quick swell then vanish.
      const t = seconds - this.collectedAt;
      const s = t < 0.12 ? 1 + t * 4 : 0;
      this.root.scaling.setAll(s);
      this.root.setEnabled(s > 0);
      return;
    }
    const bob = Math.sin(seconds * 2.4 + this.phase) * 0.018;
    this.root.position.y = this.base.y + bob;
    this.core.rotation.y = seconds * 2.2 + this.phase;
    this.core.rotation.x = seconds * 1.3;
    const pulse = 1 + Math.sin(seconds * 5 + this.phase) * 0.04;
    this.bubble.scaling.set(pulse, 1 / pulse, pulse);
  }

  collect(seconds: number): void {
    this.collectedAt = seconds;
  }

  reset(): void {
    this.collectedAt = null;
    this.root.scaling.setAll(1);
    this.root.setEnabled(true);
  }
}

function checkerTexture(scene: Scene): DynamicTexture {
  const texture = new DynamicTexture(
    "finish-checker",
    { width: 256, height: 64 },
    scene,
    true,
  );
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  const cell = 16;
  for (let y = 0; y < 64; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      ctx.fillStyle = (x / cell + y / cell) % 2 === 0 ? "#ffffff" : "#1d2733";
      ctx.fillRect(x, y, cell, cell);
    }
  }
  texture.update(false);
  return texture;
}

/**
 * Finish arch at the last checkpoint gate: two chrome posts and a
 * checkered banner — a destination the player can see from afar.
 */
export function createFinishArch(
  scene: Scene,
  position: Vector3,
  rotation: Quaternion,
  width: number,
  height: number,
): TransformNode {
  const root = new TransformNode("finish-arch", scene);
  root.position.copyFrom(position);
  root.rotationQuaternion = rotation.clone();
  const postMaterial = new PBRMaterial("finish-post-mat", scene);
  postMaterial.albedoColor = new Color3(0.9, 0.92, 0.95);
  postMaterial.metallic = 1;
  postMaterial.roughness = 0.12;
  const bannerMaterial = new PBRMaterial("finish-banner-mat", scene);
  bannerMaterial.albedoTexture = checkerTexture(scene);
  bannerMaterial.roughness = 0.6;
  bannerMaterial.metallic = 0;
  bannerMaterial.backFaceCulling = false;
  bannerMaterial.emissiveColor = new Color3(0.15, 0.15, 0.15);
  const postHeight = height + 0.35;
  const halfHeight = height / 2;
  for (const side of [-1, 1]) {
    const post = MeshBuilder.CreateCylinder(
      `finish-post-${side}`,
      { diameter: 0.07, height: postHeight, tessellation: 16 },
      scene,
    );
    post.material = postMaterial;
    post.parent = root;
    post.position.set((side * width) / 2, postHeight / 2 - halfHeight, 0);
    const cap = MeshBuilder.CreateSphere(
      `finish-cap-${side}`,
      { diameter: 0.12, segments: 12 },
      scene,
    );
    cap.material = postMaterial;
    cap.parent = root;
    cap.position.set((side * width) / 2, postHeight - halfHeight, 0);
  }
  const banner = MeshBuilder.CreatePlane(
    "finish-banner",
    { width, height: 0.22 },
    scene,
  );
  banner.material = bannerMaterial;
  banner.parent = root;
  banner.position.set(0, postHeight - halfHeight - 0.14, 0);
  return root;
}

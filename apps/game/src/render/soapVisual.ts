import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import type { Scene } from "@babylonjs/core/scene";

/** Selectable bar colors; unlocked by medals (see ui/progress). */
export const SOAP_SKINS = {
  mint: { name: "Mint Fresh", color: "#3fd9a5" },
  rose: { name: "Rose Petal", color: "#ff7fa8" },
  lemon: { name: "Lemon Zest", color: "#ffe27a" },
  lavender: { name: "Lavender", color: "#c6b2ff" },
  ocean: { name: "Ocean Blue", color: "#7cc8ff" },
  gold: { name: "Golden Bar", color: "#ffc94a" },
} as const;
export type SoapSkin = keyof typeof SOAP_SKINS;

const SEGMENTS_U = 40;
const SEGMENTS_V = 20;

function signedPow(value: number, exponent: number): number {
  return Math.sign(value) * Math.pow(Math.abs(value), exponent);
}

/**
 * Superellipsoid "pillow bar" positions: `squareness` near 0.25 is a
 * crisp new bar, toward 1 a worn, pebble-round one. Top-down planar UVs
 * carry the embossed logo.
 */
function barGeometry(
  half: { x: number; y: number; z: number },
  squareness: number,
  positions: Float32Array,
  uvs?: Float32Array,
): void {
  const vertical = 0.42 + squareness * 0.35;
  let p = 0;
  let t = 0;
  for (let j = 0; j <= SEGMENTS_V; j++) {
    const v = -Math.PI / 2 + (j / SEGMENTS_V) * Math.PI;
    const cv = signedPow(Math.cos(v), vertical);
    const sv = signedPow(Math.sin(v), vertical);
    for (let i = 0; i <= SEGMENTS_U; i++) {
      const u = -Math.PI + (i / SEGMENTS_U) * Math.PI * 2;
      const x = half.x * cv * signedPow(Math.cos(u), squareness);
      const y = half.y * sv;
      const z = half.z * cv * signedPow(Math.sin(u), squareness);
      positions[p++] = x;
      positions[p++] = y;
      positions[p++] = z;
      if (uvs !== undefined) {
        uvs[t++] = 0.5 + x / (half.x * 2);
        uvs[t++] = 0.5 + z / (half.z * 2);
      }
    }
  }
}

function barIndices(): number[] {
  const indices: number[] = [];
  const row = SEGMENTS_U + 1;
  for (let j = 0; j < SEGMENTS_V; j++) {
    for (let i = 0; i < SEGMENTS_U; i++) {
      const a = j * row + i;
      const b = a + row;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return indices;
}

/** "SOAP" embossed into the top: albedo stays white, the letters go in the normal map. */
function logoTextures(scene: Scene): {
  albedo: DynamicTexture;
  bump: DynamicTexture;
} {
  const size = 256;
  const height = new DynamicTexture(
    "soap-logo-h",
    { width: size, height: size },
    scene,
    true,
  );
  const ctx = height.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  // UV v spans the bar's length, u its width: squash the drawing so the
  // lettering keeps its proportions on the 1:1.5 top face, and run it
  // across the width so it reads from the chase camera.
  // Upside down in canvas space so it reads upright from behind the bar.
  ctx.rotate(Math.PI);
  ctx.scale(1, 0.65);
  ctx.strokeStyle = "rgb(90,90,90)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 100, 112, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgb(70,70,70)";
  ctx.font =
    "bold 50px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SOAP", 0, 4);
  ctx.restore();
  const pixels = ctx.getImageData(0, 0, size, size);
  // Height → tangent-space normal (engraved letters: darker = deeper).
  const bump = new DynamicTexture(
    "soap-logo-n",
    { width: size, height: size },
    scene,
    true,
  );
  const bctx = bump.getContext() as CanvasRenderingContext2D;
  const out = bctx.createImageData(size, size);
  const h = (x: number, y: number) =>
    pixels.data[
      (Math.min(size - 1, Math.max(0, y)) * size +
        Math.min(size - 1, Math.max(0, x))) *
        4
    ]! / 255;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * 3;
      const dy = (h(x, y + 1) - h(x, y - 1)) * 3;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = (-dx / len) * 127.5 + 127.5;
      out.data[i + 1] = (-dy / len) * 127.5 + 127.5;
      out.data[i + 2] = (1 / len) * 127.5 + 127.5;
      out.data[i + 3] = 255;
    }
  }
  bctx.putImageData(out, 0, 0);
  bump.update(false);
  // Albedo: letters a touch deeper in tone, like soap pooled in the engraving.
  const albedoData = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = pixels.data[i * 4]! / 255;
    const shade = 255 - Math.max(0, 0.5 - v) * 90;
    albedoData.data[i * 4] = shade;
    albedoData.data[i * 4 + 1] = shade;
    albedoData.data[i * 4 + 2] = shade;
    albedoData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(albedoData, 0, 0);
  height.update(false);
  return { albedo: height, bump };
}

/**
 * The player's bar of soap, parented to the (invisible) physics mesh.
 * Wear shrinks it and rounds its edges; accelerations squash and
 * stretch it; impacts wobble it. Pure presentation.
 */
export class SoapVisual {
  readonly mesh: Mesh;
  readonly material: PBRMaterial;
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly indices: number[];
  private readonly half: { x: number; y: number; z: number };
  private wearBucket = -1;
  private squash = 0;
  private squashVelocity = 0;
  private lean = 0;

  constructor(
    scene: Scene,
    parent: Mesh,
    size: { width: number; height: number; depth: number },
    skin: SoapSkin,
  ) {
    // Larger than the collider so the bar reads at chase distance on a
    // phone (presentation only; the walls are far wider than the gap).
    this.half = {
      x: (size.width / 2) * 1.3,
      y: (size.height / 2) * 1.45,
      z: (size.depth / 2) * 1.25,
    };
    const count = (SEGMENTS_U + 1) * (SEGMENTS_V + 1);
    this.positions = new Float32Array(count * 3);
    this.normals = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    barGeometry(this.half, 0.28, this.positions, uvs);
    this.indices = barIndices();
    VertexData.ComputeNormals(this.positions, this.indices, this.normals);
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.uvs = uvs;
    data.indices = this.indices;
    this.mesh = new Mesh("soap-visual", scene);
    data.applyToMesh(this.mesh, true);
    this.mesh.parent = parent;
    this.mesh.isPickable = false;

    const logo = logoTextures(scene);
    const material = new PBRMaterial("soap-visual-mat", scene);
    material.albedoTexture = logo.albedo;
    material.bumpTexture = logo.bump;
    material.bumpTexture.level = 0.6;
    material.metallic = 0;
    material.roughness = 0.45;
    material.clearCoat.isEnabled = true;
    material.clearCoat.intensity = 0.6;
    material.clearCoat.roughness = 0.12;
    material.sheen.isEnabled = true;
    material.sheen.intensity = 0.25;
    this.material = material;
    this.mesh.material = material;
    this.setSkin(skin);
  }

  setSkin(skin: SoapSkin): void {
    const color = Color3.FromHexString(SOAP_SKINS[skin].color);
    this.material.albedoColor = color.toLinearSpace();
    this.material.sheen.color = Color3.White();
    this.material.emissiveColor = color.toLinearSpace().scale(0.12);
  }

  /** Kick the squash spring (impacts, landings, boosts). Positive = flatten. */
  punch(amount: number): void {
    this.squashVelocity += amount;
  }

  /**
   * Per render frame. `massFraction` 1..0 drives shrink and edge
   * rounding; `accel` is the forward acceleration (m/s²) for stretch;
   * `lateral` the sideways slip speed (m/s) for drift lean.
   */
  update(
    dt: number,
    massFraction: number,
    accel: number,
    lateral: number,
  ): void {
    const bucket = Math.round((1 - massFraction) * 10);
    if (bucket !== this.wearBucket) {
      this.wearBucket = bucket;
      barGeometry(this.half, 0.28 + (bucket / 10) * 0.55, this.positions);
      VertexData.ComputeNormals(this.positions, this.indices, this.normals);
      this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.positions);
      this.mesh.updateVerticesData(VertexBuffer.NormalKind, this.normals);
    }
    // Damped spring toward an acceleration-driven target squash.
    const target = Math.max(-0.12, Math.min(0.12, -accel * 0.012));
    const k = 180;
    const damping = 14;
    this.squashVelocity +=
      ((target - this.squash) * k - this.squashVelocity * damping) * dt;
    this.squash += this.squashVelocity * dt;
    this.squash = Math.max(-0.3, Math.min(0.3, this.squash));
    this.lean +=
      (Math.max(-0.35, Math.min(0.35, lateral * 0.12)) - this.lean) *
      Math.min(1, dt * 8);

    const scale = Math.max(0.35, Math.cbrt(massFraction));
    const s = this.squash;
    this.mesh.scaling.set(
      scale * (1 + s * 0.5),
      scale * (1 - s),
      scale * (1 + s * 0.5),
    );
    this.mesh.rotation.z = this.lean;
    // Keep the flattened bar sitting on the ground, not sinking into it.
    this.mesh.position.y = -this.half.y * (1 - this.mesh.scaling.y) * 0.9;
  }
}

import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";

/**
 * One white 1 m × 1 m tile with faint lines every 0.1 m and a stronger
 * line on the meter boundary. Track meshes carry meter-scaled UVs (see
 * scripts/lib/track-builder.mjs), and an albedo texture multiplies the
 * material's base color, so the authored zone colors stay intact — the
 * grid only adds the motion parallax a flat color cannot provide.
 */
export function createGridTexture(scene: Scene): Texture {
  const size = 512;
  const texture = new DynamicTexture("track-grid", size, scene, true);
  const ctx = texture.getContext();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  const line = (offset: number, thickness: number, style: string) => {
    ctx.fillStyle = style;
    ctx.fillRect(offset - thickness / 2, 0, thickness, size);
    ctx.fillRect(0, offset - thickness / 2, size, thickness);
  };
  for (let i = 1; i < 10; i++) {
    line((i * size) / 10, 2, "rgba(0, 0, 0, 0.07)");
  }
  line(0, 4, "rgba(0, 0, 0, 0.12)");
  line(size, 4, "rgba(0, 0, 0, 0.12)");
  texture.update();
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

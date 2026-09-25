import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import type { TrackSurface, Vec3Tuple } from "@soap/track-schema";
import type { QualitySettings } from "./quality";
import { TextureLibrary, type TextureKind } from "./textures";

/**
 * Visual material presets, selected by the glTF material *name* a track
 * generator writes (`tile`, `chrome`, `wood#desk` …; anything after `#`
 * is ignored). Presets are presentation only: they never change physics
 * and a track without preset names still renders from its authored base
 * colors (docs/technical/TRACK_FORMAT.md, "Material names").
 *
 * Surface semantics override the preset on top: meshes claimed by a
 * boost surface get animated chevrons, slick surfaces get a wet
 * mirror-glaze — so gameplay zones read the same on every track,
 * including user tracks that name no presets at all.
 */
interface Preset {
  texture?: TextureKind;
  roughness: number;
  metallic?: number;
  clearCoat?: number;
  sheen?: boolean;
  translucency?: number;
  /** Emissive as a fraction of the albedo color (glowing plastics, screens). */
  glow?: number;
  alpha?: number;
}

const PRESETS: Record<string, Preset> = {
  tile: { texture: "tiles", roughness: 0.3, clearCoat: 0.2 },
  porcelain: { texture: "speckle", roughness: 0.12, clearCoat: 0.35 },
  marble: { texture: "marble", roughness: 0.32, clearCoat: 0.2 },
  chrome: { roughness: 0.06, metallic: 1 },
  mirror: { roughness: 0.01, metallic: 1 },
  // Brushed steel is only partly metallic: large fully-metallic floors
  // (trays) show nothing but the dim indoor reflections and read black.
  metal: { texture: "brushed", roughness: 0.35, metallic: 0.55 },
  wood: { texture: "wood", roughness: 0.42, clearCoat: 0.35 },
  fabric: { texture: "fabric", roughness: 0.95, sheen: true },
  paper: { texture: "paper", roughness: 0.85 },
  carpet: { texture: "carpet", roughness: 1 },
  plastic: { texture: "speckle", roughness: 0.32 },
  rubber: { texture: "speckle", roughness: 0.75 },
  gel: { roughness: 0.12, clearCoat: 1, translucency: 0.6 },
  liquid: { texture: "ripples", roughness: 0.03, clearCoat: 1 },
  glass: { roughness: 0.03, alpha: 0.35 },
  foam: { texture: "suds", roughness: 0.45, sheen: true },
  glow: { roughness: 0.4, glow: 0.9 },
  default: { texture: "speckle", roughness: 0.55 },
};

/** Texture repeat: meters of world covered by one texture tile (UVs are 1 unit = 1 m). */
const TEXTURE_METERS: Record<TextureKind, number> = {
  tiles: 2.4,
  marble: 4,
  wood: 2.4,
  fabric: 1.2,
  paper: 1.5,
  carpet: 1.2,
  brushed: 1,
  speckle: 3,
  chevrons: 0.9,
  ripples: 2,
  glints: 1.5,
  suds: 1.2,
  grid: 4,
};

export function presetName(materialName: string): string {
  const base = materialName.split("#")[0] ?? "";
  return base in PRESETS ? base : "default";
}

type SurfaceLook = "boost" | "wet" | "sticky" | null;

/** Classify a declared surface by its handling effect, for the visual overlay. */
export function surfaceLook(surface: TrackSurface): SurfaceLook {
  if ((surface.boostMultiplier ?? 1) > 1) {
    return "boost";
  }
  if (
    (surface.lateralGripMultiplier ?? 1) < 0.7 ||
    (surface.forwardDragMultiplier ?? 1) < 0.8
  ) {
    return "wet";
  }
  if (
    (surface.forwardDragMultiplier ?? 1) > 1.3 ||
    (surface.lateralGripMultiplier ?? 1) > 1.5
  ) {
    return "sticky";
  }
  return null;
}

/**
 * A PBR material for a named preset tinted by an authored (gamma-space)
 * color. Shared by track dressing and the room shell.
 */
export function presetMaterial(
  scene: Scene,
  textures: TextureLibrary,
  preset: string,
  color: Color3,
  quality: QualitySettings,
  name: string,
  /**
   * Texture repeat multiplier. Textures are shared per library, so a
   * caller that needs a different scale (the room shell) passes its own
   * TextureLibrary.
   */
  metersMultiplier = 1,
): PBRMaterial {
  const p = PRESETS[preset] ?? PRESETS["default"]!;
  const m = new PBRMaterial(name, scene);
  m.albedoColor = color.toLinearSpace();
  m.metallic = p.metallic ?? 0;
  m.roughness = p.roughness;
  if (p.texture !== undefined) {
    const pair = scaledTexture(textures, p.texture, metersMultiplier);
    m.albedoTexture = pair.albedo;
    if (quality.normalMaps && pair.normal !== null) {
      m.bumpTexture = pair.normal;
      m.bumpTexture.level = 0.8;
    }
  }
  if (p.clearCoat !== undefined) {
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = p.clearCoat;
    m.clearCoat.roughness = 0.05;
  }
  if (p.sheen === true) {
    m.sheen.isEnabled = true;
    m.sheen.intensity = 0.6;
    m.sheen.color = Color3.White();
  }
  if (p.translucency !== undefined) {
    m.subSurface.isTranslucencyEnabled = true;
    m.subSurface.translucencyIntensity = p.translucency;
    m.subSurface.tintColor = color;
  }
  if (p.glow !== undefined) {
    m.emissiveColor = color.toLinearSpace().scale(p.glow);
  }
  if (p.alpha !== undefined) {
    m.alpha = p.alpha;
  }
  if ((p.metallic ?? 0) > 0.5) {
    // Metals are all reflection: lift the (indoor, dim) environment so
    // chrome and trays read as bright metal instead of black.
    m.environmentIntensity = 1.8;
  }
  return m;
}

export interface TrackDressing {
  /** Animate scrolling boost chevrons and wet ripples; call per render frame. */
  update(seconds: number): void;
}

function scaledTexture(
  textures: TextureLibrary,
  kind: TextureKind,
  metersMultiplier = 1,
) {
  const pair = textures.get(kind);
  const scale = 1 / (TEXTURE_METERS[kind] * metersMultiplier);
  for (const texture of [pair.albedo, pair.normal]) {
    if (texture !== null) {
      texture.uScale = scale;
      texture.vScale = scale;
    }
  }
  return pair;
}

/**
 * Replace the loaded glTF materials of a track's visual meshes with
 * preset PBR materials (one per unique preset + color), enable shadow
 * receiving, and apply surface overlays.
 */
export function dressTrack(
  scene: Scene,
  meshes: readonly AbstractMesh[],
  surfaces: readonly TrackSurface[],
  centerline: readonly Vec3Tuple[],
  quality: QualitySettings,
  textures: TextureLibrary,
): TrackDressing {
  const cache = new Map<string, Material>();
  const looks = new Map<string, SurfaceLook>();
  for (const surface of surfaces) {
    const look = surfaceLook(surface);
    for (const name of surface.meshes) {
      looks.set(name, look);
    }
  }
  const chevrons: Texture[] = [];
  let ripples: Texture | null = null;
  let glints: Texture | null = null;
  const replaced = new Set<Material>();

  for (const mesh of meshes) {
    const source = mesh.material;
    if (!(source instanceof PBRMaterial)) {
      continue;
    }
    const color = source.albedoColor.clone();
    const look = looks.get(mesh.name) ?? null;
    const preset = presetName(source.name);
    const key =
      look === "boost"
        ? `boost:${mesh.name}`
        : `${preset}:${look ?? ""}:${color.toHexString()}`;
    let material = cache.get(key);
    if (material === undefined) {
      const m = presetMaterial(
        scene,
        textures,
        preset,
        color,
        quality,
        `dressed-${key}`,
      );
      if (look === "wet") {
        // Slick zones: a wet mirror-glaze with slowly drifting ripples.
        m.roughness = 0.02;
        m.clearCoat.isEnabled = true;
        m.clearCoat.intensity = 1;
        m.clearCoat.roughness = 0.02;
        m.albedoColor = m.albedoColor.scale(0.8);
        if (quality.normalMaps) {
          ripples ??= scaledTexture(textures, "ripples").normal;
          m.clearCoat.bumpTexture = ripples;
        }
        glints ??= scaledTexture(textures, "glints").albedo;
        m.emissiveTexture = glints;
        m.emissiveColor = new Color3(0.55, 0.55, 0.5);
      } else if (look === "sticky") {
        m.roughness = Math.max(m.roughness ?? 1, 0.8);
        m.clearCoat.isEnabled = false;
      } else if (look === "boost") {
        const arrows = chevronTexture(scene, mesh, centerline);
        chevrons.push(arrows);
        // Glowing chevrons in the pad's own hue; the base stays readable.
        m.emissiveTexture = arrows;
        // Full-brightness hue (normalized), so dark boost colors (coffee)
        // still glow instead of disappearing into their base.
        const peak = Math.max(color.r, color.g, color.b, 0.05);
        m.emissiveColor = color
          .scale(1 / peak)
          .toLinearSpace()
          .scale(1.3);
        m.emissiveIntensity = 1;
        m.roughness = 0.2;
      }
      cache.set(key, m);
      material = m;
    }
    replaced.add(source);
    mesh.material = material;
    mesh.receiveShadows = true;
  }
  for (const material of replaced) {
    material.dispose(false, true);
  }

  return {
    update(seconds: number) {
      for (const texture of chevrons) {
        texture.vOffset = -seconds * 1.6;
      }
      if (ripples !== null) {
        ripples.uOffset = seconds * 0.03;
        ripples.vOffset = seconds * 0.045;
      }
      if (glints !== null) {
        glints.uOffset = -seconds * 0.02;
        glints.vOffset = seconds * 0.035;
      }
    },
  };
}

/**
 * A boost pad's own chevron texture, rotated so the arrows point along
 * the route where the pad lies (nearest centerline segment direction).
 */
function chevronTexture(
  scene: Scene,
  mesh: AbstractMesh,
  centerline: readonly Vec3Tuple[],
): Texture {
  const texture = new TextureLibrary(scene, 128).get("chevrons").albedo;
  const center = mesh.getBoundingInfo().boundingBox.centerWorld;
  let best = Infinity;
  let dirX = 0;
  let dirZ = 1;
  for (let i = 0; i + 1 < centerline.length; i++) {
    const a = centerline[i]!;
    const b = centerline[i + 1]!;
    const abx = b[0] - a[0];
    const abz = b[2] - a[2];
    const lengthSq = abx * abx + abz * abz;
    if (lengthSq < 1e-6) {
      continue;
    }
    const t = Math.max(
      0,
      Math.min(
        1,
        ((center.x - a[0]) * abx + (center.z - a[2]) * abz) / lengthSq,
      ),
    );
    const dx = a[0] + abx * t - center.x;
    const dz = a[2] + abz * t - center.z;
    const d = dx * dx + dz * dz;
    if (d < best) {
      best = d;
      const length = Math.sqrt(lengthSq);
      dirX = abx / length;
      dirZ = abz / length;
    }
  }
  // Planar UVs on floor tops map u = world x, v = world z; the chevrons
  // point toward +v, so rotate the UV frame onto the travel direction.
  texture.wAng = Math.PI - Math.atan2(dirX, dirZ);
  texture.uScale = 1 / TEXTURE_METERS.chevrons;
  texture.vScale = 1 / TEXTURE_METERS.chevrons;
  return texture;
}

import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { Effect } from "@babylonjs/core/Materials/effect";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe";
import "@babylonjs/core/Misc/HighDynamicRange/cubemapToSphericalPolynomial";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { Scene } from "@babylonjs/core/scene";
import type { QualitySettings } from "./quality";

/**
 * Per-environment lighting mood and the giant room around the track.
 * Tracks pick a theme by id prefix (bathroom-*, office-*, …) until the
 * format carries an explicit one.
 */
export interface Theme {
  zenith: string;
  horizon: string;
  ground: string;
  /** Warm key light. */
  sun: string;
  sunIntensity: number;
  /**
   * Direction the sunlight travels (points from the sun into the scene).
   * Kept fairly low so walls, props and the soap throw long, readable
   * shadows — an overhead sun hides them under their casters.
   */
  sunDirection: [number, number, number];
  /** Sky/ground ambient fill. */
  ambient: string;
  ambientGround: string;
  ambientIntensity: number;
  /** HDR brightness of the window panels (sky dome and room walls). */
  windowGlow: number;
  fogDensity: number;
  exposure: number;
  /** Room shell: material preset + color for the floor and the walls. */
  roomFloor: RoomSurface;
  roomWall: RoomSurface;
  /** Lower wall band (wainscot/backsplash); omit for plain walls. */
  roomWainscot?: RoomSurface;
}

export interface RoomSurface {
  material: string;
  color: string;
}

export const THEMES: Record<string, Theme> = {
  bathroom: {
    zenith: "#cfe9ff",
    horizon: "#eef5fa",
    ground: "#8fa6bb",
    sun: "#fff1dc",
    sunIntensity: 2.9,
    sunDirection: [-0.62, -0.62, -0.48],
    ambient: "#dcefff",
    ambientGround: "#7f90a5",
    ambientIntensity: 0.43,
    windowGlow: 3.2,
    fogDensity: 0.006,
    exposure: 1.0,
    roomFloor: { material: "tile", color: "#e9ecef" },
    roomWall: { material: "tile", color: "#b9dfe0" },
    roomWainscot: { material: "tile", color: "#4f9ea3" },
  },
  office: {
    zenith: "#ffd9a8",
    horizon: "#f6e2c8",
    ground: "#5d4b3e",
    sun: "#ffcf94",
    sunIntensity: 3.3,
    sunDirection: [0.66, -0.52, -0.54],
    ambient: "#ffe9d2",
    ambientGround: "#6a5444",
    ambientIntensity: 0.62,
    windowGlow: 3.6,
    fogDensity: 0.005,
    exposure: 1.15,
    roomFloor: { material: "carpet", color: "#6f7885" },
    roomWall: { material: "paper", color: "#e8dccb" },
    roomWainscot: { material: "wood", color: "#8a6446" },
  },
  kitchen: {
    zenith: "#fff1c9",
    horizon: "#fff6e3",
    ground: "#8a7560",
    sun: "#ffeccb",
    sunIntensity: 3.3,
    sunDirection: [-0.5, -0.6, 0.62],
    ambient: "#fff6e0",
    ambientGround: "#7d6b58",
    ambientIntensity: 0.43,
    windowGlow: 3.4,
    fogDensity: 0.005,
    exposure: 1.0,
    roomFloor: { material: "wood", color: "#b98a5e" },
    roomWall: { material: "paper", color: "#f3ead6" },
    roomWainscot: { material: "tile", color: "#e4a15f" },
  },
  bathtub: {
    zenith: "#f6d6ef",
    horizon: "#fbeaf3",
    ground: "#9a8bb0",
    sun: "#fff0f6",
    sunIntensity: 2.8,
    sunDirection: [0.5, -0.66, -0.56],
    ambient: "#f5e6ff",
    ambientGround: "#8d7fa5",
    ambientIntensity: 0.49,
    windowGlow: 3,
    fogDensity: 0.005,
    exposure: 1.0,
    roomFloor: { material: "tile", color: "#f1e9f3" },
    roomWall: { material: "tile", color: "#e9c6de" },
    roomWainscot: { material: "tile", color: "#b48ac8" },
  },
  studio: {
    zenith: "#bcd7f0",
    horizon: "#e9f0f7",
    ground: "#7f8c99",
    sun: "#fff4e6",
    sunIntensity: 2.9,
    sunDirection: [-0.55, -0.62, -0.56],
    ambient: "#e3eefb",
    ambientGround: "#7d8894",
    ambientIntensity: 0.43,
    windowGlow: 3,
    fogDensity: 0.004,
    exposure: 1.0,
    roomFloor: { material: "tile", color: "#d7dee6" },
    roomWall: { material: "paper", color: "#dfe7ef" },
  },
};

/** The manifest's `scene.theme` (format 1.2) wins; else the id prefix. */
export function themeFor(trackId: string, declared?: string): Theme {
  const prefix = trackId.split("-")[0] ?? "";
  return THEMES[declared ?? prefix] ?? THEMES["studio"]!;
}

Effect.ShadersStore["soapSkyVertexShader"] = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 vDir;
void main(void) {
  vDir = position;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

// A soft "giant room" dome: sky gradient, two big window panels with
// mullions (they become the crisp highlights on the glossy soap and
// porcelain), and a sun glow. Linear HDR output; bloom picks up the
// windows. Dithered against banding.
Effect.ShadersStore["soapSkyFragmentShader"] = `
precision highp float;
varying vec3 vDir;
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 ground;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform float windowGlow;
uniform float gammaOut;

float panel(vec3 d, float azimuth, float elevation, float halfW, float halfH) {
  float az = atan(d.x, d.z);
  float el = asin(clamp(d.y, -1.0, 1.0));
  float da = abs(mod(az - azimuth + 3.14159265, 6.2831853) - 3.14159265);
  float de = abs(el - elevation);
  float edge = smoothstep(halfW, halfW - 0.05, da) * smoothstep(halfH, halfH - 0.05, de);
  // Mullions: a cross of darker bars splits the panel into four panes.
  float mullion = step(0.012, da) * step(0.012, de);
  return edge * mix(0.35, 1.0, mullion);
}

void main(void) {
  vec3 d = normalize(vDir);
  vec3 col = d.y >= 0.0
    ? mix(horizon, zenith, smoothstep(0.0, 0.65, d.y))
    : mix(horizon, ground, smoothstep(0.0, -0.25, d.y));
  float w = panel(d, 0.6, 0.32, 0.38, 0.26) + panel(d, 2.9, 0.28, 0.3, 0.22) * 0.8;
  col += vec3(1.0, 0.98, 0.94) * w * windowGlow;
  float s = max(dot(d, -sunDir), 0.0);
  col += sunColor * (pow(s, 48.0) * 1.5 + pow(s, 6.0) * 0.18);
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) / 255.0;
  if (gammaOut > 0.5) {
    col = pow(col / (col + vec3(1.0)), vec3(1.0 / 2.2)) * 1.6;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export interface Environment {
  sun: DirectionalLight;
  shadows: ShadowGenerator | null;
  /** Register a mesh (soap, props, pickups) as a shadow caster. */
  addShadowCaster(mesh: AbstractMesh): void;
  /**
   * Bake the reflection cube once from `center`, seeing the sky and the
   * given scenery (room shell, track). Reflections of the real, darker
   * room — not just the bright sky — are what let shadows read on the
   * glossy floors. The cube becomes the scene environment after it has
   * rendered, so no material samples the texture it is rendered into.
   */
  bakeReflections(center: Vector3, meshes: readonly AbstractMesh[]): void;
  /** Re-center the shadow frustum on the play area; call per render frame. */
  follow(target: Vector3): void;
}

/** Half extent in meters of the shadow frustum that follows the soap. */
const SHADOW_HALF_EXTENT = 7;
/** How far back along the sun direction the shadow camera sits. */
const SHADOW_LIGHT_DISTANCE = 20;

function linear(hex: string): Color3 {
  return Color3.FromHexString(hex).toLinearSpace();
}

export function createEnvironment(
  scene: Scene,
  theme: Theme,
  quality: QualitySettings,
): Environment {
  scene.clearColor = Color4.FromColor3(Color3.FromHexString(theme.horizon));
  scene.ambientColor = Color3.Black();

  const hemi = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene);
  hemi.diffuse = Color3.FromHexString(theme.ambient);
  hemi.groundColor = Color3.FromHexString(theme.ambientGround);
  hemi.specular = Color3.Black();
  hemi.intensity = theme.ambientIntensity;

  const direction = new Vector3(...theme.sunDirection).normalize();
  const sun = new DirectionalLight("sun", direction, scene);
  sun.diffuse = Color3.FromHexString(theme.sun);
  sun.intensity = theme.sunIntensity;
  sun.autoUpdateExtends = false;
  sun.autoCalcShadowZBounds = false;
  sun.orthoLeft = -SHADOW_HALF_EXTENT;
  sun.orthoRight = SHADOW_HALF_EXTENT;
  sun.orthoTop = SHADOW_HALF_EXTENT;
  sun.orthoBottom = -SHADOW_HALF_EXTENT;
  // A tight depth range keeps the depth bias (a fraction of the range)
  // down at millimeters; with a 60 m range the bias alone erased every
  // shadow shorter than ~9 cm, including the soap's own.
  sun.shadowMinZ = SHADOW_LIGHT_DISTANCE - 16;
  sun.shadowMaxZ = SHADOW_LIGHT_DISTANCE + 12;

  // Sky dome: the visible background and the source of the IBL cube.
  const sky = MeshBuilder.CreateSphere(
    "sky",
    { diameter: 300, segments: 24, sideOrientation: 1 },
    scene,
  );
  const skyMaterial = new ShaderMaterial("sky-mat", scene, "soapSky", {
    attributes: ["position"],
    uniforms: [
      "worldViewProjection",
      "zenith",
      "horizon",
      "ground",
      "sunDir",
      "sunColor",
      "windowGlow",
      "gammaOut",
    ],
  });
  skyMaterial.setColor3("zenith", linear(theme.zenith));
  skyMaterial.setColor3("horizon", linear(theme.horizon));
  skyMaterial.setColor3("ground", linear(theme.ground));
  skyMaterial.setVector3("sunDir", direction);
  skyMaterial.setColor3("sunColor", linear(theme.sun));
  skyMaterial.setFloat("windowGlow", theme.windowGlow);
  skyMaterial.setFloat("gammaOut", quality.postProcessing ? 0 : 1);
  skyMaterial.backFaceCulling = false;
  skyMaterial.disableDepthWrite = true;
  skyMaterial.fogEnabled = false;
  sky.material = skyMaterial;
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.applyFog = false;

  // Reflections: render the dome once into a cube map and use it as the
  // scene environment — the windows become crisp highlights on glossy
  // materials with no image assets.
  const probe = new ReflectionProbe(
    "env-probe",
    quality.tier === "low" ? 64 : 128,
    scene,
    true,
    quality.postProcessing,
    quality.postProcessing,
  );
  probe.renderList?.push(sky);
  probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  probe.cubeTexture.gammaSpace = !quality.postProcessing;
  scene.environmentIntensity = 1.1;

  scene.fogMode = 2; // Scene.FOGMODE_EXP2
  scene.fogDensity = theme.fogDensity;
  scene.fogColor = Color3.FromHexString(theme.horizon);

  let shadows: ShadowGenerator | null = null;
  if (quality.shadowMapSize > 0) {
    shadows = new ShadowGenerator(quality.shadowMapSize, sun);
    shadows.usePercentageCloserFiltering = true;
    shadows.filteringQuality =
      quality.tier === "high"
        ? ShadowGenerator.QUALITY_HIGH
        : ShadowGenerator.QUALITY_MEDIUM;
    shadows.bias = 0.0006;
    shadows.normalBias = 0.015;
    shadows.setDarkness(0.35);
    const map = shadows.getShadowMap();
    if (map !== null) {
      map.refreshRate = 1;
    }
  }

  const texel = (SHADOW_HALF_EXTENT * 2) / Math.max(quality.shadowMapSize, 1);
  const lightView = Matrix.LookDirectionLHToRef(
    direction,
    Vector3.Up(),
    new Matrix(),
  );
  const local = new Vector3();
  const snapped = new Vector3();
  const inverse = lightView.clone().invert();
  const lightOffset = direction.scale(-SHADOW_LIGHT_DISTANCE);

  return {
    bakeReflections(center, meshes) {
      probe.position.copyFrom(center);
      probe.renderList?.push(...meshes);
      probe.cubeTexture.onAfterRenderObservable.addOnce(() => {
        scene.environmentTexture = probe.cubeTexture;
      });
    },
    sun,
    shadows,
    addShadowCaster(mesh) {
      shadows?.addShadowCaster(mesh, true);
    },
    follow(target) {
      // Snap the frustum center to whole shadow texels in light space so
      // the shadow edges do not crawl as the soap moves.
      Vector3.TransformCoordinatesToRef(target, lightView, local);
      local.x = Math.round(local.x / texel) * texel;
      local.y = Math.round(local.y / texel) * texel;
      Vector3.TransformCoordinatesToRef(local, inverse, snapped);
      sun.position.copyFrom(snapped).addInPlace(lightOffset);
    },
  };
}

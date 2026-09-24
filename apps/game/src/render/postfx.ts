import type { Camera } from "@babylonjs/core/Cameras/camera";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import "@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent";
import type { Scene } from "@babylonjs/core/scene";
import type { Theme } from "./environment";
import type { QualitySettings } from "./quality";

export interface PostFx {
  /** 0..1 extra punch while boosting: bloom + chromatic kick. */
  setBoost(amount: number): void;
  dispose(): void;
}

/**
 * The look: ACES tone mapping, gentle contrast and saturation, bloom on
 * the windows and glints, FXAA, and a soft vignette. Low tier skips the
 * HDR pipeline and tone-maps inside the materials instead.
 */
export function createPostFx(
  scene: Scene,
  camera: Camera,
  theme: Theme,
  quality: QualitySettings,
): PostFx {
  const processing = scene.imageProcessingConfiguration;
  processing.toneMappingEnabled = true;
  processing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  processing.exposure = theme.exposure;
  processing.contrast = 1.12;

  if (!quality.postProcessing) {
    return { setBoost() {}, dispose() {} };
  }

  const pipeline = new DefaultRenderingPipeline("look", true, scene, [camera]);
  pipeline.samples = 1;
  pipeline.fxaaEnabled = true;
  pipeline.imageProcessingEnabled = true;
  const ip = pipeline.imageProcessing;
  ip.toneMappingEnabled = true;
  ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  ip.exposure = theme.exposure;
  ip.contrast = 1.25;
  ip.vignetteEnabled = true;
  ip.vignetteWeight = 1.6;
  ip.vignetteStretch = 0.4;
  ip.vignetteColor = new Color4(0.1, 0.12, 0.2, 0);
  ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
  ip.colorCurvesEnabled = true;
  if (ip.colorCurves !== null) {
    ip.colorCurves.globalSaturation = 18;
    ip.colorCurves.highlightsHue = 40;
    ip.colorCurves.highlightsDensity = 12;
    ip.colorCurves.shadowsHue = 220;
    ip.colorCurves.shadowsDensity = 18;
  }

  pipeline.bloomEnabled = quality.bloom;
  pipeline.bloomThreshold = 1.0;
  pipeline.bloomWeight = 0.22;
  pipeline.bloomKernel = quality.tier === "high" ? 64 : 32;
  pipeline.bloomScale = 0.5;

  pipeline.chromaticAberrationEnabled = quality.tier === "high";
  pipeline.chromaticAberration.aberrationAmount = 0;
  pipeline.chromaticAberration.radialIntensity = 1.2;

  return {
    setBoost(amount) {
      pipeline.bloomWeight = 0.22 + amount * 0.25;
      if (pipeline.chromaticAberrationEnabled) {
        pipeline.chromaticAberration.aberrationAmount = amount * 18;
      }
    },
    dispose() {
      pipeline.dispose();
    },
  };
}

import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
import { PhysicsMotionType } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
import { PhysicsShapeMesh } from "@babylonjs/core/Physics/v2/physicsShape";
import { registerBuiltInLoaders } from "@babylonjs/loaders/dynamic";
import type { TrackManifest } from "@soap/track-schema";
import {
  formatValidationErrors,
  isSafeAssetPath,
  validateTrackManifest,
} from "@soap/track-schema";

/** A track failed to fetch, validate, or instantiate. Nothing was executed. */
export class TrackLoadError extends Error {
  override readonly name = "TrackLoadError";
}

export interface LoadedTrack {
  manifest: TrackManifest;
}

let loadersRegistered = false;

/** Resolve an asset inside the package and verify it cannot escape it. */
function resolveAssetUrl(baseUrl: string, asset: string): string {
  const url = new URL(`${baseUrl}/${asset}`, window.location.href);
  if (!url.pathname.startsWith(`${baseUrl}/`)) {
    throw new TrackLoadError(`asset path "${asset}" escapes the track package`);
  }
  return url.href;
}

/**
 * Fetch, validate, and instantiate an unpacked .soaptrack package layout
 * (track.json + GLBs under baseUrl). Fails closed: the scene is only
 * mutated after the manifest fully validates. Visual and collision
 * geometry stay separate; collision meshes are never rendered.
 */
export async function loadTrack(
  baseUrl: string,
  scene: Scene,
): Promise<LoadedTrack> {
  const manifestUrl = `${baseUrl}/track.json`;
  const response = await fetch(manifestUrl);
  if (!response.ok) {
    throw new TrackLoadError(
      `failed to fetch ${manifestUrl}: HTTP ${response.status}`,
    );
  }
  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    throw new TrackLoadError(`${manifestUrl} is not valid JSON`);
  }

  const result = validateTrackManifest(raw);
  if (!result.ok) {
    throw new TrackLoadError(
      `invalid track manifest: ${formatValidationErrors(result.errors)}`,
    );
  }
  const manifest = result.manifest;

  // The validator already checks paths; the loader re-checks because it is
  // the layer that actually dereferences them (see TRACK_FORMAT.md).
  for (const asset of [
    manifest.scene.visualModel,
    manifest.scene.collisionModel,
  ]) {
    if (!isSafeAssetPath(asset)) {
      throw new TrackLoadError(`unsafe asset path "${asset}"`);
    }
  }

  if (!loadersRegistered) {
    registerBuiltInLoaders();
    loadersRegistered = true;
  }

  // Load both containers before mutating the scene, so a failing asset
  // cannot leave a partially-instantiated track behind.
  const visualUrl = resolveAssetUrl(baseUrl, manifest.scene.visualModel);
  const collisionUrl = resolveAssetUrl(baseUrl, manifest.scene.collisionModel);
  let visual;
  try {
    visual = await LoadAssetContainerAsync(visualUrl, scene);
  } catch (error) {
    throw new TrackLoadError(`failed to load visual model: ${String(error)}`);
  }
  let collision;
  try {
    collision = await LoadAssetContainerAsync(collisionUrl, scene);
  } catch (error) {
    visual.dispose();
    throw new TrackLoadError(
      `failed to load collision model: ${String(error)}`,
    );
  }
  visual.addAllToScene();
  collision.addAllToScene();
  for (const mesh of collision.meshes) {
    mesh.isVisible = false;
    if (mesh.getTotalVertices() === 0) {
      continue; // glTF root transform node
    }
    const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, scene);
    body.shape = new PhysicsShapeMesh(mesh as Mesh, scene);
    body.shape.material = { friction: 0.05, restitution: 0.1 };
  }

  return { manifest };
}

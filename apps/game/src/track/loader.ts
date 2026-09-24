import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { PhysicsBody } from "@babylonjs/core/Physics/v2/physicsBody";
import { PhysicsMotionType } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
import { PhysicsShapeMesh } from "@babylonjs/core/Physics/v2/physicsShape";
import { registerBuiltInLoaders } from "@babylonjs/loaders/dynamic";
import type { TrackManifest, TrackSurface } from "@soap/track-schema";
import {
  formatValidationErrors,
  isSafeAssetPath,
  validateTrackManifest,
} from "@soap/track-schema";
import { TRACK_FILTER_GROUP } from "../collisionGroups";

/** A track failed to fetch, validate, or instantiate. Nothing was executed. */
export class TrackLoadError extends Error {
  override readonly name = "TrackLoadError";
}

export interface LoadedTrack {
  manifest: TrackManifest;
  /** Collision bodies of meshes claimed by a declared surface. */
  surfaceBodies: ReadonlyMap<PhysicsBody, TrackSurface>;
  /** Rendered meshes of the visual model, for presentation tweaks. */
  visualMeshes: readonly AbstractMesh[];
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
 * Where a track package's GLBs come from: a URL for the browser, or
 * already-read bytes (the headless Node harness).
 */
export type TrackAssetSource = string | ArrayBufferView;

/** A track package whose manifest has been read but not yet trusted. */
export interface TrackPackageSource {
  /** Parsed track.json, still untrusted: it is validated before use. */
  manifest: unknown;
  /**
   * Resolve a package-relative asset path to a URL or its bytes. Only
   * called with paths that passed validation and isSafeAssetPath; must
   * still refuse anything that escapes the package.
   */
  asset(path: string): TrackAssetSource | Promise<TrackAssetSource>;
}

/** Bytes carry no file name, so name the glTF binary loader explicitly. */
function loadContainer(source: TrackAssetSource, scene: Scene) {
  return typeof source === "string"
    ? LoadAssetContainerAsync(source, scene)
    : LoadAssetContainerAsync(source, scene, { pluginExtension: ".glb" });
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
  return instantiateTrack(
    { manifest: raw, asset: (path) => resolveAssetUrl(baseUrl, path) },
    scene,
  );
}

/**
 * Validate an already-read package and instantiate it into the scene —
 * the seam behind loadTrack that the headless harness feeds with bytes.
 * Same guarantees: fails closed, nothing is executed, the scene is only
 * mutated after the manifest and both models load.
 */
export async function instantiateTrack(
  source: TrackPackageSource,
  scene: Scene,
): Promise<LoadedTrack> {
  const result = validateTrackManifest(source.manifest);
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
  const visualSource = await source.asset(manifest.scene.visualModel);
  const collisionSource = await source.asset(manifest.scene.collisionModel);
  let visual;
  try {
    visual = await loadContainer(visualSource, scene);
  } catch (error) {
    throw new TrackLoadError(`failed to load visual model: ${String(error)}`);
  }
  let collision;
  try {
    collision = await loadContainer(collisionSource, scene);
  } catch (error) {
    visual.dispose();
    throw new TrackLoadError(
      `failed to load collision model: ${String(error)}`,
    );
  }
  // Surface entries reference collision meshes by name; resolve before
  // mutating the scene so a bad reference fails the whole load.
  const surfaceByMesh = new Map<string, TrackSurface>();
  for (const surface of manifest.surfaces ?? []) {
    for (const meshName of surface.meshes) {
      surfaceByMesh.set(meshName, surface);
    }
  }
  const collisionMeshCounts = new Map<string, number>();
  for (const mesh of collision.meshes) {
    if (mesh.getTotalVertices() > 0) {
      collisionMeshCounts.set(
        mesh.name,
        (collisionMeshCounts.get(mesh.name) ?? 0) + 1,
      );
    }
  }
  for (const meshName of surfaceByMesh.keys()) {
    const count = collisionMeshCounts.get(meshName) ?? 0;
    if (count !== 1) {
      visual.dispose();
      collision.dispose();
      throw new TrackLoadError(
        count === 0
          ? `surface mesh "${meshName}" not found in collision model`
          : `surface mesh "${meshName}" matches ${count} collision meshes; names must be unique`,
      );
    }
  }

  visual.addAllToScene();
  collision.addAllToScene();
  const surfaceBodies = new Map<PhysicsBody, TrackSurface>();
  for (const mesh of collision.meshes) {
    mesh.isVisible = false;
    if (mesh.getTotalVertices() === 0) {
      continue; // glTF root transform node
    }
    const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, scene);
    body.shape = new PhysicsShapeMesh(mesh as Mesh, scene);
    const surface = surfaceByMesh.get(mesh.name);
    body.shape.material = {
      friction: surface?.friction ?? 0.05,
      restitution: 0.1,
    };
    // Membership lets the surface raycast target track geometry only.
    body.shape.filterMembershipMask = TRACK_FILTER_GROUP;
    if (surface !== undefined) {
      surfaceBodies.set(body, surface);
    }
  }

  return { manifest, surfaceBodies, visualMeshes: visual.meshes };
}

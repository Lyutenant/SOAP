import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { formatValidationErrors, validateTrackManifest } from "./validate";

/**
 * Node-only helper behind `pnpm validate:tracks`. Not exported from the
 * package index so the browser bundle never pulls in node:fs.
 */
export interface TrackDirReport {
  trackDir: string;
  ok: boolean;
  message: string;
}

/**
 * Problems with the manifest's surface mesh references, one message per
 * offending name. Mirrors the runtime loader: only nodes with actual mesh
 * geometry get a physics body, so a transform-only node does not count.
 * Multi-primitive nodes are rejected because Babylon loads them as split
 * meshes named `<node>_primitiveN`, which the loader would not match
 * (see docs/technical/TRACK_FORMAT.md).
 */
async function surfaceMeshErrors(
  collisionPath: string,
  meshNames: string[],
): Promise<string[]> {
  const document = await new NodeIO().readBinary(
    new Uint8Array(readFileSync(collisionPath)),
  );
  const primitiveCounts = new Map<string, number>();
  const duplicateNames = new Set<string>();
  for (const node of document.getRoot().listNodes()) {
    const primitives = node.getMesh()?.listPrimitives() ?? [];
    if (
      primitives.some(
        (primitive) => primitive.getAttribute("POSITION") !== null,
      )
    ) {
      if (primitiveCounts.has(node.getName())) {
        duplicateNames.add(node.getName());
      }
      primitiveCounts.set(node.getName(), primitives.length);
    }
  }
  const errors: string[] = [];
  for (const name of meshNames) {
    const count = primitiveCounts.get(name);
    if (count === undefined) {
      errors.push(`surface mesh "${name}" missing from collision model`);
    } else if (duplicateNames.has(name)) {
      errors.push(
        `surface mesh "${name}" appears on multiple collision nodes; surface mesh names must be unique`,
      );
    } else if (count > 1) {
      errors.push(
        `surface mesh "${name}" has ${count} primitives; surface collision nodes must have exactly one`,
      );
    }
  }
  return errors;
}

export async function validateTracksDirectory(
  tracksRoot: string,
): Promise<TrackDirReport[]> {
  if (!existsSync(tracksRoot)) {
    return [];
  }
  const reports: TrackDirReport[] = [];
  for (const entry of readdirSync(tracksRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const trackDir = join(tracksRoot, entry.name);
    const manifestPath = join(trackDir, "track.json");
    if (!existsSync(manifestPath)) {
      reports.push({ trackDir, ok: false, message: "missing track.json" });
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
    } catch (error) {
      reports.push({
        trackDir,
        ok: false,
        message: `invalid JSON: ${String(error)}`,
      });
      continue;
    }
    const result = validateTrackManifest(parsed);
    if (!result.ok) {
      reports.push({
        trackDir,
        ok: false,
        message: formatValidationErrors(result.errors),
      });
      continue;
    }
    const missingAssets = [
      result.manifest.scene.visualModel,
      result.manifest.scene.collisionModel,
    ]
      .filter((asset) => !existsSync(join(trackDir, asset)))
      .join(", ");
    if (missingAssets !== "") {
      reports.push({
        trackDir,
        ok: false,
        message: `missing assets: ${missingAssets}`,
      });
      continue;
    }
    const declaredMeshes = (result.manifest.surfaces ?? []).flatMap(
      (surface) => surface.meshes,
    );
    let surfaceErrors: string[] = [];
    if (declaredMeshes.length > 0) {
      try {
        surfaceErrors = await surfaceMeshErrors(
          join(trackDir, result.manifest.scene.collisionModel),
          declaredMeshes,
        );
      } catch (error) {
        // A malformed GLB must fail this track's report, never abort the
        // scan: other tracks' reports still matter for untrusted packages.
        surfaceErrors = [`could not read collision model: ${String(error)}`];
      }
    }
    reports.push(
      surfaceErrors.length === 0
        ? {
            trackDir,
            ok: true,
            message: `ok (${result.manifest.metadata.name})`,
          }
        : { trackDir, ok: false, message: surfaceErrors.join("; ") },
    );
  }
  return reports;
}

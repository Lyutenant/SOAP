import { Ajv2020 } from "ajv/dist/2020";
import type { ValidateFunction } from "ajv";
import soaptrackSchema from "../../../schemas/soaptrack.schema.json";
import type { TrackManifest } from "./manifest";

export interface TrackValidationError {
  /** JSON path into track.json, e.g. "/checkpoints/1/id". "" is the root. */
  path: string;
  message: string;
}

export type TrackValidationResult =
  | { ok: true; manifest: TrackManifest }
  | { ok: false; errors: TrackValidationError[] };

/** The format major version this loader understands. */
export const SUPPORTED_FORMAT_MAJOR = 1;

let compiled: ValidateFunction | null = null;

function schemaValidator(): ValidateFunction {
  if (compiled === null) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    compiled = ajv.compile(soaptrackSchema);
  }
  return compiled;
}

/**
 * Defense in depth: the schema pattern already rejects these, but the loader
 * must never trust a single layer for path safety.
 *
 * Percent signs are banned entirely: URL parsers normalize encoded dot
 * segments (e.g. "%2e%2e", ".%2e", case-insensitive) into "..", and
 * package-local filenames have no legitimate use for percent-encoding.
 */
export function isSafeAssetPath(path: string): boolean {
  return (
    path.length > 0 &&
    !path.startsWith("/") &&
    !path.startsWith("\\") &&
    !path.includes("..") &&
    !path.includes("%") &&
    !path.includes("://")
  );
}

function gameplayErrors(manifest: TrackManifest): TrackValidationError[] {
  const errors: TrackValidationError[] = [];

  const versionMatch = /^(\d+)\.(\d+)\.(\d+)$/.exec(manifest.formatVersion);
  if (
    versionMatch === null ||
    Number(versionMatch[1]) !== SUPPORTED_FORMAT_MAJOR
  ) {
    errors.push({
      path: "/formatVersion",
      message: `unsupported format version "${manifest.formatVersion}"; this loader supports major version ${SUPPORTED_FORMAT_MAJOR}`,
    });
  }

  for (const [key, assetPath] of [
    ["visualModel", manifest.scene.visualModel],
    ["collisionModel", manifest.scene.collisionModel],
  ] as const) {
    if (!isSafeAssetPath(assetPath)) {
      errors.push({
        path: `/scene/${key}`,
        message: `unsafe asset path "${assetPath}"`,
      });
    }
  }

  const checkpointIds = new Set<string>();
  manifest.checkpoints.forEach((checkpoint, index) => {
    if (checkpointIds.has(checkpoint.id)) {
      errors.push({
        path: `/checkpoints/${index}/id`,
        message: `duplicate checkpoint id "${checkpoint.id}"`,
      });
    }
    checkpointIds.add(checkpoint.id);
  });

  manifest.respawnPoints.forEach((respawn, index) => {
    if (!checkpointIds.has(respawn.checkpointId)) {
      errors.push({
        path: `/respawnPoints/${index}/checkpointId`,
        message: `respawn point references unknown checkpoint "${respawn.checkpointId}"`,
      });
    }
  });

  if (manifest.surfaces !== undefined) {
    // Surfaces were reserved until format 1.1 defined their structure.
    if (versionMatch !== null && Number(versionMatch[2]) < 1) {
      errors.push({
        path: "/surfaces",
        message: `surfaces require format version 1.1 or later, got "${manifest.formatVersion}"`,
      });
    }

    const surfaceIds = new Set<string>();
    const claimedMeshes = new Map<string, string>();
    manifest.surfaces.forEach((surface, index) => {
      if (surfaceIds.has(surface.id)) {
        errors.push({
          path: `/surfaces/${index}/id`,
          message: `duplicate surface id "${surface.id}"`,
        });
      }
      surfaceIds.add(surface.id);

      surface.meshes.forEach((mesh, meshIndex) => {
        const owner = claimedMeshes.get(mesh);
        if (owner !== undefined) {
          errors.push({
            path: `/surfaces/${index}/meshes/${meshIndex}`,
            message: `mesh "${mesh}" is already claimed by surface "${owner}"`,
          });
        } else {
          claimedMeshes.set(mesh, surface.id);
        }
      });
    });
  }

  // Pickups, medals, and the scene theme were undefined until format 1.2.
  const minor = versionMatch === null ? null : Number(versionMatch[2]);
  for (const [path, present] of [
    ["/pickups", manifest.pickups !== undefined],
    ["/medals", manifest.medals !== undefined],
    ["/scene/theme", manifest.scene.theme !== undefined],
  ] as const) {
    if (present && minor !== null && minor < 2) {
      errors.push({
        path,
        message: `${path.slice(1)} requires format version 1.2 or later, got "${manifest.formatVersion}"`,
      });
    }
  }

  const medals = manifest.medals;
  if (
    medals !== undefined &&
    !(medals.gold < medals.silver && medals.silver < medals.bronze)
  ) {
    errors.push({
      path: "/medals",
      message: `medal times must satisfy gold < silver < bronze, got ${medals.gold} / ${medals.silver} / ${medals.bronze}`,
    });
  }

  return errors;
}

/**
 * Two-stage validation per docs/technical/TRACK_FORMAT.md: JSON Schema
 * first, then gameplay checks. Fails closed; the manifest is only returned
 * when both stages pass.
 */
export function validateTrackManifest(data: unknown): TrackValidationResult {
  const validate = schemaValidator();
  if (!validate(data)) {
    const errors = (validate.errors ?? []).map((error) => ({
      path: error.instancePath,
      message: error.message ?? "invalid",
    }));
    return { ok: false, errors };
  }

  const manifest = data as unknown as TrackManifest;
  const errors = gameplayErrors(manifest);
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, manifest };
}

/** Render validation errors as a single human-readable message. */
export function formatValidationErrors(errors: TrackValidationError[]): string {
  return errors
    .map(
      (error) =>
        `${error.path === "" ? "(root)" : error.path}: ${error.message}`,
    )
    .join("; ");
}

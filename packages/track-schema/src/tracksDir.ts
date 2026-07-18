import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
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

export function validateTracksDirectory(tracksRoot: string): TrackDirReport[] {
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
    reports.push(
      missingAssets === ""
        ? {
            trackDir,
            ok: true,
            message: `ok (${result.manifest.metadata.name})`,
          }
        : { trackDir, ok: false, message: `missing assets: ${missingAssets}` },
    );
  }
  return reports;
}

import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateTracksDirectory } from "./tracksDir";

const repoRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);

describe("tracks directory", () => {
  it("every committed track validates", () => {
    const reports = validateTracksDirectory(join(repoRoot, "tracks"));
    expect(reports.length).toBeGreaterThan(0);
    for (const report of reports) {
      expect(report.ok, `${report.trackDir}: ${report.message}`).toBe(true);
    }
  });

  it("reports broken fixtures with paths and messages", () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = validateTracksDirectory(fixtureRoot);
    expect(reports.length).toBeGreaterThan(0);
    expect(reports.every((report) => !report.ok)).toBe(true);
  });
});

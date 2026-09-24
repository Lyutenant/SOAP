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
  it("every committed track validates", async () => {
    const reports = await validateTracksDirectory(join(repoRoot, "tracks"));
    expect(reports.length).toBeGreaterThan(0);
    for (const report of reports) {
      expect(report.ok, `${report.trackDir}: ${report.message}`).toBe(true);
    }
  });

  it("reports broken fixtures with paths and messages", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    expect(reports.length).toBeGreaterThan(0);
    expect(reports.every((report) => !report.ok)).toBe(true);
  });

  it("rejects surface meshes that are absent from the collision model", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const report = reports.find((r) => r.trackDir.endsWith("ghost-surface"));
    expect(report).toBeDefined();
    expect(report!.ok).toBe(false);
    expect(report!.message).toContain("ghost-mesh");
  });

  it("rejects multi-primitive surface nodes with a clear message", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const report = reports.find((r) =>
      r.trackDir.endsWith("multi-primitive-surface"),
    );
    expect(report).toBeDefined();
    expect(report!.ok).toBe(false);
    expect(report!.message).toContain("2 primitives");
  });

  it("rejects surface meshes claimed by multiple collision nodes", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const report = reports.find((r) =>
      r.trackDir.endsWith("duplicate-surface-node"),
    );
    expect(report).toBeDefined();
    expect(report!.ok).toBe(false);
    expect(report!.message).toContain("multiple collision nodes");
  });

  it("rejects a manifest whose metadata.id differs from the directory name", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const report = reports.find((r) => r.trackDir.endsWith("id-mismatch"));
    expect(report).toBeDefined();
    expect(report!.ok).toBe(false);
    expect(report!.message).toContain("does not match directory name");
  });

  it("rejects out-of-order medal times", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const report = reports.find((r) => r.trackDir.endsWith("bad-medals"));
    expect(report).toBeDefined();
    expect(report!.ok).toBe(false);
    expect(report!.message).toContain("gold < silver < bronze");
  });

  it("rejects pickups declared before format 1.2", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const report = reports.find((r) =>
      r.trackDir.endsWith("pickups-before-1-2"),
    );
    expect(report).toBeDefined();
    expect(report!.ok).toBe(false);
    expect(report!.message).toContain(
      "/pickups: pickups requires format version 1.2",
    );
  });

  it("index.json must match track directories in both directions", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "bad-index",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const index = reports.find((r) => r.trackDir.endsWith("index.json"));
    expect(index).toBeDefined();
    expect(index!.ok).toBe(false);
    expect(index!.message).toContain('listed track "phantom-track"');
    expect(index!.message).toContain('track directory "unlisted"');
  });

  it("reports a corrupt collision model without aborting the scan", async () => {
    const fixtureRoot = join(
      repoRoot,
      "packages",
      "track-schema",
      "src",
      "__fixtures__",
      "broken-tracks",
    );
    const reports = await validateTracksDirectory(fixtureRoot);
    const corrupt = reports.find((r) =>
      r.trackDir.endsWith("corrupt-collision"),
    );
    expect(corrupt).toBeDefined();
    expect(corrupt!.ok).toBe(false);
    expect(corrupt!.message).toContain("could not read collision model");
    // The scan still produced reports for every other fixture.
    expect(reports.length).toBeGreaterThan(1);
  });
});

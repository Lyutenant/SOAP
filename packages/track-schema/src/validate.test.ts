import { describe, expect, it } from "vitest";
import type { TrackManifest } from "./manifest";
import {
  formatValidationErrors,
  isSafeAssetPath,
  validateTrackManifest,
} from "./validate";

function minimalManifest(): TrackManifest {
  return {
    format: "soaptrack",
    formatVersion: "1.0.0",
    metadata: { id: "test-track", name: "Test", author: "SOAP" },
    scene: {
      visualModel: "visual.glb",
      collisionModel: "collision.glb",
      units: "meters",
      upAxis: "Y",
    },
    startGrid: [{ position: [0, 0.05, 0], rotation: [0, 0, 0] }],
    route: {
      closedLoop: false,
      centerline: [
        [0, 0, 0],
        [0, 0, 10],
      ],
      trackWidth: 3,
    },
    checkpoints: [
      {
        id: "finish",
        position: [0, 0.5, 10],
        rotation: [0, 0, 0],
        width: 4,
        height: 1,
      },
    ],
    respawnPoints: [
      { checkpointId: "finish", position: [0, 0.05, 10], rotation: [0, 0, 0] },
    ],
  };
}

function expectInvalid(data: unknown, pathFragment: string): void {
  const result = validateTrackManifest(data);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.some((e) => e.path.includes(pathFragment))).toBe(true);
  }
}

describe("valid manifests", () => {
  it("accepts a valid minimal manifest", () => {
    const result = validateTrackManifest(minimalManifest());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.manifest.metadata.id).toBe("test-track");
    }
  });

  it("accepts a valid complete manifest with optional and reserved sections", () => {
    const manifest = {
      ...minimalManifest(),
      metadata: {
        id: "test-track",
        name: "Test",
        author: "SOAP",
        description: "A complete manifest",
        recommendedLaps: 3,
      },
      surfaces: [{ anything: true }],
      hazards: [{ anything: true }],
      bounds: { minY: -2 },
      performance: { budget: "small" },
    };
    expect(validateTrackManifest(manifest).ok).toBe(true);
  });

  it("accepts newer minor versions of the same major", () => {
    const manifest = { ...minimalManifest(), formatVersion: "1.4.2" };
    expect(validateTrackManifest(manifest).ok).toBe(true);
  });
});

describe("malformed manifests", () => {
  it("rejects non-objects", () => {
    expect(validateTrackManifest(null).ok).toBe(false);
    expect(validateTrackManifest("soaptrack").ok).toBe(false);
  });

  it("rejects a missing required section with its JSON path", () => {
    const rest: Record<string, unknown> = { ...minimalManifest() };
    delete rest["checkpoints"];
    const result = validateTrackManifest(rest);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(formatValidationErrors(result.errors)).toContain("checkpoints");
    }
  });

  it("rejects short vectors with the offending path", () => {
    const manifest = minimalManifest();
    manifest.startGrid[0]!.position = [0, 1] as unknown as [
      number,
      number,
      number,
    ];
    expectInvalid(manifest, "/startGrid/0/position");
  });

  it("rejects unknown extra properties", () => {
    expectInvalid({ ...minimalManifest(), scripts: ["evil.js"] }, "");
  });
});

describe("unsupported manifests", () => {
  it("rejects a different format major version", () => {
    expectInvalid(
      { ...minimalManifest(), formatVersion: "2.0.0" },
      "formatVersion",
    );
  });
});

describe("unsafe manifests", () => {
  it("rejects path traversal in asset paths", () => {
    const manifest = minimalManifest();
    manifest.scene.visualModel = "assets/../../evil.glb";
    expectInvalid(manifest, "visualModel");
  });

  it("rejects absolute asset paths", () => {
    const manifest = minimalManifest();
    manifest.scene.collisionModel = "/etc/passwd.glb";
    expectInvalid(manifest, "collisionModel");
  });

  it("rejects URL-encoded traversal in asset paths", () => {
    for (const encoded of [
      "%2e%2e/evil.glb",
      "%2E%2E/evil.glb",
      ".%2e/evil.glb",
      "%2e./evil.glb",
      "assets/%2e%2e/%2e%2e/evil.glb",
    ]) {
      const manifest = minimalManifest();
      manifest.scene.visualModel = encoded;
      expectInvalid(manifest, "visualModel");
    }
  });

  it("isSafeAssetPath bans percent-encoding entirely", () => {
    expect(isSafeAssetPath("visual.glb")).toBe(true);
    expect(isSafeAssetPath("assets/visual.glb")).toBe(true);
    expect(isSafeAssetPath("%2e%2e/evil.glb")).toBe(false);
    expect(isSafeAssetPath("file%20name.glb")).toBe(false);
    expect(isSafeAssetPath("../evil.glb")).toBe(false);
    expect(isSafeAssetPath("")).toBe(false);
  });
});

describe("gameplay validation", () => {
  it("rejects duplicate checkpoint ids", () => {
    const manifest = minimalManifest();
    manifest.checkpoints = [
      {
        id: "cp",
        position: [0, 0.5, 4],
        rotation: [0, 0, 0],
        width: 4,
        height: 1,
      },
      {
        id: "cp",
        position: [0, 0.5, 8],
        rotation: [0, 0, 0],
        width: 4,
        height: 1,
      },
    ];
    manifest.respawnPoints = [
      { checkpointId: "cp", position: [0, 0.05, 4], rotation: [0, 0, 0] },
    ];
    expectInvalid(manifest, "/checkpoints/1/id");
  });

  it("rejects respawn points referencing unknown checkpoints", () => {
    const manifest = minimalManifest();
    manifest.respawnPoints = [
      { checkpointId: "ghost", position: [0, 0, 0], rotation: [0, 0, 0] },
    ];
    expectInvalid(manifest, "/respawnPoints/0/checkpointId");
  });
});

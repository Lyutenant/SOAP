import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine";
import { Scene } from "@babylonjs/core/scene";
import { describe, expect, it } from "vitest";
import { instantiateTrack, TrackLoadError } from "./loader";

const testFlat = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "..",
  "tracks",
  "test-flat",
);
const manifest = () =>
  JSON.parse(readFileSync(join(testFlat, "track.json"), "utf8")) as Record<
    string,
    unknown
  >;

describe("instantiateTrack (the byte-source seam behind loadTrack)", () => {
  it("rejects an invalid manifest before touching the scene or its assets", async () => {
    const scene = new Scene(new NullEngine());
    const asked: string[] = [];
    const bad = { ...manifest(), formatVersion: "2.0.0" };
    await expect(
      instantiateTrack(
        {
          manifest: bad,
          asset: (path) => {
            asked.push(path);
            return new Uint8Array();
          },
        },
        scene,
      ),
    ).rejects.toBeInstanceOf(TrackLoadError);
    expect(asked).toEqual([]);
    expect(scene.meshes).toHaveLength(0);
    scene.getEngine().dispose();
  });

  it("fails closed on an asset that is not a GLB", async () => {
    const scene = new Scene(new NullEngine());
    await expect(
      instantiateTrack(
        { manifest: manifest(), asset: () => new Uint8Array([1, 2, 3]) },
        scene,
      ),
    ).rejects.toBeInstanceOf(TrackLoadError);
    expect(scene.meshes).toHaveLength(0);
    scene.getEngine().dispose();
  });
});

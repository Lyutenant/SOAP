import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// Keep the distribution notices in sync with the versions actually installed.
export function notices() {
  const app = createRequire(import.meta.url);
  const schema = createRequire(app.resolve("@soap/track-schema"));
  const ajv = createRequire(schema.resolve("ajv"));
  function license(pkg: string, files: string[], resolve = app) {
    let folder = dirname(resolve.resolve(pkg));
    while (
      !existsSync(join(folder, "package.json")) ||
      JSON.parse(readFileSync(join(folder, "package.json"), "utf8")).name !==
        pkg
    ) {
      const parent = dirname(folder);
      if (folder === parent) throw new Error("No package metadata for " + pkg);
      folder = parent;
    }
    const read = (file: string) => readFileSync(join(folder, file), "utf8");
    const meta = JSON.parse(read("package.json"));
    const attribution = pkg.startsWith("@fontsource")
      ? JSON.parse(read("metadata.json")).license.attribution
      : "";
    return [pkg + " " + meta.version, attribution, ...files.map(read)].join(
      "\n",
    );
  }
  return [
    license("@babylonjs/core", ["NOTICE.md", "license.md"]),
    license("@babylonjs/loaders", ["license.md"]),
    license("@babylonjs/havok", ["LICENSE"]),
    license("@fontsource/luckiest-guy", ["LICENSE"]),
    license("@fontsource/lilita-one", ["LICENSE"]),
    license("@fontsource-variable/nunito-sans", ["LICENSE"]),
    license("ajv", ["LICENSE"], schema),
    license("fast-deep-equal", ["LICENSE"], ajv),
    license("json-schema-traverse", ["LICENSE"], ajv),
    license("fast-uri", ["LICENSE"], ajv),
    license("require-from-string", ["license"], ajv),
  ].join("\n\n-----------------------\n\n");
}

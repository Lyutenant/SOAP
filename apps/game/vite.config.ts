import { notices } from "./scripts/notices";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset URLs: the built site works from any mount path
  // (site root or a subpath like /soap/).
  base: "./",
  plugins: [
    {
      name: "distribution-notices",
      apply: "build",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "third-party.txt",
          source: notices(),
        });
      },
    },
  ],
  // Track packages live at the repo root and are served/deployed
  // alongside the site, e.g. <mount>/test-flat/track.json.
  publicDir: "../../tracks",
  // The Havok WASM module must not be pre-bundled or its .wasm asset URL breaks in dev.
  optimizeDeps: {
    exclude: ["@babylonjs/havok"],
  },
  server: {
    host: "127.0.0.1",
  },
});

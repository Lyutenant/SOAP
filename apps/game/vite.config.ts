import { defineConfig } from "vite";

export default defineConfig({
  // Track packages live at the repo root and are served/deployed at the
  // site root, e.g. /test-flat/track.json.
  publicDir: "../../tracks",
  // The Havok WASM module must not be pre-bundled or its .wasm asset URL breaks in dev.
  optimizeDeps: {
    exclude: ["@babylonjs/havok"],
  },
  server: {
    host: true,
  },
});

import { defineConfig } from "vite";

export default defineConfig({
  // The Havok WASM module must not be pre-bundled or its .wasm asset URL breaks in dev.
  optimizeDeps: {
    exclude: ["@babylonjs/havok"],
  },
  server: {
    host: true,
  },
});

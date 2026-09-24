import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset URLs: the built site works from any mount path
  // (site root or a subpath like /soap/).
  base: "./",
  // Track packages live at the repo root and are served/deployed
  // alongside the site, e.g. <mount>/test-flat/track.json.
  publicDir: "../../tracks",
  // The Havok WASM module must not be pre-bundled or its .wasm asset URL breaks in dev.
  optimizeDeps: {
    exclude: ["@babylonjs/havok"],
  },
  server: {
    host: true,
    // Native file watching is unavailable inside the Claude Code sandbox;
    // SOAP_POLL=1 falls back to polling so edits still reach the page.
    watch:
      process.env["SOAP_POLL"] === "1"
        ? { usePolling: true, interval: 250 }
        : undefined,
  },
});

import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

// Browsers live in a project-local, gitignored cache so installs and
// test runs stay inside the repo (sandboxed development; see
// docs/technical/TESTING.md).
process.env["PLAYWRIGHT_BROWSERS_PATH"] ??= resolve(
  import.meta.dirname,
  "../../.cache/ms-playwright",
);

export default defineConfig({
  testDir: "./e2e",
  // Physics runs and the visibility-pause test measure wall time; parallel
  // headless browsers contend for CPU and make them flaky.
  workers: 1,
  use: {
    baseURL: "http://localhost:4173",
    // Hardware WebGL (Metal via ANGLE) instead of SwiftShader: plan-011
    // visuals (shadows, PBR, post FX) made software frames slow enough
    // to starve page timers and skew wall-clock specs.
    launchOptions: {
      args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
    },
  },
  webServer: {
    command: "pnpm exec vite --port 4173 --strictPort --host 127.0.0.1",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});

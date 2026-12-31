import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Software-rendered 3D races share the same GPU on each runner.
  workers: 1,
  // On CI a single frame can take seconds.
  expect: { timeout: 30_000 },
  // With the time of each test, also on CI.
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
  },
  webServer: {
    command: "pnpm exec vite --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
});

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Software-rendered 3D races share the same GPU on each runner.
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
  },
  webServer: {
    command: "pnpm exec vite --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
});

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Physics runs and the visibility-pause test measure wall time; parallel
  // headless browsers contend for CPU and make them flaky.
  workers: 1,
  use: {
    baseURL: "http://localhost:4173",
  },
  webServer: {
    command: "pnpm exec vite --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
  },
});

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
  publicDir: false,
  server: {
    host: "127.0.0.1",
  },
});

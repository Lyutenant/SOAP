// A single self-contained file for desktop players. The external track lab
// remains in the regular site build because packages require HTTP access.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { fileURLToPath } from "node:url";

const output = new URL("../../../deliverable/", import.meta.url);
const result = await build({
  base: "./",
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      input: "src/arcade/app.ts",
      output: { inlineDynamicImports: true },
    },
  },
});
const js = result.output.filter((f) => f.type === "chunk");
const css = result.output.filter((f) => f.fileName.endsWith(".css"));
const notices = result.output.find((f) => f.fileName === "third-party.txt");
const external = result.output.filter(
  (f) => f.type === "asset" && f !== notices && !css.includes(f),
);
if (
  js.length !== 1 ||
  css.length !== 1 ||
  !notices ||
  external.length ||
  js[0].imports.length
) {
  throw Error(
    "Standalone build must contain one script, one stylesheet, notices and no external assets.",
  );
}
const badge = readFileSync("src/badge.svg").toString("base64");
const html = readFileSync("index.html", "utf8")
  .replace("./src/badge.svg", "data:image/svg+xml;base64," + badge)
  .replace("</head>", () => `<style>${css[0].source}</style></head>`)
  .replace(
    '<script type="module" src="/src/main.ts"></script>',
    () =>
      `<script type="text/plain" id="third-party">${notices.source}</script>
     <script type="module">${js[0].code.replace(/<\/script/gi, "<\\/script")}</script>`,
  );
if (html.includes('src="/src/main.ts"'))
  throw Error("Missing entry point in standalone template.");
mkdirSync(output, { recursive: true });
const target = new URL("Soap Racer.html", output);
writeFileSync(target, html);
console.log("Ready to play", fileURLToPath(target));

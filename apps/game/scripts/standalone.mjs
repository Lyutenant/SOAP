// Build from source in memory so verification never replaces the file under test.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { fileURLToPath } from "node:url";

const output = new URL("../../../deliverable/", import.meta.url);
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const root = JSON.parse(readFileSync("../../package.json", "utf8"));
const template = readFileSync("index.html", "utf8");
if (
  version !== root.version ||
  !template.includes(`<meta name="application-version" content="${version}"`)
) {
  throw Error(
    "Align the root and game versions with the HTML version before packaging.",
  );
}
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
const entry = '<script type="module" src="/src/main.ts"></script>';
if (!template.includes(entry))
  throw Error("Missing entry point in standalone template.");
const html = template
  .replace("./src/badge.svg", "data:image/svg+xml;base64," + badge)
  .replace("</head>", () => `<style>${css[0].source}</style></head>`)
  .replace(
    entry,
    () =>
      `<script type="text/plain" id="third-party">${notices.source}</script>
     <script type="module">${js[0].code.replace(/<\/script/gi, "<\\/script")}</script>`,
  );
const target = new URL("Soap Racer.html", output);
if (process.argv.includes("--check")) {
  if (!existsSync(target) || !readFileSync(target).equals(Buffer.from(html))) {
    throw Error(
      "The offline game is missing or stale. Run pnpm standalone and commit deliverable/Soap Racer.html.",
    );
  }
  console.log(`Soap Racer v${version} matches the source.`);
} else {
  mkdirSync(output, { recursive: true });
  writeFileSync(target, html);
  console.log(`Ready to play Soap Racer v${version}`, fileURLToPath(target));
}

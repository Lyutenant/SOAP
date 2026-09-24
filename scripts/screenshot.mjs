/* global window, performance, requestAnimationFrame, localStorage */
/**
 * Visual review tool: opens the running dev server in headless Chromium
 * at iPhone-portrait and desktop sizes, drives each requested page for a
 * while, and saves screenshots to tmp/shots/ plus any console errors.
 *
 * Browsers come from the project-local cache (.cache/ms-playwright).
 * Chromium cannot start inside the Claude Code sandbox (macOS mach-port
 * registration is denied), so this is the one command run outside it.
 *
 * Usage:
 *   node scripts/screenshot.mjs [--base http://127.0.0.1:5199/]
 *     [--size phone|desktop|both] [--at 1,3,6] [--keys ArrowLeft@2:0.6]
 *     <query> [<query> …]
 * where <query> is a URL query such as "track=bathroom-01" or "" (menu).
 * --at: seconds after load to capture. --keys: key@start:duration holds.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(root, ".cache/ms-playwright");
const require = createRequire(join(root, "apps/game/package.json"));
const { chromium } = require("@playwright/test");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) {
    return fallback;
  }
  const [value] = args.splice(i, 2).slice(1);
  return value;
};
const base = option("base", "http://127.0.0.1:5199/");
const size = option("size", "phone");
const at = option("at", "1,4")
  .split(",")
  .map(Number)
  .sort((a, b) => a - b);
const keys = (option("keys", "") || "")
  .split(",")
  .filter(Boolean)
  .map((spec) => {
    const [key, window] = spec.split("@");
    const [start, duration] = window.split(":").map(Number);
    return { key, start, duration };
  });
const evalExpr = option("eval", "");
const setupExpr = option("setup", "");
// Screenshots skip the one-time controls hint unless --fresh is given.
const fresh = args.includes("--fresh");
if (fresh) {
  args.splice(args.indexOf("--fresh"), 1);
}
const queries = args.length > 0 ? args : ["track=bathroom-01"];

const SIZES = {
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const sizes = size === "both" ? ["phone", "desktop"] : [size];
const outDir = join(root, "tmp/shots");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const report = [];
for (const sizeName of sizes) {
  for (const query of queries) {
    const context = await browser.newContext(SIZES[sizeName]);
    if (!fresh) {
      await context.addInitScript(() => {
        try {
          localStorage.setItem("soap-racer:hint-seen", "1");
        } catch {
          // Storage unavailable: the hint simply shows.
        }
      });
    }
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") {
        errors.push(`${message.type()}: ${message.text()}`);
      }
    });
    const url = `${base}?${query}`;
    const started = Date.now();
    await page.goto(url);
    if (query.includes("track=")) {
      await page
        .waitForFunction(() => window.__SOAP_READY__ === true, null, {
          timeout: 60000,
        })
        .catch(() => errors.push("timeout waiting for __SOAP_READY__"));
    } else {
      await page.waitForTimeout(800);
    }
    if (setupExpr !== "") {
      await page
        .evaluate(setupExpr)
        .catch((error) => errors.push(`setup failed: ${String(error)}`));
    }
    const t0 = Date.now();
    const slug = `${sizeName}-${query.replace(/[^a-z0-9]+/gi, "_") || "menu"}`;
    const held = new Set();
    let shot = 0;
    for (const time of at) {
      // Step through key holds that start/stop before this capture.
      for (;;) {
        const now = (Date.now() - t0) / 1000;
        if (now >= time) {
          break;
        }
        for (const k of keys) {
          const active = now >= k.start && now < k.start + k.duration;
          if (active && !held.has(k)) {
            held.add(k);
            await page.keyboard.down(k.key);
          } else if (!active && held.has(k)) {
            held.delete(k);
            await page.keyboard.up(k.key);
          }
        }
        await page.waitForTimeout(50);
      }
      const file = join(
        outDir,
        `${slug}-${String(shot++).padStart(2, "0")}-${time}s.png`,
      );
      await page.screenshot({ path: file });
      report.push(file);
    }
    const state = await page
      .evaluate(() => {
        const d = window.__SOAP_DEBUG__;
        return d === undefined
          ? null
          : {
              position: d.position(),
              race: d.race(),
              speed: d.horizontalSpeed(),
            };
      })
      .catch(() => null);
    const fps = await page
      .evaluate(
        () =>
          new Promise((done) => {
            let frames = 0;
            const start = performance.now();
            const tick = () => {
              frames += 1;
              if (performance.now() - start < 1000) {
                requestAnimationFrame(tick);
              } else {
                done(frames);
              }
            };
            requestAnimationFrame(tick);
          }),
      )
      .catch(() => null);
    if (evalExpr !== "") {
      const value = await page
        .evaluate(evalExpr)
        .catch((error) => `eval failed: ${String(error)}`);
      report.push(`${slug} eval: ${JSON.stringify(value)}`);
    }
    report.push(
      `${slug}: load ${((t0 - started) / 1000).toFixed(1)}s, fps≈${fps}, state=${JSON.stringify(state)}`,
    );
    for (const error of errors.slice(0, 20)) {
      report.push(`  ${error}`);
    }
    await context.close();
  }
}
await browser.close();
writeFileSync(join(outDir, "report.txt"), report.join("\n") + "\n");
console.log(report.join("\n"));

import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

test("boots, initializes Havok, and renders the scene", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  // Babylon reports shader failures via console.error, not exceptions.
  // Regression guard: missing tree-shaken shader modules only fail on
  // real GPUs, where Babylon fetches ".fx" files and compiles the dev
  // server's HTML fallback as shader source (plan 004, 2026-07-24).
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  await gotoGame(page);

  await expect(page.locator("#loading-screen")).toBeHidden();
  await expect(page.locator("#game-canvas")).toBeVisible();
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

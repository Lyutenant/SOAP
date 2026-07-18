import { expect, test } from "@playwright/test";

test("boots, initializes Havok, and renders the scene", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));

  await page.goto("/");

  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  await expect(page.locator("#loading-screen")).toBeHidden();
  await expect(page.locator("#game-canvas")).toBeVisible();
  expect(pageErrors).toEqual([]);
});

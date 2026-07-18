import { expect, test } from "@playwright/test";

test("a missing track fails closed with a readable error", async ({ page }) => {
  await page.goto("/?track=no-such-track");

  await expect(page.locator("#loading-screen")).toContainText(
    "Track failed to load",
    {
      timeout: 30_000,
    },
  );

  const ready = await page.evaluate(() => window.__SOAP_READY__ === true);
  expect(ready).toBe(false);
});

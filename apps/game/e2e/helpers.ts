import type { Page } from "@playwright/test";

/**
 * Navigate to the game and wait for the readiness probe (track loaded,
 * Havok initialized). Every spec that drives the game starts here.
 */
export async function gotoGame(page: Page, url = "/"): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
}

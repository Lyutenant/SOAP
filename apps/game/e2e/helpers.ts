import type { Page } from "@playwright/test";

/**
 * Wait for the readiness probe (track loaded, Havok initialized) on a
 * page that is already loading, e.g. after page.reload().
 */
export async function gameReady(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
}

/**
 * Navigate to the game and wait for the readiness probe. Every spec
 * that drives the game starts here. The bare URL shows the track menu
 * (menu.spec.ts), so driving specs deep-link to a track.
 */
export async function gotoGame(
  page: Page,
  url = "/?track=test-flat",
): Promise<void> {
  await page.goto(url);
  await gameReady(page);
}

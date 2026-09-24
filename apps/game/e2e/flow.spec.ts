import { expect, test } from "@playwright/test";
import { gameReady, gotoGame } from "./helpers";

/** The race flow around the soap: start gate, countdown, pause, hint. */

test("a track with a countdown waits for a tap, then counts down to GO", async ({
  page,
}) => {
  await page.goto("/?track=test-flat");
  await gameReady(page);

  // Frozen under the gate: the race has not started.
  await expect(page.locator("#start-gate")).toBeVisible();
  await expect(page.locator("#start-gate")).toContainText("Practice Strip");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.race().elapsed)).toBe(
    0,
  );

  // Any key starts it (and never reaches the soap as input).
  await page.keyboard.press("Enter");
  await expect(page.locator("#start-gate")).toHaveCount(0);
  await expect(page.locator("#countdown")).toBeVisible();
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().elapsed > 0.2,
    undefined,
    { timeout: 20_000 },
  );
});

test("Escape pauses the race and the pause menu resumes it", async ({
  page,
}) => {
  await gotoGame(page);
  await page.waitForTimeout(300);

  await page.keyboard.press("Escape");
  await expect(page.locator("#pause-menu")).toBeVisible();
  const frozen = await page.evaluate(
    () => window.__SOAP_DEBUG__!.race().elapsed,
  );
  // Keys while paused drive the menu, not the soap.
  await page.keyboard.press("KeyR");
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.race().elapsed)).toBe(
    frozen,
  );

  await page.locator("#pause-resume").click();
  await expect(page.locator("#pause-menu")).toBeHidden();
  await page.waitForFunction(
    (before) => window.__SOAP_DEBUG__!.race().elapsed > before + 0.1,
    frozen,
    { timeout: 10_000 },
  );
});

test("the pause button opens settings from the pause menu", async ({
  page,
}) => {
  await gotoGame(page);
  await page.locator("#ctl-pause").click();
  await expect(page.locator("#pause-menu")).toBeVisible();
  await page.locator("#pause-settings").click();
  await expect(page.locator("#settings-sheet")).toBeVisible();
  await expect(page.locator("#set-music")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings-sheet")).toBeHidden();
  await expect(page.locator("#pause-menu")).toBeVisible();
});

test("the first-run hint shows once and the first input dismisses it", async ({
  page,
}) => {
  await gotoGame(page);
  await expect(page.locator("#first-hint")).toBeVisible();
  await page.waitForTimeout(700);
  await page.keyboard.press("KeyA");
  await expect(page.locator("#first-hint")).toHaveCount(0);

  await page.reload();
  await gameReady(page);
  await page.waitForTimeout(500);
  await expect(page.locator("#first-hint")).toHaveCount(0);
});

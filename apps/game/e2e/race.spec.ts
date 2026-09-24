import { expect, test } from "@playwright/test";
import { gameReady, gotoGame } from "./helpers";

test("a full run crosses both checkpoints, records a time, and persists the best", async ({
  page,
}) => {
  await gotoGame(page);

  // The launch and auto-cruise finish the straight test track unaided.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().finished,
    undefined,
    {
      timeout: 20_000,
    },
  );

  const race = await page.evaluate(() => window.__SOAP_DEBUG__!.race());
  expect(race.passed).toBe(race.total);
  expect(race.elapsed).toBeGreaterThan(1);
  expect(race.best).not.toBeNull();

  // The results card follows the finish.
  await expect(page.locator("#results")).toBeVisible();
  await expect(page.locator("#results")).toContainText("Finish!");
  await expect(page.locator("#results")).toContainText("NEW BEST");

  // Enter restarts the run: progress clears, position returns to the
  // start (the relaunch moves it again right away, so wait for the
  // teleport instead of asserting a settled position), and the
  // recorded best is kept.
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    () => {
      const debug = window.__SOAP_DEBUG__!;
      return !debug.race().finished && debug.position()[2] < 1;
    },
    undefined,
    { timeout: 5_000 },
  );
  await expect(page.locator("#results")).toBeHidden();
  const restarted = await page.evaluate(() => window.__SOAP_DEBUG__!.race());
  expect(restarted.passed).toBe(0);
  expect(restarted.best).toBe(race.best);

  // The best time survives a reload.
  await page.reload();
  await gameReady(page);
  const afterReload = await page.evaluate(() => window.__SOAP_DEBUG__!.race());
  expect(afterReload.best).toBe(race.best);
  expect(afterReload.finished).toBe(false);
});

test("respawn after a checkpoint returns to that checkpoint, not the start", async ({
  page,
}) => {
  await gotoGame(page);

  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    {
      timeout: 15_000,
    },
  );

  await page.keyboard.press("KeyR");
  // cp-1's respawn point sits at z = 4 on the test track; catch the
  // teleport before the relaunch carries the soap onward.
  await page.waitForFunction(
    () => Math.abs(window.__SOAP_DEBUG__!.position()[2] - 4) < 0.5,
    undefined,
    { timeout: 5_000 },
  );
});

import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

test("the start launch drives the soap; A opens a turn; R respawns", async ({
  page,
}) => {
  await gotoGame(page);

  const start = await page.evaluate(() => window.__SOAP_DEBUG__!.position());

  // No input at all: the launch and auto-cruise carry the soap forward.
  await page.waitForFunction(
    (startZ) => window.__SOAP_DEBUG__!.position()[2] > startZ + 0.5,
    start[2],
    { timeout: 15_000 },
  );
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed()),
  ).toBeGreaterThan(0.3);

  // A steers: the path curves (a pure turn — no brake involved).
  await page.keyboard.down("KeyA");
  await page.waitForFunction(
    (startX) => Math.abs(window.__SOAP_DEBUG__!.position()[0] - startX) > 0.05,
    start[0],
    { timeout: 15_000 },
  );
  await page.keyboard.up("KeyA");

  // No checkpoint passed yet, so R returns to the start grid (and
  // relaunches — wait for the teleport itself, not a settled rest).
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.race().passed)).toBe(
    0,
  );
  await page.keyboard.press("KeyR");
  await page.waitForFunction(
    (startZ) => Math.abs(window.__SOAP_DEBUG__!.position()[2] - startZ) < 0.3,
    start[2],
    { timeout: 5_000 },
  );
});

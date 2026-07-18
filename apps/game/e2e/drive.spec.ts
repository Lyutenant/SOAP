import { expect, test } from "@playwright/test";

test("soap drives under throttle and respawns with R", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  const start = await page.evaluate(() => window.__SOAP_DEBUG__!.position());

  // Short burst: enough to move, not enough to reach the first checkpoint.
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1000);
  await page.keyboard.up("KeyW");

  const speed = await page.evaluate(() =>
    window.__SOAP_DEBUG__!.horizontalSpeed(),
  );
  const moved = await page.evaluate(() => window.__SOAP_DEBUG__!.position());
  expect(speed).toBeGreaterThan(0.3);
  expect(Math.abs(moved[2] - start[2])).toBeGreaterThan(0.1);

  // No checkpoint passed yet, so R returns to the start grid.
  await page.keyboard.press("KeyR");
  await page.waitForTimeout(500);

  const after = await page.evaluate(() => window.__SOAP_DEBUG__!.position());
  expect(Math.abs(after[0] - start[0])).toBeLessThan(0.2);
  expect(Math.abs(after[2] - start[2])).toBeLessThan(0.2);
});

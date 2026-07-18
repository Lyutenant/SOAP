import { expect, test } from "@playwright/test";

test("a full run crosses both checkpoints, records a time, and persists the best", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().finished,
    undefined,
    {
      timeout: 20_000,
    },
  );
  await page.keyboard.up("KeyW");

  const race = await page.evaluate(() => window.__SOAP_DEBUG__!.race());
  expect(race.passed).toBe(race.total);
  expect(race.elapsed).toBeGreaterThan(1);
  expect(race.best).not.toBeNull();

  // Enter restarts the run: progress clears, position returns to the start,
  // and the recorded best is kept.
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const restarted = await page.evaluate(() => window.__SOAP_DEBUG__!.race());
  expect(restarted.finished).toBe(false);
  expect(restarted.passed).toBe(0);
  expect(restarted.best).toBe(race.best);
  const position = await page.evaluate(() => window.__SOAP_DEBUG__!.position());
  expect(Math.abs(position[2])).toBeLessThan(0.2);

  // The best time survives a reload.
  await page.reload();
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  const afterReload = await page.evaluate(() => window.__SOAP_DEBUG__!.race());
  expect(afterReload.best).toBe(race.best);
  expect(afterReload.finished).toBe(false);
});

test("respawn after a checkpoint returns to that checkpoint, not the start", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    {
      timeout: 15_000,
    },
  );
  await page.keyboard.up("KeyW");

  await page.keyboard.press("KeyR");
  await page.waitForTimeout(500);
  const position = await page.evaluate(() => window.__SOAP_DEBUG__!.position());
  // cp-1's respawn point sits at z = 4 on the test track.
  expect(Math.abs(position[2] - 4)).toBeLessThan(0.5);
});

import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * bathroom-01 places a toothpaste dab and a wet patch on the straight line
 * from the start, so holding W crosses both surfaces and reaches cp-1
 * without steering. The boost check needs no tuning margin: 4.5 m/s is
 * unreachable with the unboosted speed cap of 4. Assertions read the
 * per-step stepStats accumulator, not wall-clock samples, and the test
 * gets the slow budget — see office.spec.ts for the frame-starvation
 * failure modes that motivated both.
 */
test("bathroom-01: surfaces change handling on the start straight", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=bathroom-01");

  // On the dish at the start grid: no declared surface underneath.
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.surface())).toBe(
    null,
  );

  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    { timeout: 60_000 },
  );
  await page.keyboard.up("KeyW");

  const stats = await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats());
  expect(stats.surfaces).toContain("toothpaste");
  expect(stats.surfaces).toContain("wet-porcelain");
  expect(stats.maxSpeed).toBeGreaterThan(4.5);
});

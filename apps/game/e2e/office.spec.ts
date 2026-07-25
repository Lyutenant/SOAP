import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * office-01 places the coffee spill on the straight line from the start,
 * so holding W crosses it and reaches cp-1 without steering. The boost
 * check needs no tuning margin: 4.5 m/s is unreachable with the
 * unboosted speed cap of 4. Assertions read the per-step stepStats
 * accumulator, not wall-clock samples: late in the suite the headless
 * browser stalls for whole seconds, long enough to hide the entire
 * spill crossing from setInterval-based sampling.
 */
test("office-01: the coffee spill boosts the start straight", async ({
  page,
}) => {
  // Runs late in the suite, where the headless browser is at its most
  // frame-starved: the ~6 game-second drive can stretch past the 30 s
  // default test budget in wall time.
  test.slow();
  await gotoGame(page, "/?track=office-01");

  // On the coaster at the start grid: no declared surface underneath.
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
  expect(stats.surfaces).toContain("coffee-spill");
  expect(stats.maxSpeed).toBeGreaterThan(4.5);
});

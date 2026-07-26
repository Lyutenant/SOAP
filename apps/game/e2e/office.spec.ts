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
  // frame-starved: dilation above 8x has been observed there, so the
  // ~7 game-second drive gets a budget to match.
  test.setTimeout(180_000);
  await gotoGame(page, "/?track=office-01");

  // On the coaster at the start grid: no declared surface underneath.
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.surface())).toBe(
    null,
  );

  // Do not throttle during the spawn settle: the known plan-004 quirk
  // (throttle mid-settle slides the soap backward) reproduces under
  // extreme frame starvation late in the suite. Wait for rest on the
  // coaster first — a game-state condition, immune to time dilation.
  await page.waitForFunction(
    () => {
      const debug = window.__SOAP_DEBUG__!;
      const y = debug.position()[1];
      return y > 1.75 && y < 1.78 && debug.horizontalSpeed() < 0.05;
    },
    undefined,
    { timeout: 30_000 },
  );
  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    { timeout: 120_000 },
  );
  await page.keyboard.up("KeyW");

  const stats = await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats());
  expect(stats.surfaces).toContain("coffee-spill");
  expect(stats.maxSpeed).toBeGreaterThan(4.5);
});

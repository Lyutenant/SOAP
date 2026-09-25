import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * office-01 places the coffee spill on the straight line from the start,
 * so the launch and auto-cruise cross it and reach cp-1 without
 * steering. The boost check needs no tuning margin: 6.5 m/s is
 * unreachable at the plain 5.5 m/s cruise speed, only the coffee-spill
 * acceleration pad pushes past it (to ~7.9 headless). Assertions read the per-step
 * stepStats accumulator, not wall-clock samples: late in the suite the
 * headless browser stalls for whole seconds, long enough to hide the
 * entire spill crossing from setInterval-based sampling.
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

  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    { timeout: 120_000 },
  );

  const stats = await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats());
  expect(stats.surfaces).toContain("coffee-spill");
  expect(stats.maxSpeed).toBeGreaterThan(6.5);
});

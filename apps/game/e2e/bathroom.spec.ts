import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * bathroom-01 places a toothpaste dab and a wet patch on the straight line
 * from the start, so the launch and auto-cruise cross both surfaces and
 * reach cp-1 without steering. The boost check needs no tuning margin:
 * 6.5 m/s is unreachable at the plain 5.5 m/s cruise speed, only the
 * toothpaste acceleration pad pushes past it (to ~7.9 headless). Assertions read the
 * per-step stepStats accumulator, not wall-clock samples, and the test
 * gets the slow budget — see office.spec.ts for the frame-starvation
 * failure modes that motivated both.
 */
test("bathroom-01: surfaces change handling on the start straight", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=bathroom-01");

  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    { timeout: 60_000 },
  );

  const stats = await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats());
  expect(stats.surfaces).toContain("toothpaste");
  expect(stats.surfaces).toContain("wet-porcelain");
  expect(stats.maxSpeed).toBeGreaterThan(6.5);
});

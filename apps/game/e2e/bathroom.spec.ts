import { expect, test } from "@playwright/test";

interface SurfaceLog {
  surfaces: string[];
  maxSpeed: number;
}

declare global {
  interface Window {
    __SURFACE_LOG__?: SurfaceLog;
  }
}

/**
 * bathroom-01 places a toothpaste dab and a wet patch on the straight line
 * from the start, so holding W crosses both surfaces and reaches cp-1
 * without steering. The boost check needs no tuning margin: 4.5 m/s is
 * unreachable with the unboosted speed cap of 4.
 */
test("bathroom-01: surfaces change handling on the start straight", async ({
  page,
}) => {
  await page.goto("/?track=bathroom-01");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  // On the dish at the start grid: no declared surface underneath.
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.surface())).toBe(
    null,
  );

  // Record surfaces and top speed from inside the page while driving.
  await page.evaluate(() => {
    const log: SurfaceLog = { surfaces: [], maxSpeed: 0 };
    window.__SURFACE_LOG__ = log;
    setInterval(() => {
      const surface = window.__SOAP_DEBUG__!.surface();
      if (surface !== null && !log.surfaces.includes(surface)) {
        log.surfaces.push(surface);
      }
      log.maxSpeed = Math.max(
        log.maxSpeed,
        window.__SOAP_DEBUG__!.horizontalSpeed(),
      );
    }, 30);
  });

  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.race().passed >= 1,
    undefined,
    { timeout: 20_000 },
  );
  await page.keyboard.up("KeyW");

  const log = await page.evaluate(() => window.__SURFACE_LOG__!);
  expect(log.surfaces).toContain("toothpaste");
  expect(log.surfaces).toContain("wet-porcelain");
  expect(log.maxSpeed).toBeGreaterThan(4.5);
});

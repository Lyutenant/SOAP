import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * Plan 008 prototype: ?model=b selects the consumable-soap controller.
 * Assertions read per-step stepStats (see office.spec.ts for why).
 */

test("model=b launches without throttle and braking wears the bar", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=bathroom-01&model=b");

  // The bar starts fresh (a few launch steps may already have run).
  const startMass = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  expect(startMass).not.toBeNull();
  expect(startMass!).toBeGreaterThan(0.9);

  // No input at all: the start launch alone carries the soap off the
  // dish and down the counter — Model A would sit still forever.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 6,
    undefined,
    { timeout: 30_000 },
  );

  // Grinding both brakes wears the bar down and slows the soap.
  const before = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  await page.keyboard.down("KeyS");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() < 1.5,
    undefined,
    { timeout: 30_000 },
  );
  await page.keyboard.up("KeyS");
  const after = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  expect(after!).toBeLessThan(before!);

  // Zero-mass fail state: wearing out (via the dev probe — grinding to
  // zero for real takes ~50 m) respawns at the last checkpoint (none
  // passed: the start) with a partial bar and a fresh launch.
  await page.evaluate(() => window.__SOAP_DEBUG__!.wearOut());
  await page.waitForFunction(
    () => {
      const mass = window.__SOAP_DEBUG__!.stepStats().mass;
      return (
        mass !== null &&
        mass > 0.2 &&
        mass < 0.36 &&
        window.__SOAP_DEBUG__!.position()[2] < 5
      );
    },
    undefined,
    { timeout: 30_000 },
  );
  // The respawn launch carries the soap forward again on its own.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 5,
    undefined,
    { timeout: 30_000 },
  );
});

test("model=b dev pickup restores the bar to full", async ({ page }) => {
  test.slow();
  await gotoGame(page, "/?track=test-flat&model=b");

  // The launch coasts the soap straight through the dev pickup at z=8,
  // where the restore clamps the bar back to full; it then wears again
  // over the last meter. Without the pickup, ~9 m of rolling wear
  // leaves ≈0.991; with it, ≥0.998 — 0.995 separates the two.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 9,
    undefined,
    { timeout: 30_000 },
  );
  const mass = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  expect(mass!).toBeGreaterThan(0.995);
});

test("model=b flag survives the menu round-trip", async ({ page }) => {
  await page.goto("/?model=b");
  await page.locator(".track-card", { hasText: "Test Flat" }).click();
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  expect(page.url()).toContain("model=b");
  const mass = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  expect(mass).not.toBeNull();
});

import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * The consumable-soap handling model, on by default (plan 010).
 * Assertions read per-step stepStats (see office.spec.ts for why).
 */

test("the launch drives without throttle and braking wears the bar", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=bathroom-01");

  // The bar starts fresh (a few launch steps may already have run).
  const startMass = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  expect(startMass).toBeGreaterThan(0.9);

  // No input at all: the start launch alone carries the soap off the
  // dish and down the counter.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 6,
    undefined,
    { timeout: 30_000 },
  );

  // A held brake (S) grinds the bar down and slows the soap — braking
  // is the only thing that wears it.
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
  expect(after).toBeLessThan(before);

  // Zero-mass fail state: wearing out (via the dev probe — grinding to
  // zero for real takes ~50 m) respawns at the last checkpoint (none
  // passed: the start) with a partial bar and a fresh launch. The
  // synthetic W keydown lands in the same JS task, so the next fixed
  // step sees the respawn AND a boost press while the relaunch is
  // still pending — the gate must ignore it and keep the charge
  // (spending it there would be wiped by the launch's velocity write).
  await page.evaluate(() => {
    window.__SOAP_DEBUG__!.wearOut();
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
  });
  await page.waitForFunction(
    () => {
      const mass = window.__SOAP_DEBUG__!.stepStats().mass;
      return (
        mass > 0.2 && mass < 0.36 && window.__SOAP_DEBUG__!.position()[2] < 5
      );
    },
    undefined,
    { timeout: 30_000 },
  );
  await page.evaluate(() =>
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" })),
  );
  // The press inside the launch-pending window was ignored: the
  // respawn's refilled charges are intact.
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(2);
  // The respawn launch carries the soap forward again on its own.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 5,
    undefined,
    { timeout: 30_000 },
  );
});

test("pickups grant boost charges and W spends one as a burst", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=test-flat");

  // The launch coasts the soap straight through the dev pickup at z=5
  // (momentum is preserved on the neutral floor): 2 starting charges
  // become 3.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 6,
    undefined,
    { timeout: 30_000 },
  );
  // Cruise-holding regression (also pins that Havok contact friction
  // stays neutral): launch speed equals the emergent top speed, so
  // after 6 m of coasting the 5.5 m/s is intact.
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed()),
  ).toBeGreaterThan(5.1);
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(3);

  // W is the boost button: an instant burst (~+3.5 on ~5.5 coasting;
  // test-flat has no pads, so only the burst passes 7.5) and one
  // charge consumed.
  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() > 7.5,
    undefined,
    { timeout: 10_000 },
  );
  await page.keyboard.up("KeyW");
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(2);
});

test("charge economy: holding spends once, exhausts, then no-ops", async ({
  page,
}) => {
  test.slow();
  // Bathroom's long counter leaves room for the whole choreography.
  await gotoGame(page, "/?track=bathroom-01");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 6,
    undefined,
    { timeout: 30_000 },
  );
  const charges = () =>
    page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges);
  expect(await charges()).toBe(2);
  await expect(page.locator("#hud-boost")).toHaveAttribute("data-charges", "2");

  // Holding the button spends exactly one charge, not one per step.
  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.stepStats().charges === 1,
    undefined,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(400);
  expect(await charges()).toBe(1);
  await page.keyboard.up("KeyW");

  // Second press exhausts; a third is a no-op at zero.
  await page.keyboard.press("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.stepStats().charges === 0,
    undefined,
    { timeout: 10_000 },
  );
  await expect(page.locator("#hud-boost")).toHaveAttribute("data-charges", "0");
  await page.keyboard.press("KeyW");
  await page.waitForTimeout(400);
  expect(await charges()).toBe(0);
  await expect(page.locator("#hud-boost")).toHaveAttribute("data-charges", "0");
});

test("full brake floors the speed; release auto-recovers to cruise", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=test-flat");

  // The cruise acceleration is always on, so a held brake settles at a
  // floor speed instead of stopping — the soap cannot strand on open
  // ground (stall death is wall-pin-only; isStalledStep keeps unit
  // coverage).
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 0.5,
    undefined,
    { timeout: 30_000 },
  );
  await page.keyboard.down("KeyS");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() < 1.2,
    undefined,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(1_500);
  const floored = await page.evaluate(() =>
    window.__SOAP_DEBUG__!.horizontalSpeed(),
  );
  expect(floored).toBeGreaterThan(0.3);
  expect(floored).toBeLessThan(1.5);
  await page.keyboard.up("KeyS");

  // Release: cruise recovers with no input at all.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() > 3,
    undefined,
    { timeout: 30_000 },
  );
});

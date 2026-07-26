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
        mass !== null &&
        mass > 0.2 &&
        mass < 0.36 &&
        window.__SOAP_DEBUG__!.position()[2] < 5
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

test("model=b pickups grant boost charges and W spends one as a burst", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=test-flat&model=b");

  // The launch coasts the soap straight through the dev pickup at z=5
  // (momentum is preserved on the neutral floor): 2 starting charges
  // become 3.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 6,
    undefined,
    { timeout: 30_000 },
  );
  // Momentum-preservation regression (Havok contact friction must be
  // neutral under Model B): after 6 m of coasting the 4 m/s launch
  // speed is essentially intact.
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed()),
  ).toBeGreaterThan(3.7);
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(3);

  // W is the boost button: an instant burst (~+2.5 on ~4 coasting)
  // and one charge consumed.
  await page.keyboard.down("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() > 5.5,
    undefined,
    { timeout: 10_000 },
  );
  await page.keyboard.up("KeyW");
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(2);
});

test("model=b charge economy: holding spends once, exhausts, then no-ops", async ({
  page,
}) => {
  test.slow();
  // Bathroom's long counter leaves room for the whole choreography.
  await gotoGame(page, "/?track=bathroom-01&model=b");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 6,
    undefined,
    { timeout: 30_000 },
  );
  const charges = () =>
    page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges);
  expect(await charges()).toBe(2);
  await expect(page.locator("#hud")).toContainText("Boost×2");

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
  await expect(page.locator("#hud")).toContainText("Boost×0");
  await page.keyboard.press("KeyW");
  await page.waitForTimeout(400);
  expect(await charges()).toBe(0);
  await expect(page.locator("#hud")).toContainText("Boost×0");
});

test("model=b sustained stop is death: respawn and relaunch", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?track=test-flat&model=b");

  // Brake the launch down to a crawl and release. With charges in
  // hand this is NOT death (round 3): the game must sit still and let
  // the player burst out.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 0.5,
    undefined,
    { timeout: 30_000 },
  );
  await page.keyboard.down("KeyS");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() < 0.15,
    undefined,
    { timeout: 30_000 },
  );
  await page.keyboard.up("KeyS");
  await page.waitForTimeout(2_500);
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed()),
  ).toBeLessThan(0.5);

  // The boost rescue: a burst from standstill gets the soap moving.
  await page.keyboard.press("KeyW");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() > 2,
    undefined,
    { timeout: 10_000 },
  );

  // Exhaust the remaining charges in local burst-then-stop cycles
  // (bursting them away while rolling could carry the soap off the
  // short strip, and the fall respawn would refill charges). Once the
  // soap is stopped with nothing left, this IS death: the respawn
  // relaunches with no input (at whichever checkpoint is last; the
  // assertion is location-agnostic).
  await page.keyboard.down("KeyS");
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() < 0.15,
    undefined,
    { timeout: 30_000 },
  );
  await page.keyboard.up("KeyS");
  while (
    ((await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges)) ??
      0) > 0
  ) {
    await page.keyboard.press("KeyW");
    await page.waitForTimeout(200);
    await page.keyboard.down("KeyS");
    await page.waitForFunction(
      () => window.__SOAP_DEBUG__!.horizontalSpeed() < 0.15,
      undefined,
      { timeout: 30_000 },
    );
    await page.keyboard.up("KeyS");
  }
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() > 3,
    undefined,
    { timeout: 30_000 },
  );
});

test("the menu toggle turns model=b on and it survives the round-trip", async ({
  page,
}) => {
  // Bare URL: toggle off. Checking it flips the flag without any
  // hand-typed query string, and the cards carry it into the game.
  await page.goto("/");
  const toggle = page.locator("#model-b-toggle");
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  expect(page.url()).toContain("model=b");

  await page.locator(".track-card", { hasText: "Test Flat" }).click();
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  expect(page.url()).toContain("model=b");
  const mass = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().mass,
  );
  expect(mass).not.toBeNull();

  // Back to the menu: the toggle reflects the still-active flag, and
  // unchecking it returns the cards to Model A links.
  await page.locator("#ctl-menu").click();
  await expect(page.locator("#model-b-toggle")).toBeChecked();
  await page.locator("#model-b-toggle").uncheck();
  const cardHref = await page
    .locator(".track-card", { hasText: "Test Flat" })
    .getAttribute("href");
  expect(cardHref).not.toContain("model=b");
});

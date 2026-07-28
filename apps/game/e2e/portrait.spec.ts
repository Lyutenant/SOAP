import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * Plan 009 prototype: ?layout=portrait disables the plan-006 rotation,
 * swaps the corner buttons for two brake/steer halves plus a boost
 * button, and implies Model B (assertions read per-step stepStats).
 */

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const touch = { pointerType: "touch", isPrimary: true, bubbles: true };

test("layout=portrait renders un-rotated with the one-hand zones", async ({
  page,
}) => {
  await gotoGame(page, "/?touch=1&layout=portrait&track=test-flat");

  // No auto-landscape rotation: the canvas fills the portrait viewport.
  expect(
    await page.evaluate(
      () => getComputedStyle(document.getElementById("game-root")!).transform,
    ),
  ).toBe("none");
  expect(
    await page.evaluate(() => {
      const canvas = document.getElementById("game-canvas")!;
      return { width: canvas.clientWidth, height: canvas.clientHeight };
    }),
  ).toEqual({ width: 390, height: 844 });

  // One-hand layout: analog pad and boost in, corner buttons out, the
  // meta controls still reachable top-right.
  await expect(page.locator("#analog-pad")).toBeVisible();
  await expect(page.locator("#ctl-boost")).toBeVisible();
  await expect(page.locator("#ctl-respawn")).toBeVisible();
  for (const hidden of ["#ctl-left", "#ctl-right", "#ctl-throttle"]) {
    await expect(page.locator(hidden)).toBeHidden();
  }
  await expect(page.locator("#ctl-brake")).toBeHidden();

  // The layout implies Model B: the mass probe is live.
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().mass),
  ).not.toBeNull();
});

test("one thumb drives: pad edge steers, pad bottom brakes, boost bursts, respawn recovers", async ({
  page,
}) => {
  test.slow();
  await gotoGame(page, "/?touch=1&layout=portrait&track=test-flat");

  const pad = page.locator("#analog-pad");
  const box = await pad.boundingBox();
  expect(box).not.toBeNull();
  const at = (xNorm: number, yNorm: number) => ({
    clientX: box!.x + box!.width * xNorm,
    clientY: box!.y + box!.height * yNorm,
  });

  // Model B's start launch moves the soap with no input at all.
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.position()[2] > 0.5,
    undefined,
    { timeout: 30_000 },
  );
  const start = await page.evaluate(() => window.__SOAP_DEBUG__!.position());

  // Center-top is the neutral dead zone: holding it changes nothing —
  // the soap keeps cruising — and the thumb dot appears while held.
  await pad.dispatchEvent("pointerdown", {
    ...touch,
    pointerId: 1,
    ...at(0.5, 0.06),
  });
  await expect(page.locator("#pad-dot")).toBeVisible();
  await page.waitForTimeout(700);
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed()),
  ).toBeGreaterThan(3.5);
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 1 });
  await expect(page.locator("#pad-dot")).toBeHidden();

  // Left edge, above the brake band = full left steer: the path yaws
  // and the pad's live feedback reflects the commanded force.
  await pad.dispatchEvent("pointerdown", {
    ...touch,
    pointerId: 2,
    ...at(0.03, 0.1),
  });
  expect(
    await page.evaluate(() =>
      Number(
        document
          .getElementById("analog-pad")!
          .style.getPropertyValue("--steer"),
      ),
    ),
  ).toBeLessThan(-0.9);
  await page.waitForFunction(
    (startX) => Math.abs(window.__SOAP_DEBUG__!.position()[0] - startX) > 0.05,
    start[0],
    { timeout: 30_000 },
  );
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 2 });

  // Bottom center = hard straight brake: speed drops toward the
  // round-5 floor (~0.8 m/s) — a held brake slows but never strands.
  await pad.dispatchEvent("pointerdown", {
    ...touch,
    pointerId: 3,
    ...at(0.5, 0.95),
  });
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() < 1.5,
    undefined,
    { timeout: 30_000 },
  );
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 3 });

  // The boost button spends exactly one charge as a burst. (Charges are
  // read, not assumed: the launch path may or may not have crossed the
  // dev pickup depending on how far the yaw carried the soap.)
  const chargesBefore = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().charges,
  );
  expect(chargesBefore).toBeGreaterThan(0);
  const speedBefore = await page.evaluate(() =>
    window.__SOAP_DEBUG__!.horizontalSpeed(),
  );
  await page
    .locator("#ctl-boost")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 4 });
  await page.waitForFunction(
    (before) => window.__SOAP_DEBUG__!.horizontalSpeed() > before + 1.5,
    speedBefore,
    { timeout: 10_000 },
  );
  await page
    .locator("#ctl-boost")
    .dispatchEvent("pointerup", { ...touch, pointerId: 4 });
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(chargesBefore! - 1);

  // Respawn stays reachable top-right; Model B teleports back to the
  // last checkpoint (start or the z=4 gate, depending on how far the
  // run got) and relaunches, so assert a clear jump backward instead
  // of a fixed target.
  const zBefore = await page.evaluate(
    () => window.__SOAP_DEBUG__!.position()[2],
  );
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 5 });
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerup", { ...touch, pointerId: 5 });
  await page.waitForFunction(
    (z) => window.__SOAP_DEBUG__!.position()[2] < z - 2,
    zBefore,
    { timeout: 5_000 },
  );
});

test("the menu toggle turns layout=portrait on and it implies Model B", async ({
  page,
}) => {
  await page.goto("/");
  const toggle = page.locator("#portrait-toggle");
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  expect(page.url()).toContain("layout=portrait");

  await page.locator(".track-card", { hasText: "Test Flat" }).click();
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  expect(page.url()).toContain("layout=portrait");
  // Model B implied with the Model B toggle untouched.
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().mass),
  ).not.toBeNull();

  // Back to the menu: the toggle reflects the still-active flag.
  await page.locator("#ctl-menu").click();
  await expect(page.locator("#portrait-toggle")).toBeChecked();
  await page.locator("#portrait-toggle").uncheck();
  const cardHref = await page
    .locator(".track-card", { hasText: "Test Flat" })
    .getAttribute("href");
  expect(cardHref).not.toContain("layout=portrait");
});

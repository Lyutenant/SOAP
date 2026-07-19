import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

const touch = { pointerType: "touch", isPrimary: true, bubbles: true };

test("touch controls drive, steer, and respawn the soap", async ({ page }) => {
  await page.goto("/?touch=1");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  await expect(page.locator("#ctl-throttle")).toBeVisible();
  await expect(page.locator("#ctl-left")).toBeVisible();
  const start = await page.evaluate(() => window.__SOAP_DEBUG__!.position());

  // Simultaneous throttle + steer on two pointers. Short enough that the
  // soap cannot reach the first checkpoint gate at z = 4.
  await page
    .locator("#ctl-throttle")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 1 });
  await page
    .locator("#ctl-right")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 2, isPrimary: false });
  await page.waitForTimeout(1000);
  await page
    .locator("#ctl-throttle")
    .dispatchEvent("pointerup", { ...touch, pointerId: 1 });
  await page
    .locator("#ctl-right")
    .dispatchEvent("pointerup", { ...touch, pointerId: 2, isPrimary: false });

  const speed = await page.evaluate(() =>
    window.__SOAP_DEBUG__!.horizontalSpeed(),
  );
  const moved = await page.evaluate(() => window.__SOAP_DEBUG__!.position());
  expect(speed).toBeGreaterThan(0.3);
  expect(Math.abs(moved[2] - start[2])).toBeGreaterThan(0.1);
  // Steering curved the path sideways.
  expect(Math.abs(moved[0] - start[0])).toBeGreaterThan(0.01);

  // Touch respawn returns to the start (no checkpoint passed).
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 3 });
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerup", { ...touch, pointerId: 3 });
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => window.__SOAP_DEBUG__!.position());
  expect(Math.abs(after[2] - start[2])).toBeLessThan(0.2);
});

test("portrait shows the rotate overlay, landscape hides it", async ({
  page,
}) => {
  await page.goto("/?touch=1");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#rotate-overlay")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("#rotate-overlay")).toBeHidden();
});

test("hiding the page pauses the race timer; returning resumes it", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });

  // Start the timer.
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(700);
  await page.keyboard.up("KeyW");

  const setVisibility = (state: "hidden" | "visible") =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", {
        get: () => value,
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);

  await setVisibility("hidden");
  const frozen = await page.evaluate(
    () => window.__SOAP_DEBUG__!.race().elapsed,
  );
  await page.waitForTimeout(1000);
  const stillFrozen = await page.evaluate(
    () => window.__SOAP_DEBUG__!.race().elapsed,
  );
  expect(stillFrozen - frozen).toBeLessThan(0.2);

  await setVisibility("visible");
  const wallStart = Date.now();
  await page.waitForTimeout(600);
  const resumed = await page.evaluate(
    () => window.__SOAP_DEBUG__!.race().elapsed,
  );
  const wallSeconds = (Date.now() - wallStart) / 1000;
  // The timer resumes...
  expect(resumed).toBeGreaterThan(stillFrozen + 0.2);
  // ...but must not replay the hidden period: simulated time may not exceed
  // wall time since resume by more than a small tolerance.
  expect(resumed - stillFrozen).toBeLessThan(wallSeconds + 0.3);
});

test("pinch and double-tap zoom gestures are cancelled", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  // dispatchEvent returns false when a listener called preventDefault.
  const results = await page.evaluate(() => ({
    gestureStart: !document.dispatchEvent(
      new Event("gesturestart", { cancelable: true }),
    ),
    gestureChange: !document.dispatchEvent(
      new Event("gesturechange", { cancelable: true }),
    ),
    doubleClick: !document.dispatchEvent(
      new MouseEvent("dblclick", { cancelable: true, bubbles: true }),
    ),
  }));
  expect(results).toEqual({
    gestureStart: true,
    gestureChange: true,
    doubleClick: true,
  });
});

test("?debug=1 shows the performance overlay", async ({ page }) => {
  await page.goto("/?debug=1");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  await expect(page.locator("#debug-overlay")).toContainText("FPS", {
    timeout: 5_000,
  });
  // The numbers must be real: a rendered frame always issues draw calls.
  await expect(page.locator("#debug-overlay")).toContainText(
    /draw calls [1-9]/,
    {
      timeout: 5_000,
    },
  );

  await page.goto("/");
  await page.waitForFunction(() => window.__SOAP_READY__ === true, undefined, {
    timeout: 30_000,
  });
  await expect(page.locator("#debug-overlay")).toBeHidden();
});

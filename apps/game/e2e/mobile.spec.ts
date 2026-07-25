import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

const touch = { pointerType: "touch", isPrimary: true, bubbles: true };

test("touch controls drive, steer, and respawn the soap", async ({ page }) => {
  await gotoGame(page, "/?touch=1&track=test-flat");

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

  // Touch respawn returns to the start: confirm no checkpoint was passed,
  // then wait for the teleport itself instead of a tuned sleep.
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.race().passed)).toBe(
    0,
  );
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 3 });
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerup", { ...touch, pointerId: 3 });
  await page.waitForFunction(
    (startZ) => Math.abs(window.__SOAP_DEBUG__!.position()[2] - startZ) < 0.2,
    start[2],
    { timeout: 5_000 },
  );
});

test("portrait rotates the game and touch driving still works", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoGame(page, "/?touch=1&track=test-flat");

  const rootTransform = () =>
    page.evaluate(
      () => getComputedStyle(document.getElementById("game-root")!).transform,
    );
  expect(await rootTransform()).not.toBe("none");

  // The canvas keeps its landscape-shaped drawing size while rotated.
  const canvasSize = () =>
    page.evaluate(() => {
      const canvas = document.getElementById("game-canvas")!;
      return { width: canvas.clientWidth, height: canvas.clientHeight };
    });
  expect(await canvasSize()).toEqual({ width: 844, height: 390 });

  // Real hit-testing through the transform: press the throttle at its
  // on-screen (rotated) position instead of dispatching synthetic
  // events straight at the element.
  const throttleBox = await page.locator("#ctl-throttle").boundingBox();
  expect(throttleBox).not.toBeNull();
  // The rotated control must actually be on the portrait screen.
  expect(throttleBox!.x).toBeGreaterThanOrEqual(0);
  expect(throttleBox!.y).toBeGreaterThanOrEqual(0);
  expect(throttleBox!.x + throttleBox!.width).toBeLessThanOrEqual(390);
  expect(throttleBox!.y + throttleBox!.height).toBeLessThanOrEqual(844);

  await page.mouse.move(
    throttleBox!.x + throttleBox!.width / 2,
    throttleBox!.y + throttleBox!.height / 2,
  );
  await page.mouse.down();
  await page.waitForFunction(
    () => window.__SOAP_DEBUG__!.horizontalSpeed() > 0.3,
    undefined,
    { timeout: 5_000 },
  );
  await page.mouse.up();

  // Back to landscape: the rotation is gone and play continues.
  await page.setViewportSize({ width: 844, height: 390 });
  expect(await rootTransform()).toBe("none");
  expect(await canvasSize()).toEqual({ width: 844, height: 390 });
});

test("hiding the page pauses the race timer; returning resumes it", async ({
  page,
}) => {
  await gotoGame(page);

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
  await gotoGame(page);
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
  await gotoGame(page, "/?debug=1&track=test-flat");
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

  await gotoGame(page);
  await expect(page.locator("#debug-overlay")).toBeHidden();
});

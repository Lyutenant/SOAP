import { expect, test } from "@playwright/test";
import { gotoGame } from "./helpers";

/**
 * The portrait one-hand layout is the game (plan 010): un-rotated
 * portrait frame, analog thumb pad, boost button. Assertions read
 * per-step stepStats where short-lived states could hide in stalled
 * frames.
 */

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const touch = { pointerType: "touch", isPrimary: true, bubbles: true };

test("portrait fills the viewport un-rotated with the one-hand controls", async ({
  page,
}) => {
  await gotoGame(page, "/?touch=1&track=test-flat");

  // No rotation transform: the canvas fills the portrait viewport.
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

  // One-hand layout: analog pad and boost, meta controls top-right.
  await expect(page.locator("#analog-pad")).toBeVisible();
  await expect(page.locator("#ctl-boost")).toBeVisible();
  await expect(page.locator("#ctl-respawn")).toBeVisible();
  await expect(page.locator("#ctl-restart")).toBeVisible();
});

test("a landscape phone gets the rotate-to-portrait hint; portrait clears it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await gotoGame(page, "/?touch=1&track=test-flat");

  // Guidance only: dimmed hint, but the game is never blocked — the
  // canvas still fills the viewport and the run keeps going.
  await expect(page.locator("#rotate-overlay")).toBeVisible();
  await expect(page.locator("#rotate-overlay")).toContainText(
    "Rotate to portrait",
  );
  expect(
    await page.evaluate(
      () => getComputedStyle(document.getElementById("game-root")!).transform,
    ),
  ).toBe("none");

  // Rotating to portrait clears the hint with no reload.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#rotate-overlay")).toBeHidden();
});

test("one thumb drives: pad edge steers, pad bottom brakes, boost bursts, respawn recovers", async ({
  page,
}) => {
  test.slow();
  // Keep the duration of each press independent of GPU speed. Even a
  // single long frame between a touch and a read can miss the checkpoint.
  const startTime = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: new Date(startTime) });
  await gotoGame(page, "/?touch=1&track=test-flat");
  await page.clock.pauseAt(new Date(startTime + 60_000));
  await page.keyboard.press("Enter");
  await page.clock.fastForward(32);
  const position = () => page.evaluate(() => window.__SOAP_DEBUG__!.position());
  const speed = () =>
    page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed());
  const advanceUntil = async (condition: () => Promise<boolean>) => {
    for (let tick = 0; tick < 60; tick++) {
      await page.clock.fastForward(50);
      if (await condition()) return;
    }
    throw new Error(
      `No match after three seconds of driving at ${await position()}`,
    );
  };

  const pad = page.locator("#analog-pad");
  const box = await pad.boundingBox();
  expect(box).not.toBeNull();
  const at = (xNorm: number, yNorm: number) => ({
    clientX: box!.x + box!.width * xNorm,
    clientY: box!.y + box!.height * yNorm,
  });

  // The start launch moves the soap with no input at all.
  await advanceUntil(async () => (await position())[2] > 0.5);
  const start = await position();

  // Center-top is the neutral dead zone: holding it changes nothing —
  // the soap keeps cruising — and the thumb dot appears while held.
  await pad.dispatchEvent("pointerdown", {
    ...touch,
    pointerId: 1,
    ...at(0.5, 0.06),
  });
  await expect(page.locator("#pad-dot")).toBeVisible();
  for (let tick = 0; tick < 14; tick++) await page.clock.fastForward(50);
  expect(await speed()).toBeGreaterThan(3.5);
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
  await advanceUntil(
    async () => Math.abs((await position())[0] - start[0]) > 0.05,
  );
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 2 });

  // Bottom center = hard straight brake: speed drops toward the brake
  // floor (~0.8 m/s) — a held brake slows but never strands.
  await pad.dispatchEvent("pointerdown", {
    ...touch,
    pointerId: 3,
    ...at(0.5, 0.95),
  });
  await advanceUntil(async () => (await speed()) < 1.5);
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 3 });

  // The boost button spends exactly one charge as a burst. (Charges are
  // read, not assumed: the launch path may or may not have crossed the
  // dev pickup depending on how far the yaw carried the soap.)
  const chargesBefore = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().charges,
  );
  expect(chargesBefore).toBeGreaterThan(0);
  const speedBefore = await speed();
  await page
    .locator("#ctl-boost")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 4 });
  await advanceUntil(async () => (await speed()) > speedBefore + 1.5);
  await page
    .locator("#ctl-boost")
    .dispatchEvent("pointerup", { ...touch, pointerId: 4 });
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.stepStats().charges),
  ).toBe(chargesBefore - 1);

  // Let the soap clear the z=4 checkpoint before requesting the reset.
  // A boost can cross it just before the tap, so the distance back to the
  // checkpoint at that instant is otherwise unpredictable.
  await advanceUntil(async () => (await position())[2] > 6.5);
  expect(await page.evaluate(() => window.__SOAP_DEBUG__!.race().passed)).toBe(
    1,
  );
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 5 });
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerup", { ...touch, pointerId: 5 });
  await page.clock.fastForward(34);
  expect((await position())[2]).toBeCloseTo(4, 1);
});

test("hiding the page pauses the race timer; returning resumes it", async ({
  page,
}) => {
  await gotoGame(page);

  // The timer runs from the start launch; let it accumulate.
  await page.waitForTimeout(700);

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

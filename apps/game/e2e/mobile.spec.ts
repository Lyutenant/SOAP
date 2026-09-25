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
  await gotoGame(page, "/?touch=1&track=test-flat");

  const pad = page.locator("#analog-pad");
  const box = await pad.boundingBox();
  expect(box).not.toBeNull();
  const at = (xNorm: number, yNorm: number) => ({
    clientX: box!.x + box!.width * xNorm,
    clientY: box!.y + box!.height * yNorm,
  });

  // The start launch moves the soap with no input at all.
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
  // Short hold: at 5.5 m/s the practice strip's far wall comes fast.
  await page.waitForTimeout(400);
  expect(
    await page.evaluate(() => window.__SOAP_DEBUG__!.horizontalSpeed()),
  ).toBeGreaterThan(4.5);
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 1 });
  await expect(page.locator("#pad-dot")).toBeHidden();

  // Left edge, in the top glide band = full left steer and no brake:
  // steering and braking are separate axes. The path yaws and the
  // pad's live feedback reflects the commanded forces.
  await pad.dispatchEvent("pointerdown", {
    ...touch,
    pointerId: 2,
    ...at(0.01, 0.08),
  });
  const padForce = (name: string) =>
    page.evaluate(
      (property) =>
        Number(
          document
            .getElementById("analog-pad")!
            .style.getPropertyValue(property),
        ),
      name,
    );
  expect(await padForce("--steer")).toBeLessThan(-0.9);
  expect(await padForce("--brake")).toBe(0);
  await page.waitForFunction(
    (startX) => Math.abs(window.__SOAP_DEBUG__!.position()[0] - startX) > 0.05,
    start[0],
    { timeout: 30_000 },
  );
  await pad.dispatchEvent("pointerup", { ...touch, pointerId: 2 });

  // Bottom center = hard straight brake: speed drops toward the brake
  // floor (~1 m/s) — a held brake slows but never strands.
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
  ).toBe(chargesBefore - 1);

  // Respawn stays reachable top-right and fires a manual respawn to the
  // last passed checkpoint (which one depends on how far the run got,
  // so count the respawn instead of asserting a position jump).
  const respawnsBefore = await page.evaluate(
    () => window.__SOAP_DEBUG__!.stepStats().manualRespawns,
  );
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerdown", { ...touch, pointerId: 5 });
  await page
    .locator("#ctl-respawn")
    .dispatchEvent("pointerup", { ...touch, pointerId: 5 });
  await page.waitForFunction(
    (before) => window.__SOAP_DEBUG__!.stepStats().manualRespawns > before,
    respawnsBefore,
    { timeout: 5_000 },
  );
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

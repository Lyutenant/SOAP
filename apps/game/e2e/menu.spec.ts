import { expect, test } from "@playwright/test";
import { gameReady } from "./helpers";

test("bare URL opens the title; Play lists the tracks", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#title-screen")).toBeVisible();
  await expect(page.locator("#title-screen")).toContainText("SOAP");
  await expect(page.locator("#game-canvas")).toBeHidden();

  await page.locator("#title-play").click();
  await expect(page.locator(".track-card")).toHaveCount(5);
  await expect(page.locator("#title-screen")).toBeHidden();
  expect(page.url()).toContain("#tracks");

  // The back button returns to the title.
  await page.getByRole("button", { name: "Back to title" }).click();
  await expect(page.locator("#title-screen")).toBeVisible();
});

test("the track list shows every track; tapping a card starts that track", async ({
  page,
}) => {
  await page.goto("/#tracks");

  const cards = page.locator(".track-card");
  await expect(cards).toHaveCount(5);
  await expect(cards.first()).toContainText("Sink Run");
  await expect(cards.nth(1)).toContainText("Countertop Grand Prix");
  await expect(page.locator("#game-canvas")).toBeHidden();

  await page.locator(".track-card", { hasText: "Practice Strip" }).click();
  await gameReady(page);
  expect(page.url()).toContain("track=test-flat");
});

test("the tracks button returns from the game to the menu", async ({
  page,
}) => {
  await page.goto("/?track=test-flat");
  await gameReady(page);

  await page.locator("#ctl-menu").click();
  await expect(page.locator(".track-card")).toHaveCount(5);
  expect(page.url()).not.toContain("track=");
});

test("query flags like debug=1 survive the menu round-trip", async ({
  page,
}) => {
  await page.goto("/?debug=1#tracks");
  await page.locator(".track-card", { hasText: "Practice Strip" }).click();
  await gameReady(page);
  expect(page.url()).toContain("debug=1");
  // A menu-started track waits under the tap-to-start gate (frozen
  // frame, so the overlay's FPS readout needs the race running).
  await page.locator("#start-gate").click();
  await expect(page.locator("#debug-overlay")).toContainText("FPS");

  await page.locator("#ctl-menu").click();
  await expect(page.locator(".track-card")).toHaveCount(5);
  expect(page.url()).toContain("debug=1");
  expect(page.url()).not.toContain("track=");
});

test("the skin picker persists the chosen unlocked soap", async ({ page }) => {
  await page.goto("/#tracks");
  const swatches = page.locator(".skin-swatch");
  await expect(swatches).toHaveCount(6);
  // Mint and rose are always unlocked; the rest need medals.
  await expect(page.locator(".skin-swatch.locked")).toHaveCount(4);
  await page.locator('.skin-swatch[data-skin="rose"]').click();
  await expect(page.locator('.skin-swatch[data-skin="rose"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator('.skin-swatch[data-skin="gold"]').click();
  await expect(page.locator(".skin-caption")).toContainText("gold medal");

  await page.reload();
  await expect(page.locator('.skin-swatch[data-skin="rose"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("a deep link skips the menu", async ({ page }) => {
  await page.goto("/?track=test-flat");
  await gameReady(page);
  await expect(page.locator("#track-menu")).toBeHidden();
});

test("a broken track index fails closed with a readable error", async ({
  page,
}) => {
  await page.route("**/index.json", (route) =>
    route.fulfill({ status: 500, body: "boom" }),
  );
  await page.goto("/#tracks");
  await expect(page.locator(".menu-error")).toContainText(
    "Track list failed to load",
  );
  await expect(page.locator(".track-card")).toHaveCount(0);
});

const BAD_INDEX_BODIES: Record<string, string> = {
  "malformed JSON": "not json {",
  "path-traversal id": '["../secret"]',
  "duplicate ids": '["test-flat", "test-flat"]',
  "empty index": "[]",
};

for (const [label, body] of Object.entries(BAD_INDEX_BODIES)) {
  test(`an index with ${label} fails closed`, async ({ page }) => {
    await page.route("**/index.json", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body }),
    );
    await page.goto("/#tracks");
    await expect(page.locator(".menu-error")).toContainText(
      "Track list failed to load",
    );
    await expect(page.locator(".track-card")).toHaveCount(0);
  });
}

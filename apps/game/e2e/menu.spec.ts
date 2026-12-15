import { expect, test } from "@playwright/test";
import { gameReady } from "./helpers";

test("track lab lists the tracks; tapping a card starts that track", async ({
  page,
}) => {
  await page.goto("/?lab=1");

  const cards = page.locator(".track-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toContainText("Sink Run");
  await expect(cards.nth(1)).toContainText("Desk Dash");
  await expect(page.locator("#game-canvas")).toBeHidden();

  await page.locator(".track-card", { hasText: "Test Flat" }).click();
  await gameReady(page);
  expect(page.url()).toContain("track=test-flat");
});

test("the tracks button returns from the game to the menu", async ({
  page,
}) => {
  await page.goto("/?track=test-flat");
  await gameReady(page);

  await page.locator("#ctl-menu").click();
  await expect(page.locator(".track-card")).toHaveCount(3);
  expect(page.url()).not.toContain("track=");
});

test("query flags like debug=1 survive the menu round-trip", async ({
  page,
}) => {
  await page.goto("/?lab=1&debug=1");
  await page.locator(".track-card", { hasText: "Test Flat" }).click();
  await gameReady(page);
  expect(page.url()).toContain("debug=1");
  await expect(page.locator("#debug-overlay")).toContainText("FPS");

  await page.locator("#ctl-menu").click();
  await expect(page.locator(".track-card")).toHaveCount(3);
  expect(page.url()).toContain("debug=1");
  expect(page.url()).not.toContain("track=");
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
  await page.goto("/?lab=1");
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
    await page.goto("/?lab=1");
    await expect(page.locator(".menu-error")).toContainText(
      "Track list failed to load",
    );
    await expect(page.locator(".track-card")).toHaveCount(0);
  });
}

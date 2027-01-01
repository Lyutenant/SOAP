import { test, expect, type Page } from "@playwright/test";
import type { Circuit } from "@soap/track-schema";

// Exercise the public menu and real input events. The debug probe only
// reads state, and cannot set a lap time or take control of a racer.
test.use({ viewport: { width: 960, height: 600 } });
test.setTimeout(180_000);
const command = (page: Page, name: string) =>
  page.locator(`[data-action="${name}"]`).first();
/** The menu has a whole room behind it, which takes long to light without a
 * graphics card. */
const menu = (page: Page) =>
  expect(page.locator(".mode")).toHaveCount(4, { timeout: 90_000 });
declare global {
  interface Window {
    said: string[];
  }
}
/** The last message that the game showed in passing. On a slow machine it can
 * be gone before the test looks, so the page writes them all down. */
const said = (page: Page) =>
  expect.poll(() => page.evaluate(() => window.said.at(-1)));
async function enter(page: Page) {
  await page.addInitScript(() => {
    window.said = [];
    new MutationObserver((changes) => {
      for (const { target } of changes)
        if (target instanceof HTMLElement && target.matches(".toast"))
          window.said.push(`${target.role}: ${target.textContent}`);
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/?debug=1");
  await menu(page);
}
const state = (page: Page) => page.evaluate(() => window.__ARCADE__!());
const phase = (page: Page, expected: string, timeout = 60_000) =>
  page.waitForFunction(
    (expected) => window.__ARCADE__?.().phase === expected,
    expected,
    { timeout },
  );
// It opens gently and then turns left.
const firstBend = (page: Page) =>
  page.waitForFunction(() => (window.__ARCADE__?.().distance ?? 0) > 50);
/** Errors on the page. Broken shaders only show up in the console. */
function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("desktop entry, keyboard selection, garage and persistent settings", async ({
  page,
}) => {
  // This flow spins the 3D model, reloads and checks two sets of menus.
  // Each pointer sample can cost a full software-rendered frame in CI.
  test.slow();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enter(page);
  await expect(page.locator("#world")).toBeVisible();
  // Nothing for phones applies here.
  await expect(page.locator("html")).toHaveCSS("font-size", "13.2px");
  await expect(page.locator("body")).not.toHaveClass(/touch/);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.locator(".swatch")).toHaveCount(8);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".stats h3")).toHaveText("Fresh Mint");
  await page.mouse.move(661, 296);
  await page.mouse.down();
  await page.mouse.move(775, 308, { steps: 5 });
  await page.mouse.up();
  await page.locator(".swatch").nth(7).click();
  await expect(page.locator(".locked")).toContainText("Win the cup");
  await page.locator(".swatch").nth(1).click();
  await command(page, "equip").click();
  await command(page, "settings").click();
  await page.locator('[data-option="hints"]').click();
  await page.locator('[data-option="calm"]').click();
  const camera = page.locator('[data-option="camera"]');
  await expect(camera).toContainText("Chase");
  await camera.click();
  await expect(camera).toContainText("Wide");
  await camera.click();
  await expect(camera).toContainText("Soap cam");
  await page.locator('[data-slider="music"]').fill("23");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await page.reload();
  await menu(page);
  await expect(command(page, "sound")).toHaveAccessibleName("Enable sound");
  await command(page, "settings").click();
  await expect(page.locator('[data-slider="music"]')).toHaveValue("23");
  await expect(camera).toContainText("Soap cam");
  await camera.click();
  await expect(camera).toContainText("Chase");
  await expect(page.locator('[data-option="hints"]')).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator("body")).toHaveClass(/calm/);
  await page.keyboard.press("Escape");
  await command(page, "timer").click();
  const cards = page.locator(".course");
  await expect(cards).toHaveCount(3);
  await expect(page.locator(".equip")).toContainText("Fresh Mint");
  await expect(page.locator(".target").first()).toContainText("Bronze");
  // The cards are side by side, between the buttons above and below them.
  await expect(cards.nth(0)).toHaveClass(/selected/);
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(1)).toHaveClass(/selected/);
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".equip")).toHaveClass(/selected/);
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".course.selected")).toHaveCount(1);
  await command(page, "ghost").click();
  await expect(command(page, "ghost")).toContainText("off");
  expect(errors).toEqual([]);
});

test("a mute confirmation cannot hide the warning when the browser blocks saves", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
  });
  await enter(page);
  await page.keyboard.press("m");
  await expect(command(page, "sound")).toHaveAccessibleName("Enable sound");
  await said(page).toMatch(/^alert: .* until you reload or close this tab/);
});

test("muting an older tab preserves another tab's time trial and unlock", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enter(page);
  const other = await context.newPage();
  // Use a same-origin document to publish the newer save without a second GPU load.
  await other.route("**/save-writer", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Save writer</title>",
    }),
  );
  await other.goto("/save-writer");
  await other.evaluate(() =>
    localStorage.setItem(
      "soap-racer:arcade:v3",
      JSON.stringify({
        finishes: 1,
        trials: { "the-plunge": 158.2 },
        options: { music: 0.18 },
      }),
    ),
  );
  await page.bringToFront();
  // The write must have reached the older renderer before we simulate
  // a later user action there. Storage propagation crosses processes.
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem("soap-racer:arcade:v3")),
    )
    .toContain("158.2");
  await other.close();
  await page.keyboard.press("m");
  await expect(command(page, "sound")).toHaveAccessibleName("Enable sound");
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("soap-racer:arcade:v3")!),
    ),
  ).toMatchObject({
    finishes: 1,
    trials: { "the-plunge": 158.2 },
    options: { music: 0.18, muted: true },
  });
  await command(page, "soap").click();
  await page.getByRole("button", { name: "Lemon Drop" }).click();
  await expect(command(page, "equip")).toBeVisible();
  await page.keyboard.press("Escape");
  await command(page, "timer").click();
  await expect(page.locator(".course .timer")).toHaveCount(1);
});

test("a save from v0.1.0 keeps its soaps, without its maps and its cup", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const save = {
    finishes: 31,
    wins: 6,
    drifts: 90,
    bubbles: 80,
    skin: 7,
    trials: { "bubble-bay": 61, "desk-derby": 82, "neon-nights": 97 },
    records: { "bubble-bay": 60 },
    medals: { "Splash Cup": 1, "Turbo Cup": 1 },
    tour: {
      cup: 1,
      round: 1,
      skin: 7,
      difficulty: "Turbo",
      scores: [12, 9, 7, 5, 3, 1],
      order: [0, 1, 2, 3, 4, 5],
    },
  };
  await page.addInitScript(
    (save) =>
      localStorage.setItem("soap-racer:arcade:v2", JSON.stringify(save)),
    save,
  );
  await enter(page);
  await command(page, "trophy").click();
  await expect(page.locator(".cup-start")).toContainText("Start cup");
  await page.keyboard.press("Escape");
  await command(page, "soap").click();
  await expect(page.locator(".tally")).toHaveText("8 / 8");
  await expect(page.locator(".stats h3")).toHaveText("Midnight");
  await page.keyboard.press("Escape");
  await command(page, "timer").click();
  await expect(page.locator(".course")).toHaveCount(3);
  await expect(page.locator(".course .timer")).toHaveCount(0);
});

// Without a graphics card, the room takes long to build and to draw.
const SLOW = 480_000;
const small = { width: 640, height: 360 };

test("quick race handles keyboard and mouse, pauses on blur, starts again and leaves without awarding a result", async ({
  page,
}) => {
  test.setTimeout(SLOW);
  await page.setViewportSize(small);
  const errors = watch(page);
  await enter(page);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await phase(page, "ready", 90_000);
  const grid = { track: "the-plunge", distance: -16, elapsed: 0, rank: 6 };
  expect(await state(page)).toMatchObject(grid);
  // Space is the brake too, but a player who holds it from the start wants to
  // go. The bar needs no other key.
  await page.keyboard.down("Space");
  await phase(page, "countdown");
  await phase(page, "racing", 60_000);
  await page.waitForFunction(() => (window.__ARCADE__?.().speed ?? 0) > 13);
  await page.keyboard.up("Space");
  await firstBend(page);
  await page.keyboard.down("a");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.__ARCADE__!().drifts! > 0);
  await page.keyboard.up("a");
  await page.keyboard.up("Space");
  // The map brightens the road ahead.
  const ahead = page.locator(".map .lit").last();
  await expect(ahead).toHaveAttribute("points", /^-?\d/);
  await page.keyboard.down("q");
  await expect(page.locator(".instruction")).toHaveText("Rear view");
  await page.keyboard.up("q");
  await page.keyboard.press("r");
  await page.mouse.move(170, 205);
  await page.mouse.down();
  await page.waitForFunction(() => (window.__ARCADE__?.().offset ?? 0) < -0.5);
  await expect(page.locator(".pointer")).toBeVisible();
  await page.mouse.up();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await phase(page, "paused");
  const stopped = await state(page);
  await page.waitForTimeout(350);
  expect((await state(page)).elapsed).toBe(stopped.elapsed);
  await command(page, "help").click();
  await page.keyboard.press("Escape");
  await command(page, "resume").click();
  await page.waitForFunction(
    (t) => window.__ARCADE__!().elapsed! > t,
    stopped.elapsed!,
  );
  await page.keyboard.press("Escape");
  await command(page, "restart").click();
  await phase(page, "ready");
  expect(await state(page)).toMatchObject(grid);
  await page.keyboard.press("Escape");
  await command(page, "quit").click();
  await command(page, "back").click();
  await expect(command(page, "resume")).toBeVisible();
  await command(page, "quit").click();
  await command(page, "home").click();
  await expect(page.locator(".modes")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("soap-racer:arcade:v3")),
  ).toBeNull();
  expect(errors).toEqual([]);
});

test("a time trial can start with just the pointer, without rivals", async ({
  page,
}) => {
  test.setTimeout(SLOW);
  await page.setViewportSize(small);
  const errors = watch(page);
  await enter(page);
  await command(page, "timer").click();
  await page.getByRole("button", { name: "The Plunge" }).click();
  await phase(page, "ready", 90_000);
  await expect(page.locator(".rank")).toHaveCount(0);
  await page.mouse.move(324, 210);
  await page.mouse.down();
  await phase(page, "racing", 60_000);
  // It's only for steering, so the bar speeds up without it.
  await page.mouse.up();
  await page.waitForFunction(() => (window.__ARCADE__?.().speed ?? 0) > 21);
  await page.mouse.down();
  await firstBend(page);
  await page.mouse.move(2, 210);
  await page.mouse.down({ button: "right" });
  await page.waitForFunction(() => window.__ARCADE__!().drifts! > 0);
  await page.mouse.up({ button: "right" });
  const charges = (await state(page)).boost!;
  await page.mouse.down({ button: "middle" });
  await page.mouse.up({ button: "middle" });
  await page.waitForFunction(
    (before) => window.__ARCADE__!().boost! < before,
    charges,
  );
  await page.mouse.up();
  await expect(page.locator(".trial-target")).toContainText("Bronze");
  expect(await state(page)).toMatchObject({
    rank: 1,
    track: "the-plunge",
    lap: 1,
  });
  for (const view of ["Wide camera", "Soap cam", "Chase camera"]) {
    await page.keyboard.press("c");
    await said(page).toBe("status: " + view);
  }
  await page.keyboard.press("Escape");
  await command(page, "restart").click();
  await phase(page, "ready");
  expect(await state(page)).toMatchObject({ distance: -16, elapsed: 0 });
  expect(errors).toEqual([]);
});

test("one visit can race in every room", async ({ page }) => {
  test.setTimeout(3 * SLOW);
  await page.setViewportSize(small);
  const errors = watch(page);
  await enter(page);
  for (const [title, track] of [
    ["The Plunge", "the-plunge"],
    ["Boiling Point", "boiling-point"],
    ["Paper Jam", "paper-jam"],
  ]) {
    await command(page, "race").click();
    await page.getByRole("button", { name: title }).click();
    await phase(page, "ready", 90_000);
    expect(await state(page)).toMatchObject({ track, distance: -16, rank: 6 });
    await page.keyboard.down("w");
    await phase(page, "racing", 60_000);
    await page.waitForFunction(() => window.__ARCADE__!().distance! > 20);
    await page.keyboard.up("w");
    await page.keyboard.press("Escape");
    await command(page, "quit").click();
    await command(page, "home").click();
  }
  expect(errors).toEqual([]);
});

test("a saved cup goes on with its last round, in the office", async ({
  page,
}) => {
  test.setTimeout(SLOW);
  await page.setViewportSize(small);
  await page.addInitScript(() =>
    localStorage.setItem(
      "soap-racer:arcade:v3",
      JSON.stringify({
        tour: {
          cup: "Soap Cup",
          round: 2,
          skin: 0,
          difficulty: "Sport",
          scores: [21, 21, 14, 8, 8, 2],
          order: [1, 0, 2, 4, 3, 5],
        },
      }),
    ),
  );
  const errors = watch(page);
  await enter(page);
  await command(page, "trophy").click();
  await expect(page.locator(".round-shot")).toHaveCount(3);
  await page.getByText("Resume round 3").click();
  await phase(page, "ready", 90_000);
  expect(await state(page)).toMatchObject({ track: "paper-jam", rank: 6 });
  expect(errors).toEqual([]);
});

test("the menu and a race are drawn without WebGL 2 too", async ({ page }) => {
  test.setTimeout(SLOW);
  await page.setViewportSize(small);
  await page.addInitScript(() => {
    const { prototype } = HTMLCanvasElement;
    const original = prototype.getContext as (
      this: HTMLCanvasElement,
      kind: string,
      options?: unknown,
    ) => RenderingContext | null;
    prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      options?: unknown,
    ) {
      if (kind.endsWith("webgl2")) return null;
      // Keeps the picture, so that the test can look at it.
      const kept = { ...(options as object), preserveDrawingBuffer: true };
      return original.call(this, kind, kept);
    } as typeof prototype.getContext;
  });
  // An empty picture has one color.
  const drawn = () =>
    page.waitForFunction(() => {
      const small = document.createElement("canvas").getContext("2d")!;
      const world = document.querySelector<HTMLCanvasElement>("#world")!;
      small.drawImage(world, 0, 0, 32, 18);
      const { data } = small.getImageData(0, 0, 32, 18);
      return new Set(new Uint32Array(data.buffer)).size > 100;
    });
  const errors = watch(page);
  await enter(page);
  await drawn();
  await command(page, "timer").click();
  await page.getByRole("button", { name: "The Plunge" }).click();
  await phase(page, "ready", 90_000);
  await drawn();
  expect(errors).toEqual([]);
});

test("old bookmarks open the desktop menu without fetching an external track", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/\.(glb|wasm)$|\/(index|track)\.json$/.test(path)) requests.push(path);
  });
  await page.goto("/?lab=1&track=test-flat");
  await menu(page);
  await command(page, "race").click();
  await expect(page.locator(".course")).toHaveCount(3);
  expect(requests).toEqual([]);
});

test("the single-file edition loads its cards and starts a race without the network", async ({
  page,
  context,
}) => {
  test.setTimeout(SLOW);
  await page.setViewportSize(small);
  const errors = watch(page);
  const network: string[] = [];
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) network.push(request.url());
  });
  await context.setOffline(true);
  const game = new URL(
    "../../../deliverable/Soap Racer.html?debug=1",
    import.meta.url,
  );
  await page.goto(game.href);
  await menu(page);
  await command(page, "race").click();
  const cards = page.locator(".course img");
  await expect(cards).toHaveCount(3);
  await cards.evaluateAll((images) =>
    Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
  );
  await page.locator(".course").nth(1).click();
  await phase(page, "ready", 90_000);
  await page.keyboard.down("ArrowUp");
  await phase(page, "racing", 60_000);
  await page.waitForFunction(
    () => (window.__ARCADE__!().distance ?? -16) > -12,
  );
  expect((await state(page)).track).toBe("boiling-point");
  expect(network).toEqual([]);
  expect(errors).toEqual([]);
});

/** A small level ring with one gap, since a lap of The Plunge has thousands of
 * frames. It takes the name of the first circuit. */
const ring: Circuit = {
  id: "the-plunge",
  title: "Ring",
  room: "bathroom",
  width: 22,
  laps: 3,
  targets: [10, 20, 30],
  points: Array.from({ length: 24 }, (_, i) => {
    const turn = (i * Math.PI) / 12;
    return [60 * Math.sin(turn), 60 * Math.cos(turn), 40, 0];
  }),
  ride: { speed: 50, grip: 2.8, jets: [[4, 6]], leaps: [[12, 13]] },
  features: [],
};

test("three laps save the ghost at the flag and award the podium exactly once", async ({
  page,
}) => {
  test.setTimeout(2 * SLOW);
  await page.setViewportSize(small);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/circuits.json*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "export default " + JSON.stringify([ring]),
    }),
  );
  const errors = watch(page);
  const start = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: new Date(start) });
  await enter(page);
  await command(page, "timer").click();
  await page.locator(".course").first().click();
  await phase(page, "ready", 90_000);
  // Step the browser clock, leaving all production simulation, display and
  // input code in place. A 250 ms frame advances at most 15 fixed steps.
  await expect(page.locator("body")).toHaveClass(/calm/);
  const studioFrame = (await state(page)).studioFrame;
  await page.clock.pauseAt(new Date(start + SLOW));
  await page.keyboard.down("w");
  await page.keyboard.press("Shift");
  for (let frame = 0; frame < 10; frame++) await page.clock.fastForward(250);
  await expect(page.locator(".countdown")).toHaveText("Go!");
  await expect(page.locator(".event")).toBeHidden();
  for (let frame = 0; frame < 3; frame++) await page.clock.fastForward(250);
  await expect(page.locator(".countdown")).toBeEmpty();
  await expect(page.locator(".event")).toBeVisible();
  await expect(page.locator(".event")).toHaveText("Boost!");
  for (let i = 0; i < 100; i++) {
    for (let frame = 0; frame < 4; frame++) await page.clock.fastForward(250);
    if ((await state(page)).phase === "finished") break;
  }
  await page.keyboard.up("w");
  expect(await state(page)).toMatchObject({
    phase: "finished",
    screen: "driving",
    lap: 3,
  });
  // Auto resolution has adapted to the slow frames, even in reduced motion.
  expect((await state(page)).scale).toBeLessThan(1);
  const saved = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("soap-racer:arcade:v3")!),
    );
  const flag = await saved();
  expect(flag.finishes).toBe(1);
  const tape = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("soap-racer:ghost:v2:the-plunge")!),
  );
  expect(tape.time).toBe(flag.trials["the-plunge"]);
  expect(tape.frames.length).toBeGreaterThan(500);
  await page.clock.resume();
  await expect(page.locator(".finish")).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".ranking li")).toHaveCount(3);
  // Reduced motion still paints the new podium over the final race frame.
  await page.waitForFunction(
    (prior) => window.__ARCADE__!().studioFrame > prior,
    studioFrame,
  );
  await expect(page.locator(".unlock")).toContainText("Lemon Drop");
  expect(await saved()).toEqual(flag);
  await command(page, "tracks").click();
  await expect(page.locator(".course .timer")).toHaveCount(1);
  await page.reload();
  await command(page, "timer").click();
  await page.locator(".course").first().click();
  await phase(page, "ready", 90_000);
  await page.keyboard.down("w");
  await expect(page.locator(".split")).toBeVisible({ timeout: 90_000 });
  await page.keyboard.up("w");
  expect(errors).toEqual([]);
});

test.describe("on a phone", () => {
  // What Safari leaves of an iPhone 17 Pro's screen, without the sides beside
  // the notch.
  const sideways = { width: 756, height: 352 };
  const upright = { width: 402, height: 681 };
  test.use({ viewport: sideways, hasTouch: true, isMobile: true });

  /** Everything on the screen that's too small for a finger or for the eye, cut
   * off, or on top of something else. */
  const misfits = (page: Page) =>
    page.evaluate(() => {
      const wrong: string[] = [];
      const shown = (el: Element) =>
        el.checkVisibility({ opacityProperty: true }) &&
        !el.closest("[aria-hidden=true], .perf");
      const all = (selector: string) =>
        [...document.querySelectorAll("#ui " + selector)].filter(shown);
      const boxes: { name: string; in: Element; box: DOMRect }[] = [];
      const add = (within: Element, name: string, box: DOMRect) => {
        const { left, top, right, bottom } = box;
        // The only panel that scrolls shows a part of its text.
        const panel = within.closest(".instructions")?.getBoundingClientRect();
        if (panel) {
          const from = Math.max(top, panel.top);
          const high = Math.min(bottom, panel.bottom) - from;
          const seen = new DOMRect(left, from, right - left, high);
          if (high > 0) boxes.push({ name, in: within, box: seen });
          return;
        }
        boxes.push({ name, in: within, box });
        if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight)
          wrong.push(name + " is cut off");
      };
      for (const el of all(":is(button, input)")) {
        const box = el.getBoundingClientRect();
        const name = `[${el.getAttribute("aria-label") ?? el.textContent!.trim()}]`;
        add(el, name, box);
        if (box.width < 43.9 || box.height < 43.9)
          wrong.push(`${name} is ${box.width} × ${box.height}`);
      }
      for (const el of all("*")) {
        const text = [...el.childNodes].filter(
          (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim(),
        );
        for (const node of text) {
          const range = document.createRange();
          range.selectNodeContents(node);
          const name = node.nodeValue!.trim();
          const within = el.closest("button, label") ?? el;
          const box = range.getBoundingClientRect();
          add(within, name, box);
          const around = within.getBoundingClientRect();
          if (box.left < around.left - 1 || box.right > around.right + 1)
            wrong.push(name + " is wider than its button");
          if (parseFloat(getComputedStyle(el).fontSize) < 12)
            wrong.push(name + " is too small to read");
        }
      }
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1)) {
          if (a.in.contains(b.in) || b.in.contains(a.in)) continue;
          const across =
            Math.min(a.box.right, b.box.right) -
            Math.max(a.box.left, b.box.left);
          const down =
            Math.min(a.box.bottom, b.box.bottom) -
            Math.max(a.box.top, b.box.top);
          // Slanted boxes and lines of text may touch.
          if (across > 3 && down > 5) wrong.push(`${a.name} covers ${b.name}`);
        }
      return wrong;
    });
  const fits = async (page: Page, name: string) => {
    expect.soft(await misfits(page), name).toEqual([]);
  };
  /** The same, held either way. */
  const fitsBoth = async (page: Page, name: string) => {
    await page.setViewportSize(upright);
    await expect(page.locator("html")).toHaveCSS("font-size", /^17/);
    await fits(page, name + ", upright");
    await page.setViewportSize(sideways);
    await expect(page.locator("html")).toHaveCSS("font-size", "16px");
    await fits(page, name);
  };

  test("every menu fits a finger, held either way", async ({ page }) => {
    test.setTimeout(SLOW);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() =>
      localStorage.setItem(
        "soap-racer:arcade:v3",
        JSON.stringify({
          trials: { "the-plunge": 158.2, "paper-jam": 181 },
          placings: { Sport: { "the-plunge": 1, "boiling-point": 4 } },
          tour: {
            cup: "Soap Cup",
            round: 2,
            skin: 0,
            difficulty: "Sport",
            scores: [21, 21, 14, 8, 8, 2],
            order: [1, 0, 2, 4, 3, 5],
          },
        }),
      ),
    );
    const errors = watch(page);
    await enter(page);
    await expect(page.locator("html")).toHaveCSS("font-size", "16px");
    await fitsBoth(page, "main");
    await command(page, "race").tap();
    await fitsBoth(page, "tracks");
    await command(page, "back").tap();
    await command(page, "timer").tap();
    await fitsBoth(page, "trials");
    await command(page, "back").tap();
    await command(page, "trophy").tap();
    await fitsBoth(page, "cup");
    await command(page, "abandon").tap();
    await fitsBoth(page, "confirm");
    await command(page, "back").tap();
    await command(page, "back").tap();
    await command(page, "soap").tap();
    await fitsBoth(page, "garage");
    await page.locator(".swatch").nth(3).tap();
    await expect(page.locator(".locked")).toBeVisible();
    await fitsBoth(page, "locked");
    await command(page, "back").tap();
    await command(page, "settings").tap();
    await fitsBoth(page, "settings");
    await command(page, "back").tap();
    await command(page, "help").tap();
    await expect(page.locator(".binding").first()).toContainText(
      "Hold to steer",
    );
    await fitsBoth(page, "help");
    // The text is longer than the screen, and a finger moves it.
    const text = page.locator(".instructions");
    const drag = await fingers(page);
    await drag("touchStart", [400, 280]);
    for (let y = 260; y > 100; y -= 20) await drag("touchMove", [400, y]);
    await drag("touchEnd");
    await expect
      .poll(() => text.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(20);
    expect(errors).toEqual([]);
  });

  /** Moves several fingers. Playwright itself has just one, which only taps. */
  async function fingers(page: Page) {
    const session = await page.context().newCDPSession(page);
    return (
      type: "touchStart" | "touchMove" | "touchEnd",
      ...points: [x: number, y: number][]
    ) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
  }

  test("one thumb or two drive a race, which waits while the phone turns", async ({
    page,
  }) => {
    test.setTimeout(2 * SLOW);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/circuits.json*", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: "export default " + JSON.stringify([{ ...ring, laps: 2 }]),
      }),
    );
    const errors = watch(page);
    const start = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: new Date(start) });
    await enter(page);
    await command(page, "race").tap();
    await page.locator(".course").first().tap();
    await phase(page, "ready", 90_000);
    await page.clock.pauseAt(new Date(start + SLOW));
    // The phone's own camera.
    expect((await state(page)).fov).toBe(1.1);
    // Turning it only changes the layout here.
    await fitsBoth(page, "grid");
    expect((await state(page)).phase).toBe("ready");
    /** Lets the race run until something happens. */
    const until = async (
      happened: (now: Awaited<ReturnType<typeof state>>) => boolean,
      step = 100,
    ) => {
      for (let i = 0; i < 200; i++) {
        if (happened(await state(page))) return;
        await page.clock.fastForward(step);
      }
      throw new Error("It never happened: " + happened);
    };
    const touch = await fingers(page);
    // Each side steers, and the bottom brakes.
    const left: [number, number] = [90, 220];
    const right: [number, number] = [690, 220];
    const brake: [number, number] = [90, 320];
    const recover = command(page, "recover");
    const boost = page.locator(".boost");

    // The thumb that starts the race already steers.
    await expect(recover).toBeHidden();
    await expect(boost).toBeHidden();
    await touch("touchStart", left);
    await until((now) => now.phase === "racing" && now.speed! > 15);
    await expect(recover).toBeVisible();
    const before = (await state(page)).offset!;
    await until((now) => now.offset! < before - 1);
    await touch("touchMove", right);
    await until((now) => now.offset! > before);
    await expect(page.locator(".instruction")).toHaveText(
      "Steer, then slide down to Brake to throw it sideways",
    );
    const { drifts } = await state(page);
    await touch("touchStart", right, brake);
    await until((now) => now.drifts! > drifts!);
    await expect(page.locator(".hud")).toHaveClass(/braking/);
    await touch("touchEnd");
    await page.clock.fastForward(100);
    await expect(page.locator(".hud")).not.toHaveClass(/braking/);
    const charges = (await state(page)).boost!;
    await boost.tap();
    await until((now) => now.boost! < charges);
    await recover.tap();
    await until((now) => Math.abs(now.offset!) < 0.5);
    // The longest tip has to fit between the buttons too.
    await page.evaluate(() => {
      document.querySelector(".instruction")!.textContent =
        "Follow another soap's rainbow mark to speed up and pass";
    });
    await fits(page, "race");

    // Turning it takes both hands.
    await touch("touchStart", left);
    await page.setViewportSize(upright);
    await phase(page, "paused");
    await touch("touchEnd");
    const stopped = await state(page);
    await page.clock.fastForward(1000);
    const waiting = await state(page);
    expect(waiting.elapsed).toBe(stopped.elapsed);
    // The race behind the menu is drawn for the new shape.
    expect(waiting.fov).toBeGreaterThan(1.5);
    await fitsBoth(page, "pause");
    await command(page, "quit").tap();
    await fitsBoth(page, "quit");
    await command(page, "back").tap();
    await page.setViewportSize(upright);
    await command(page, "resume").tap();

    // Upright one thumb does it all: it slides down from the side that steers.
    await until((now) => now.speed! > 15);
    const thrown = (await state(page)).drifts!;
    await touch("touchStart", [280, 400]);
    await page.clock.fastForward(100);
    await expect(page.locator(".hud")).toHaveClass(/to-right/);
    await touch("touchMove", [280, 600]);
    await until((now) => now.drifts! > thrown);
    await expect(page.locator(".hud")).toHaveClass(/braking/);
    await touch("touchEnd");
    await page.clock.fastForward(100);
    await expect(page.locator(".hud")).not.toHaveClass(/to-right|braking/);
    await page.evaluate(() => {
      document.querySelector(".instruction")!.textContent =
        "Follow another soap's rainbow mark to speed up and pass";
    });
    await fits(page, "race, upright");
    await page.setViewportSize(sideways);
    await phase(page, "paused");
    await command(page, "resume").tap();
    await phase(page, "racing");

    // Pause works while the other thumb steers. Lifting them chooses nothing.
    const box = (await command(page, "pause").boundingBox())!;
    await touch("touchStart", left);
    await touch("touchStart", left, [box.x + 24, box.y + 24]);
    await expect(command(page, "resume")).toBeVisible();
    await touch("touchEnd");
    await expect(command(page, "resume")).toBeVisible();
    await command(page, "resume").tap();
    await until((now) => now.phase === "finished", 250);
    await page.clock.resume();
    await expect(page.locator(".ranking li")).toHaveCount(6, {
      timeout: 60_000,
    });
    await fitsBoth(page, "results");
    expect(errors).toEqual([]);
  });
});

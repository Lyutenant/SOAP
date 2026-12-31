// Generate the course-selection artwork directly from the game, on a running
// local Vite server. The renderer and models are identical to those in races.
// Name circuits to leave the pictures of the others alone.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// For each circuit, how far along the lap and which soap.
const shots = [
  [2866, 0],
  [428, 2],
  [3985, 4],
];
// Enough for a large, sharp screen.
const size = [1600, 900];
const sheet = process.argv.includes("--sheet");
const only = process.argv.slice(2).filter((id) => id !== "--sheet");
if (sheet)
  mkdirSync(new URL("../../../deliverable/.work/", import.meta.url), {
    recursive: true,
  });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  page.on("pageerror", (error) => console.error(error));
  await page.route("**/photo-studio", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<canvas width="1920" height="1080" style="width:1920px;height:1080px"></canvas>',
    }),
  );
  await page.goto("http://127.0.0.1:5173/photo-studio");
  const images = await page.evaluate(
    async ({ shots, size, sheet, only }) => {
      const { RoomView, plans, Race, courses, Engine } =
        await import("/scripts/studio.ts");
      const canvas = document.querySelector("canvas");
      const engine = new Engine(canvas, true, { preserveDrawingBuffer: true });
      const images = [];
      const out = document.createElement("canvas");
      out.width = sheet ? 1440 : size[0];
      out.height = sheet ? 606 : size[1];
      const ctx = out.getContext("2d");
      for (let i = 0; i < courses.length; i++) {
        if (only.length && !only.includes(courses[i].id)) continue;
        const [shot, skin] = shots[i];
        const race = new Race(courses[i], skin, "Sport", true);
        const view = new RoomView(engine, plans[race.track.room], race);
        view.enter(race);
        await view.scene.whenReadyAsync();
        const list = sheet
          ? [
              26,
              0.12,
              0.241,
              0.324,
              0.431,
              0.52,
              0.661,
              0.724,
              0.862,
              0.926,
              0.979,
              shot,
            ]
          : [shot];
        for (const [j, pos] of list.entries()) {
          const at = Math.round(pos >= 1 ? pos : race.loop.length * pos);
          // Mid-slide, with its mark behind it.
          const { bar } = race.player;
          bar.yaw = i % 2 ? -0.6 : 0.6;
          for (let back = 24; back >= 0; back -= 0.25) {
            bar.distance = at - back;
            race.marks.lay(0, bar);
          }
          view.remember();
          view.render(1, 1.46);
          view.render(1, 1.46);
          const x = sheet ? (j % 4) * 360 : 0,
            y = sheet ? Math.floor(j / 4) * 202 : 0;
          const [w, h] = sheet ? [360, 202] : size;
          ctx.drawImage(canvas, x, y, w, h);
          if (sheet) {
            ctx.font = "bold 18px monospace";
            ctx.fillStyle = "black";
            ctx.fillRect(x, y, 46, 23);
            ctx.fillStyle = "white";
            ctx.fillText(String(at), x + 4, y + 18);
          }
        }
        images.push([
          courses[i].id,
          out
            .toDataURL(sheet ? "image/jpeg" : "image/webp", 0.93)
            .split(",")[1],
        ]);
        view.dispose();
      }
      engine.dispose();
      return images;
    },
    { shots, size, sheet, only },
  );
  for (const [name, data] of images) {
    const folder = sheet
      ? "../../../deliverable/.work/"
      : "../src/arcade/photos/";
    const file = fileURLToPath(
      new URL(folder + name + (sheet ? ".jpg" : ".webp"), import.meta.url),
    );
    writeFileSync(file, Buffer.from(data, "base64"));
    console.log(file);
  }
} finally {
  await browser.close();
}

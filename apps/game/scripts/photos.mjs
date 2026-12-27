// Generate the course-selection artwork directly from the game, on a running
// local Vite server. The renderer and models are identical to those in races.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const shots = [25, 306, 125, 764, 214, 732];
const sheet = process.argv.includes("--sheet");
if (sheet)
  mkdirSync(new URL("../../../deliverable/.work/", import.meta.url), {
    recursive: true,
  });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on("pageerror", (error) => console.error(error));
  await page.route("**/photo-studio", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<canvas width="960" height="540" style="width:960px;height:540px"></canvas>',
    }),
  );
  await page.goto("http://127.0.0.1:5173/photo-studio");
  const images = await page.evaluate(
    async ({ shots, sheet }) => {
      const { Speedway, Race, courses, Engine } =
        await import("/scripts/studio.ts");
      await document.fonts.load('188px "Luckiest Guy"');
      const canvas = document.querySelector("canvas");
      const engine = new Engine(canvas, true, { preserveDrawingBuffer: true });
      const images = [];
      const out = document.createElement("canvas");
      out.width = sheet ? 1440 : 800;
      out.height = sheet ? 1212 : 450;
      const ctx = out.getContext("2d");
      for (let i = 0; i < courses.length; i++) {
        const race = new Race(courses[i], [0, 3, 2, 1, 5, 2][i], "Sport", true);
        const view = new Speedway(engine, race);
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
              shots[i],
            ]
          : [shots[i]];
        for (const [j, pos] of list.entries()) {
          const at = Math.round(pos >= 1 ? pos : race.loop.length * pos);
          // Mid-slide, with the film it left behind it.
          const { bar } = race.player;
          bar.distance = at;
          bar.yaw = i % 2 ? -0.6 : 0.6;
          for (let back = 1; back < 24; back += 0.25)
            race.film.smear(at - back, 0, 1.05, 0.25, 0.7);
          view.render(1, 1.46);
          view.render(1, 1.46);
          const x = sheet ? (j % 4) * 360 : 0,
            y = sheet ? (Math.floor(j / 4) + (i % 2) * 3) * 202 : 0;
          ctx.drawImage(canvas, x, y, sheet ? 360 : 800, sheet ? 202 : 450);
          if (sheet) {
            ctx.font = "bold 18px monospace";
            ctx.fillStyle = "black";
            ctx.fillRect(x, y, 46, 23);
            ctx.fillStyle = "white";
            ctx.fillText(String(at), x + 4, y + 18);
          }
        }
        if (!sheet || i % 2 === 1)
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
    { shots, sheet },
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

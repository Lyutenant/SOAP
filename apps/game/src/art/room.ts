import { pose, wrap } from "@soap/physics";
import type { Loop, Pose } from "@soap/physics";
import type { Scene } from "@babylonjs/core/scene";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Room } from "@soap/track-schema";
import { GLOW, TILES } from "./finish";
import { Sculpt, seedRandom, tint } from "./sculpt";
import type { Point } from "./sculpt";
import type { Theme } from "../arcade/catalog";
import { landmark } from "./props";
import { onRoad, world } from "./road";
import { suds } from "./racer";

function backdrop(s: Sculpt, loop: Loop, theme: Theme, room: Room) {
  const xs = loop.path.map((p) => p.x),
    zs = loop.path.map((p) => p.z);
  const x0 = Math.min(...xs) - 53,
    z0 = Math.min(...zs) - 53;
  const x1 = Math.max(...xs) + 53,
    z1 = Math.max(...zs) + 53;
  const night = room === "arcade";
  s.quad(
    [x0, -4, z0],
    [x1, -4, z0],
    [x1, -4, z1],
    [x0, -4, z1],
    [0, 1, 0],
    theme.ground,
    night ? 0.2 : TILES,
    28,
    28,
  );
  const cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  for (let i = 0; i < 4; i++) {
    const width = i % 2 ? z1 - z0 : x1 - x0;
    const z = (i % 2 ? x1 - x0 : z1 - z0) * 0.5;
    s.group([cx, -4, cz], [0, i * Math.PI * 0.5, 0], () => {
      const tiles = room === "bath" || room === "kitchen" || room === "laundry";
      s.quad(
        [-width / 2, 0, z],
        [width / 2, 0, z],
        [width / 2, 109, z],
        [-width / 2, 109, z],
        [0, 0, -1],
        theme.wall,
        tiles ? TILES : 0.09,
        width / 8,
        14,
      );
      s.box(
        [0, 3.5, z - 1],
        [width, 7, 2],
        night ? theme.trim : 0xfff9e7,
        0,
        night ? GLOW : 0.11,
      );
      for (let x = -width / 2 + 39; x < width / 2 - 23; x += 76) {
        if (night) {
          s.box([x, 33, z - 2], [41, 49, 2], 0x1a1246);
          for (let j = 0; j < 9; j++) {
            const h =
              7 + Math.sin(j * 1.16) * 9 + Math.abs(Math.cos(j * 1.81)) * 17;
            s.box(
              [x + 3.95 * j - 16, 11 + h / 2, z - 4],
              [2.213, h, 1],
              j % 2 ? theme.accent : theme.trim,
              0,
              GLOW,
            );
          }
        } else {
          s.box([x, 35, z - 1], [45, 46, 2], 0xfff7da);
          s.box([x, 35, z - 2.35], [42, 43, 0.93], 0xfffee8, 0, GLOW);
          s.box([x, 12, z - 3], [49, 2.77, 8], 0xffffff, 0.38);
          s.box([x, 35, z - 4], [1.653, 44, 1.5], 0xf1faff);
          s.box([x, 35, z - 4], [43, 1.73, 1.5], 0xf1faff);
        }
      }
    });
  }
}

function pennants(s: Sculpt, loop: Loop, at: number, theme: Theme) {
  const p = loop.sample(at, pose());
  const width = loop.width + 3;
  onRoad(s, p, () => {
    for (const dir of [-1, 1]) {
      s.cylinder(
        [(width / 2) * dir, 4.96, 0],
        0.115,
        10,
        theme.trim,
        0,
        0.43,
        9,
      );
      s.ball([(width / 2) * dir, 10.03, 0], 0.275, theme.accent);
    }
    for (let j = 0; j < 15; j++) {
      const u = j / 15 - 0.5;
      const v = (j + 1) / 15 - 0.5;
      const h = 7.84 + 7 * u * u,
        k = 7.84 + 7 * v * v;
      const tip: Point = [(u + v) * width * 0.5, (h + k) * 0.5 - 1.344, -0.15];
      s.quad(
        [u * width, h, 0],
        [v * width, k, 0],
        tip,
        tip,
        [0, 0, -1],
        [theme.accent, 0xffffff, theme.trim, 0xffc90c][j % 4]!,
        GLOW,
      );
      s.tube(
        [
          [u * width, h, 0],
          [v * width, k, 0],
        ],
        0.042,
        0xe2f7fa,
        0.2,
        5,
      );
    }
  });
}

function tunnel(s: Sculpt, loop: Loop, at: number, room: Room, theme: Theme) {
  const w = loop.width / 2;
  const full = room === "arcade" || room === "laundry";
  for (let j = 0; j < (full ? 8 : 4); j++) {
    const p = loop.sample(at + j * 5.9, pose());
    const path: Point[] = [];
    const color = j % 2 === 0 ? theme.accent : theme.trim;
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI;
      path.push(
        world(p, (w + 1.39) * Math.cos(a), 0.23 + (w + 1.39) * Math.sin(a)),
      );
    }
    s.tube(path, 0.743, full ? 0x302258 : color, 0.28, 8);
    s.tube(
      path.map(([x, y, z]) => [
        x - Math.sin(p.yaw) * 0.671,
        y,
        z - Math.cos(p.yaw) * 0.671,
      ]),
      0.166,
      full ? color : 0xfff8ad,
      GLOW,
      7,
    );
  }
}

function overlapsRoad(loop: Loop, p: Pose, r: number) {
  const radius = loop.width * 0.5 + r + 1;
  for (let i = 0; i < loop.path.length; i += 6) {
    const q = loop.path[i]!;
    if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 < radius * radius) return true;
  }
  return false;
}

/** Scenery is batched in short chunks so the camera can cull a whole
 * shelf at once. Check other bends as well as the local road edge. */
export function dressRoom(
  scene: Scene,
  material: Material,
  loop: Loop,
  room: Room,
  theme: Theme,
  footprints: { x: number; z: number; r: number }[],
) {
  const base = new Sculpt();
  backdrop(base, loop, theme, room);
  for (let at = 67; at < loop.length - 42; at += 214) {
    const a = loop.sample(at, pose());
    if (!footprints.some((f) => Math.hypot(a.x - f.x, a.z - f.z) < f.r + 15))
      pennants(base, loop, at, theme);
  }
  for (
    let at = loop.length * 0.31;
    at < loop.length - 50;
    at += loop.length * 0.47
  )
    tunnel(base, loop, at, room, theme);
  base.mesh(scene, material, "room").freezeWorldMatrix();

  const rand = seedRandom(Math.round(loop.length));
  const p = pose();
  const occupied = footprints.slice();
  let prop = 0;
  for (let distance = 0; distance < loop.length; distance += 64) {
    const s = new Sculpt(0.83);
    const end = Math.min(loop.length, distance + 64);
    for (let at = distance; at < end; at += 16) {
      for (const side of [-1, 1]) {
        const feature = prop++;
        const scale = at === 0 ? 6.6 : 4.25 + rand() * 3.39;
        const r = scale * 1.27;
        loop.sample(
          at + rand() * 6,
          p,
          side * (loop.width * 0.5 + r + 2 + rand() * 3),
        );
        if (overlapsRoad(loop, p, r)) continue;
        if (
          !occupied.some(
            (o) =>
              (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < (0.79 * (r + o.r)) ** 2,
          )
        ) {
          occupied.push({ x: p.x, z: p.z, r });
          const y = p.y - 0.73;
          s.box(
            [p.x, (y - 4) * 0.5, p.z],
            [r * 2.04, y + 4, r * 2.04],
            tint(theme.ground, 0.76),
            0.62,
            0.19,
            1,
          );
          s.cylinder(
            [p.x, y, p.z],
            r,
            0.55,
            tint(theme.road, 0.95),
            0.12,
            0.4,
            18,
          );
          s.cylinder(
            [p.x, y + 0.278, p.z],
            r * 0.78,
            0.032,
            tint(theme.ground, 0.91),
            0,
            0.14,
            18,
          );
          s.group(
            [p.x, y + 0.287, p.z],
            [0, p.yaw + side * (1.053 + rand() * 0.686), 0],
            () => landmark(s, room, feature),
            scale,
          );
        }
      }
    }
    for (let at = distance; at < end; at += 6.4) {
      const side = rand() < 0.5 ? -1 : 1;
      const r = rand() * 1.53 + 0.74;
      loop.sample(at, p, side * (loop.width * 0.5 + 1.14 + r));
      if (room === "bath" || room === "laundry") {
        suds(s, p.x, p.y + 0.2, p.z, r);
        s.ball(
          [p.x + r * 0.47, p.y + r * 1.44, p.z],
          r * 0.247,
          0xe8fdff,
          0.86,
        );
      } else {
        const color = rand() < 0.5 ? theme.trim : theme.accent;
        s.cylinder([p.x, p.y - 0.81, p.z], r, 2.89, color, 0.159, 0.31, 10);
        s.cylinder(
          [p.x, p.y + 0.74, p.z],
          r * 0.85,
          0.27,
          0xfffbda,
          0.06,
          GLOW,
          10,
        );
      }
    }
    if (s.size) s.mesh(scene, material, "counter").freezeWorldMatrix();
  }

  // Detail the backdrop between the wall and the landmarks.
  for (let at = 0; at < loop.length; at += 108) {
    const s = new Sculpt(0.56);
    for (let j = 0; j < 4; j++) {
      const dir = j % 2 === 0 ? 1 : -1;
      loop.sample(
        wrap(at + j * 23, loop.length),
        p,
        dir * (loop.width * 0.5 + 33),
      );
      if (overlapsRoad(loop, p, 12)) continue;
      s.group(
        [p.x, -4, p.z],
        [0, p.yaw + dir * 1.25, 0],
        () => landmark(s, room, prop++),
        8.61 + rand() * 3.14,
      );
    }
    if (s.size) s.mesh(scene, material, "shelf").freezeWorldMatrix();
  }
  return occupied;
}

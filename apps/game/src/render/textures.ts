import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";

/**
 * Procedural, tileable textures drawn once into canvases — the game
 * ships no image assets (plan 011: everything is generated in code).
 * Albedo maps are near-white detail that the authored glTF base color
 * multiplies, so track palettes stay authored; normal maps come from a
 * height field through a Sobel filter.
 *
 * All generators are deterministic (seeded PRNG) so screenshots are
 * reproducible.
 */

export type TextureKind =
  | "tiles"
  | "marble"
  | "wood"
  | "fabric"
  | "paper"
  | "carpet"
  | "brushed"
  | "speckle"
  | "chevrons"
  | "ripples"
  | "glints"
  | "suds"
  | "grid";

interface Maps {
  albedo: Float32Array; // 0..1 luminance
  height: Float32Array; // 0..1
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise with `cells` lattice cells across the texture. */
function valueNoise(size: number, cells: number, seed: number): Float32Array {
  const random = mulberry32(seed);
  const lattice = new Float32Array(cells * cells);
  for (let i = 0; i < lattice.length; i++) {
    lattice[i] = random();
  }
  const out = new Float32Array(size * size);
  const at = (x: number, y: number) =>
    lattice[((y + cells) % cells) * cells + ((x + cells) % cells)]!;
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * cells;
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    const sy = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const sx = tx * tx * (3 - 2 * tx);
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      out[y * size + x] = a + (b - a) * sy;
    }
  }
  return out;
}

/** Fractal sum of tileable value noise, normalized to 0..1. */
function fbm(
  size: number,
  baseCells: number,
  octaves: number,
  seed: number,
): Float32Array {
  const out = new Float32Array(size * size);
  let amplitude = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const layer = valueNoise(size, baseCells << o, seed + o * 101);
    for (let i = 0; i < out.length; i++) {
      out[i]! += layer[i]! * amplitude;
    }
    total += amplitude;
    amplitude *= 0.5;
  }
  for (let i = 0; i < out.length; i++) {
    out[i]! /= total;
  }
  return out;
}

function generate(kind: TextureKind, size: number): Maps {
  const albedo = new Float32Array(size * size).fill(1);
  const height = new Float32Array(size * size).fill(0.5);
  switch (kind) {
    case "tiles": {
      // 4x4 glazed tiles with recessed grout and a faint per-tile tint.
      const n = 4;
      const cell = size / n;
      const grout = Math.max(2, Math.round(size / 128));
      const tint = mulberry32(7);
      const tileTint = Array.from(
        { length: n * n },
        () => 0.93 + tint() * 0.07,
      );
      const glaze = fbm(size, 4, 3, 11);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          const cx = x % cell;
          const cy = y % cell;
          const edge = Math.min(cx, cy, cell - 1 - cx, cell - 1 - cy);
          if (edge < grout) {
            albedo[i] = 0.62;
            height[i] = 0.1;
          } else {
            const t =
              tileTint[Math.floor(y / cell) * n + Math.floor(x / cell)]!;
            // Rounded tile shoulders read as glazed bevels in the normal map.
            const shoulder = Math.min(1, (edge - grout) / (grout * 2.5));
            albedo[i] = t * (0.97 + glaze[i]! * 0.03);
            height[i] = 0.1 + 0.9 * Math.sqrt(shoulder);
          }
        }
      }
      break;
    }
    case "marble": {
      const warp = fbm(size, 3, 5, 21);
      const cloud = fbm(size, 4, 4, 22);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          // Veins: thin dark bands of a warped periodic field.
          const v = Math.sin(((x + y) / size) * Math.PI * 4 + warp[i]! * 9);
          const vein = Math.pow(1 - Math.abs(v), 140);
          albedo[i] = 0.86 + cloud[i]! * 0.14 - vein * 0.07;
          height[i] = 0.5;
        }
      }
      break;
    }
    case "wood": {
      // Butcher block: 8 planks along u, each with its own tone, fine
      // grain streaks stretched along the plank, and dark glue seams.
      const planks = 8;
      const tone = mulberry32(31);
      const plankTone = Array.from(
        { length: planks },
        () => 0.8 + tone() * 0.2,
      );
      // Grain: per-row streak noise, gently warped along the plank so
      // the streaks run continuously instead of in blocks.
      const rowRandom = mulberry32(32);
      const rows = Array.from({ length: size }, () => rowRandom());
      const smoothRow = (y: number) =>
        (rows[((y % size) + size) % size]! +
          rows[(((y + 1) % size) + size) % size]! +
          rows[(((y - 1) % size) + size) % size]!) /
        3;
      const warp = fbm(size, 4, 3, 33);
      const plankSize = size / planks;
      for (let y = 0; y < size; y++) {
        const plank = Math.floor(y / plankSize);
        const inPlank = y - plank * plankSize;
        const seam = inPlank < 2 || inPlank > plankSize - 2;
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          const streak = smoothRow(y + Math.round(warp[i]! * 24));
          albedo[i] = seam ? 0.55 : plankTone[plank]! * (0.84 + streak * 0.16);
          height[i] = seam ? 0.3 : 0.5 + streak * 0.06;
        }
      }
      break;
    }
    case "fabric": {
      // Terry-cloth loops: bumpy cells on a woven base.
      const loops = fbm(size, 64, 2, 41);
      const soft = fbm(size, 8, 3, 42);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          const weave =
            0.5 +
            0.25 * Math.sin((x / size) * Math.PI * 128) +
            0.25 * Math.sin((y / size) * Math.PI * 128);
          albedo[i] = 0.82 + loops[i]! * 0.12 + soft[i]! * 0.06;
          height[i] = weave * 0.4 + loops[i]! * 0.6;
        }
      }
      break;
    }
    case "paper": {
      const fibers = fbm(size, 48, 3, 51);
      for (let i = 0; i < albedo.length; i++) {
        albedo[i] = 0.95 + fibers[i]! * 0.05;
        height[i] = fibers[i]!;
      }
      break;
    }
    case "carpet": {
      const pile = fbm(size, 96, 2, 61);
      const patches = fbm(size, 6, 3, 62);
      for (let i = 0; i < albedo.length; i++) {
        albedo[i] = 0.75 + pile[i]! * 0.15 + patches[i]! * 0.1;
        height[i] = pile[i]!;
      }
      break;
    }
    case "brushed": {
      const random = mulberry32(71);
      const rows = new Float32Array(size);
      for (let y = 0; y < size; y++) {
        rows[y] = random();
      }
      const smear = fbm(size, 4, 2, 72);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          albedo[i] = 0.85 + rows[y]! * 0.1 + smear[i]! * 0.05;
          height[i] = 0.5 + rows[y]! * 0.1;
        }
      }
      break;
    }
    case "speckle": {
      // Subtle mottling for plastics and porcelain: breaks up flat CG color.
      const mottle = fbm(size, 6, 4, 81);
      for (let i = 0; i < albedo.length; i++) {
        albedo[i] = 0.93 + mottle[i]! * 0.07;
        height[i] = 0.5 + mottle[i]! * 0.05;
      }
      break;
    }
    case "chevrons": {
      // Boost-pad arrows pointing toward +V; the material scrolls them.
      // Three thin arrows per tile with soft (anti-aliased) edges.
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const i = y * size + x;
          const u = x / size;
          const v = y / size;
          const phase = (v * 3 + Math.abs(u - 0.5) * 1.8) % 1;
          const edge = 1.5 / size;
          const on = Math.min(
            Math.max(0, Math.min(1, (phase - 0.02) / (edge * 3))),
            Math.max(0, Math.min(1, (0.3 - phase) / (edge * 3))),
          );
          albedo[i] = on;
          height[i] = 0.5;
        }
      }
      break;
    }
    case "ripples": {
      const a = fbm(size, 5, 4, 91);
      const b = fbm(size, 9, 3, 92);
      for (let i = 0; i < albedo.length; i++) {
        height[i] = a[i]! * 0.7 + b[i]! * 0.3;
      }
      break;
    }
    case "glints": {
      // Sparse bright specks: sun glints on a liquid film. Used as an
      // emissive layer that scrolls, so bloom makes wet zones sparkle.
      const random = mulberry32(95);
      albedo.fill(0);
      for (let k = 0; k < size * 1.5; k++) {
        const cx = Math.floor(random() * size);
        const cy = Math.floor(random() * size);
        const r = 1 + random() * 2.5;
        const bright = 0.5 + random() * 0.5;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const d = Math.hypot(dx, dy);
            if (d <= r) {
              const i =
                ((cy + dy + size) % size) * size + ((cx + dx + size) % size);
              albedo[i] = Math.max(albedo[i]!, bright * (1 - d / (r + 0.5)));
            }
          }
        }
      }
      break;
    }
    case "suds": {
      // Packed foam: overlapping bubble domes with bright rims.
      const random = mulberry32(97);
      albedo.fill(0.9);
      height.fill(0.2);
      for (let k = 0; k < size * 0.9; k++) {
        const cx = random() * size;
        const cy = random() * size;
        const r = size * (0.012 + random() * 0.035);
        const x0 = Math.floor(cx - r - 1);
        const y0 = Math.floor(cy - r - 1);
        for (let y = y0; y <= cy + r + 1; y++) {
          for (let x = x0; x <= cx + r + 1; x++) {
            const d = Math.hypot(x - cx, y - cy) / r;
            if (d <= 1) {
              const i = ((y + size) % size) * size + ((x + size) % size);
              const dome = Math.sqrt(1 - d * d);
              if (dome * 0.8 + 0.2 > height[i]!) {
                height[i] = dome * 0.8 + 0.2;
                albedo[i] = 0.9 + 0.1 * Math.pow(d, 6);
              }
            }
          }
        }
      }
      break;
    }
    case "grid": {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const line = x % (size / 4) < 2 || y % (size / 4) < 2;
          albedo[y * size + x] = line ? 0.7 : 1;
        }
      }
      break;
    }
  }
  return { albedo, height };
}

function heightToNormal(
  height: Float32Array,
  size: number,
  strength: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  const h = (x: number, y: number) =>
    height[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx =
        h(x + 1, y - 1) +
        2 * h(x + 1, y) +
        h(x + 1, y + 1) -
        h(x - 1, y - 1) -
        2 * h(x - 1, y) -
        h(x - 1, y + 1);
      const dy =
        h(x - 1, y + 1) +
        2 * h(x, y + 1) +
        h(x + 1, y + 1) -
        h(x - 1, y - 1) -
        2 * h(x, y - 1) -
        h(x + 1, y - 1);
      const nx = -dx * strength;
      const ny = -dy * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      out[i] = ((nx / len) * 0.5 + 0.5) * 255;
      out[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      out[i + 2] = (1 / len) * 0.5 * 255 + 127.5;
      out[i + 3] = 255;
    }
  }
  return out;
}

function toTexture(
  scene: Scene,
  name: string,
  size: number,
  rgba: Uint8ClampedArray,
): Texture {
  const texture = new DynamicTexture(
    name,
    { width: size, height: size },
    scene,
    true,
  );
  const context = texture.getContext() as CanvasRenderingContext2D;
  const image = context.createImageData(size, size);
  image.data.set(rgba);
  context.putImageData(image, 0, 0);
  texture.update(false);
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

/** Normal-map strength per kind (Sobel scale). */
const NORMAL_STRENGTH: Record<TextureKind, number> = {
  tiles: 2.2,
  marble: 0,
  wood: 0.9,
  fabric: 1.2,
  paper: 0.8,
  carpet: 2.5,
  brushed: 0.6,
  speckle: 0.6,
  chevrons: 0,
  ripples: 1.4,
  glints: 0,
  suds: 1.6,
  grid: 0,
};

export interface TexturePair {
  albedo: Texture;
  normal: Texture | null;
}

/**
 * Builds and caches procedural textures per scene. Generation is CPU
 * work (a few ms per 256² map), so maps are made lazily, once.
 */
export class TextureLibrary {
  private readonly cache = new Map<TextureKind, TexturePair>();

  constructor(
    private readonly scene: Scene,
    /** Texture edge in pixels; lower on weak devices. */
    private readonly size = 512,
  ) {}

  get(kind: TextureKind): TexturePair {
    const cached = this.cache.get(kind);
    if (cached !== undefined) {
      return cached;
    }
    const size = kind === "chevrons" ? 256 : this.size;
    const maps = generate(kind, size);
    const rgba = new Uint8ClampedArray(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const value = Math.round(Math.min(1, Math.max(0, maps.albedo[i]!)) * 255);
      rgba[i * 4] = value;
      rgba[i * 4 + 1] = value;
      rgba[i * 4 + 2] = value;
      rgba[i * 4 + 3] = 255;
    }
    const strength = NORMAL_STRENGTH[kind];
    const pair: TexturePair = {
      albedo: toTexture(this.scene, `tex-${kind}`, size, rgba),
      normal:
        strength > 0
          ? toTexture(
              this.scene,
              `tex-${kind}-normal`,
              size,
              heightToNormal(maps.height, size, strength),
            )
          : null,
    };
    this.cache.set(kind, pair);
    return pair;
  }
}

/** Radial-gradient sprite used by bubbles, foam, sparkles and the contact shadow. */
export function createSpriteTexture(
  scene: Scene,
  kind: "bubble" | "soft" | "sparkle" | "shadow" | "droplet",
  size = 128,
): DynamicTexture {
  const texture = new DynamicTexture(
    `sprite-${kind}`,
    { width: size, height: size },
    scene,
    true,
  );
  texture.hasAlpha = true;
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);
  if (kind === "bubble") {
    // Thin iridescent rim, clear center, crisp highlight: reads as a bubble.
    const rim = ctx.createRadialGradient(c, c, c * 0.55, c, c, c * 0.98);
    rim.addColorStop(0, "rgba(255,255,255,0)");
    rim.addColorStop(0.7, "rgba(200,235,255,0.35)");
    rim.addColorStop(0.88, "rgba(255,210,250,0.9)");
    rim.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    const glint = ctx.createRadialGradient(
      c * 0.68,
      c * 0.62,
      0,
      c * 0.68,
      c * 0.62,
      c * 0.28,
    );
    glint.addColorStop(0, "rgba(255,255,255,1)");
    glint.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, size, size);
  } else if (kind === "soft") {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (kind === "sparkle") {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c * 0.5);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = size / 40;
    ctx.beginPath();
    ctx.moveTo(c, size * 0.05);
    ctx.lineTo(c, size * 0.95);
    ctx.moveTo(size * 0.05, c);
    ctx.lineTo(size * 0.95, c);
    ctx.stroke();
  } else if (kind === "droplet") {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(235,248,255,0.95)");
    g.addColorStop(0.6, "rgba(190,225,255,0.6)");
    g.addColorStop(1, "rgba(190,225,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else {
    const g = ctx.createRadialGradient(c, c, 0, c, c, c);
    g.addColorStop(0, "rgba(0,0,0,0.85)");
    g.addColorStop(0.5, "rgba(0,0,0,0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  texture.update(false);
  return texture;
}

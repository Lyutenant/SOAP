import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { RoomSurface, Theme } from "./environment";
import { presetMaterial } from "./materials";
import type { QualitySettings } from "./quality";
import { TextureLibrary } from "./textures";

/** Room shell texture repeat, relative to track textures: giant-scale tiles. */
const ROOM_TEXTURE_SCALE = 2.5;
/** Horizontal clearance from the track bounds to the room walls, meters. */
const ROOM_MARGIN = 14;
const ROOM_HEIGHT = 16;

export interface Bounds {
  min: Vector3;
  max: Vector3;
}

interface Quad {
  corners: [Vector3, Vector3, Vector3, Vector3];
  /** Meters along the quad's first and second edge, for world-scaled UVs. */
  width: number;
  height: number;
}

/** One inward-facing quad per face, UVs in meters (1 unit = 1 m). */
function quadMesh(name: string, quads: Quad[], scene: Scene): Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const quad of quads) {
    const base = positions.length / 3;
    for (const corner of quad.corners) {
      positions.push(corner.x, corner.y, corner.z);
    }
    uvs.push(0, 0, quad.width, 0, quad.width, quad.height, 0, quad.height);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.uvs = uvs;
  data.normals = normals;
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  return mesh;
}

/** Window pane texture: four bright panes split by mullions. */
function windowTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const texture = new DynamicTexture(
    "room-window",
    { width: size, height: size },
    scene,
    true,
  );
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, "#ffffff");
  sky.addColorStop(1, "#dff1ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#7c8a96";
  const bar = size * 0.035;
  ctx.fillRect(size / 2 - bar / 2, 0, bar, size);
  ctx.fillRect(0, size / 2 - bar / 2, size, bar);
  ctx.lineWidth = bar * 1.6;
  ctx.strokeRect(0, 0, size, size);
  texture.update(false);
  return texture;
}

/**
 * The giant room around a track: floor, four walls (with an optional
 * lower band), ceiling, and two glowing windows. Pure scenery at a scale
 * where the soap is a crumb — it replaces the empty void around the
 * track and gives the fog something to swallow.
 */
export function createRoom(
  scene: Scene,
  theme: Theme,
  quality: QualitySettings,
  bounds: Bounds,
  floorY: number,
): Mesh[] {
  const textures = new TextureLibrary(
    scene,
    Math.min(quality.textureSize, 256),
  );
  const material = (surface: RoomSurface, name: string) => {
    const m = presetMaterial(
      scene,
      textures,
      surface.material,
      Color3.FromHexString(surface.color),
      quality,
      name,
      ROOM_TEXTURE_SCALE,
    );
    // Seen from inside only; lighting both sides keeps the winding moot.
    m.backFaceCulling = false;
    m.twoSidedLighting = true;
    return m;
  };
  const x0 = bounds.min.x - ROOM_MARGIN;
  const x1 = bounds.max.x + ROOM_MARGIN;
  const z0 = bounds.min.z - ROOM_MARGIN;
  const z1 = bounds.max.z + ROOM_MARGIN;
  const y0 = floorY;
  const y1 = floorY + ROOM_HEIGHT;
  const band = theme.roomWainscot === undefined ? y0 : y0 + ROOM_HEIGHT * 0.3;
  const w = x1 - x0;
  const d = z1 - z0;
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

  // Walls, wound to face inward (right-handed scene), from yA up to yB.
  const walls = (yA: number, yB: number): Quad[] => [
    {
      corners: [v(x0, yA, z0), v(x1, yA, z0), v(x1, yB, z0), v(x0, yB, z0)],
      width: w,
      height: yB - yA,
    },
    {
      corners: [v(x1, yA, z1), v(x0, yA, z1), v(x0, yB, z1), v(x1, yB, z1)],
      width: w,
      height: yB - yA,
    },
    {
      corners: [v(x0, yA, z1), v(x0, yA, z0), v(x0, yB, z0), v(x0, yB, z1)],
      width: d,
      height: yB - yA,
    },
    {
      corners: [v(x1, yA, z0), v(x1, yA, z1), v(x1, yB, z1), v(x1, yB, z0)],
      width: d,
      height: yB - yA,
    },
  ];
  const meshes: Mesh[] = [];
  const floor = quadMesh(
    "room-floor",
    [
      {
        corners: [v(x0, y0, z1), v(x1, y0, z1), v(x1, y0, z0), v(x0, y0, z0)],
        width: w,
        height: d,
      },
    ],
    scene,
  );
  floor.material = material(theme.roomFloor, "room-floor-mat");
  meshes.push(floor);
  const upper = quadMesh("room-walls", walls(band, y1), scene);
  upper.material = material(theme.roomWall, "room-wall-mat");
  meshes.push(upper);
  if (theme.roomWainscot !== undefined) {
    const lower = quadMesh("room-wainscot", walls(y0, band), scene);
    lower.material = material(theme.roomWainscot, "room-wainscot-mat");
    meshes.push(lower);
  }
  const ceiling = quadMesh(
    "room-ceiling",
    [
      {
        corners: [v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)],
        width: w,
        height: d,
      },
    ],
    scene,
  );
  ceiling.material = material(
    { material: "paper", color: "#f4f4f2" },
    "room-ceiling-mat",
  );
  // Giant ceiling light panels: the room's key fill, and what glossy
  // floors and metals reflect (a dark ceiling made chrome read black).
  const panelMaterial = new StandardMaterial("room-light-mat", scene);
  panelMaterial.emissiveColor = new Color3(1, 0.98, 0.94).scale(2.2);
  panelMaterial.diffuseColor = Color3.Black();
  panelMaterial.specularColor = Color3.Black();
  panelMaterial.disableLighting = true;
  panelMaterial.backFaceCulling = false;
  const panels: Quad[] = [];
  const py = y1 - 0.05;
  for (const [fx, fz] of [
    [0.3, 0.3],
    [0.7, 0.3],
    [0.3, 0.7],
    [0.7, 0.7],
  ] as const) {
    const cx = x0 + w * fx;
    const cz = z0 + d * fz;
    const hx = Math.min(5, w * 0.12);
    const hz = Math.min(5, d * 0.12);
    panels.push({
      corners: [
        v(cx - hx, py, cz - hz),
        v(cx + hx, py, cz - hz),
        v(cx + hx, py, cz + hz),
        v(cx - hx, py, cz + hz),
      ],
      width: 1,
      height: 1,
    });
  }
  const panelMesh = quadMesh("room-lights", panels, scene);
  panelMesh.material = panelMaterial;
  panelMesh.receiveShadows = false;
  meshes.push(panelMesh);
  meshes.push(ceiling);

  // Two tall windows on the walls the sun shines through: bloom makes
  // them glow, and they anchor the light direction for the eye.
  const glass = new StandardMaterial("room-window-mat", scene);
  glass.emissiveTexture = windowTexture(scene);
  glass.emissiveColor = new Color3(1, 1, 1).scale(theme.windowGlow * 0.55);
  glass.diffuseColor = Color3.Black();
  glass.specularColor = Color3.Black();
  glass.disableLighting = true;
  glass.backFaceCulling = false;
  const sunX = theme.sunDirection[0];
  const sunZ = theme.sunDirection[2];
  const onXWall = Math.abs(sunX) > Math.abs(sunZ);
  const wy0 = y0 + ROOM_HEIGHT * 0.38;
  const wy1 = y0 + ROOM_HEIGHT * 0.86;
  const windows: Quad[] = [];
  for (const t of [0.3, 0.7]) {
    if (onXWall) {
      // Light travels toward -x → windows on the +x wall, and vice versa.
      const x = sunX < 0 ? x1 - 0.05 : x0 + 0.05;
      const zc = z0 + d * t;
      const half = Math.min(4, d * 0.12);
      const [za, zb] =
        sunX < 0 ? [zc + half, zc - half] : [zc - half, zc + half];
      windows.push({
        corners: [v(x, wy0, za), v(x, wy0, zb), v(x, wy1, zb), v(x, wy1, za)],
        width: 1,
        height: 1,
      });
    } else {
      const z = sunZ < 0 ? z1 - 0.05 : z0 + 0.05;
      const xc = x0 + w * t;
      const half = Math.min(4, w * 0.12);
      const [xa, xb] =
        sunZ < 0 ? [xc - half, xc + half] : [xc + half, xc - half];
      windows.push({
        corners: [v(xa, wy0, z), v(xb, wy0, z), v(xb, wy1, z), v(xa, wy1, z)],
        width: 1,
        height: 1,
      });
    }
  }
  const windowMesh = quadMesh("room-windows", windows, scene);
  windowMesh.material = glass;
  windowMesh.receiveShadows = false;
  meshes.push(windowMesh);
  for (const mesh of meshes) {
    mesh.applyFog = true;
  }
  return meshes;
}

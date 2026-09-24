/**
 * Shared deterministic GLB builder for track generator scripts. Builds
 * visual (with PBR materials) and collision (bare) GLBs from one parts
 * list, keeping the two-model split of docs/technical/ASSET_PIPELINE.md.
 *
 * A part is:
 *   { name, kind: "box" | "wedge" | "cylinder", size: [w, h, d], center: [x, y, z],
 *     rotationDeg?: [x, y, z],   // Euler degrees, YXZ order (TRACK_FORMAT.md)
 *     color: [r, g, b] | { color: [r, g, b], material: string },
 *     visualOnly?: boolean }     // decor: excluded from collision.glb
 * or a world-space mesh part (scripts/lib/ribbon.mjs, geometry.mjs):
 *   { name, kind: "mesh", geometry: { positions, normals, uvs, indices },
 *     color, visualOnly?, collisionOnly? }
 *
 * `material` names a visual preset (tile, chrome, wood, …) that the game
 * resolves to a procedural PBR look; see TRACK_FORMAT.md "Material
 * names". Parts with the same preset and color share one glTF material.
 */
import { Document, NodeIO } from "@gltf-transform/core";

/**
 * Meter-scaled planar UVs: project a point onto the face plane picked by
 * the dominant normal axis. 1 UV unit = 1 m, so the in-game grid texture
 * has a consistent physical scale. `offset` (the node translation) keeps
 * the pattern roughly continuous across adjacent parts.
 */
function planarUv(point, normal, offset) {
  const [x, y, z] = [
    point[0] + offset[0],
    point[1] + offset[1],
    point[2] + offset[2],
  ];
  const [ax, ay, az] = normal.map(Math.abs);
  if (ay >= ax && ay >= az) {
    return [x, z];
  }
  if (az >= ax) {
    return [x, y];
  }
  return [z, y];
}

// One box = 24 vertices (4 per face) so normals stay flat.
export function boxGeometry(w, h, d, offset = [0, 0, 0]) {
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const faces = [
    {
      n: [0, 0, 1],
      corners: [
        [-x, -y, z],
        [x, -y, z],
        [x, y, z],
        [-x, y, z],
      ],
    },
    {
      n: [0, 0, -1],
      corners: [
        [x, -y, -z],
        [-x, -y, -z],
        [-x, y, -z],
        [x, y, -z],
      ],
    },
    {
      n: [0, 1, 0],
      corners: [
        [-x, y, z],
        [x, y, z],
        [x, y, -z],
        [-x, y, -z],
      ],
    },
    {
      n: [0, -1, 0],
      corners: [
        [-x, -y, -z],
        [x, -y, -z],
        [x, -y, z],
        [-x, -y, z],
      ],
    },
    {
      n: [1, 0, 0],
      corners: [
        [x, -y, z],
        [x, -y, -z],
        [x, y, -z],
        [x, y, z],
      ],
    },
    {
      n: [-1, 0, 0],
      corners: [
        [-x, -y, -z],
        [-x, -y, z],
        [-x, y, z],
        [-x, y, -z],
      ],
    },
  ];
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  faces.forEach((face, f) => {
    for (const corner of face.corners) {
      positions.push(...corner);
      normals.push(...face.n);
      uvs.push(...planarUv(corner, face.n, offset));
    }
    const base = f * 4;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/**
 * Triangular prism filling the (w, h, d) bounding box: full-height back
 * face at +z, sloped top from the front-bottom edge (-z, -y) to the
 * back-top edge (+z, +y). Yaw the node to point the rise where needed.
 */
export function wedgeGeometry(w, h, d, offset = [0, 0, 0]) {
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const slopeLength = Math.hypot(h, d);
  const slopeNormal = [0, d / slopeLength, -h / slopeLength];
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const quad = (corners, n) => {
    const base = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner);
      normals.push(...n);
      uvs.push(...planarUv(corner, n, offset));
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const tri = (corners, n) => {
    const base = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner);
      normals.push(...n);
      uvs.push(...planarUv(corner, n, offset));
    }
    indices.push(base, base + 1, base + 2);
  };
  // bottom
  quad(
    [
      [-x, -y, -z],
      [x, -y, -z],
      [x, -y, z],
      [-x, -y, z],
    ],
    [0, -1, 0],
  );
  // full-height back face
  quad(
    [
      [-x, -y, z],
      [x, -y, z],
      [x, y, z],
      [-x, y, z],
    ],
    [0, 0, 1],
  );
  // sloped top
  quad(
    [
      [-x, -y, -z],
      [-x, y, z],
      [x, y, z],
      [x, -y, -z],
    ],
    slopeNormal,
  );
  // triangular sides
  tri(
    [
      [x, -y, z],
      [x, -y, -z],
      [x, y, z],
    ],
    [1, 0, 0],
  );
  tri(
    [
      [-x, -y, -z],
      [-x, -y, z],
      [-x, y, z],
    ],
    [-1, 0, 0],
  );
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/**
 * Y-axis cylinder filling the (w, h, d) bounding box: elliptical cross
 * section with radii w/2 (x) and d/2 (z), flat cap fans, smooth-shaded
 * side with a seam so UVs stay meter-scaled (side u follows arc length).
 */
const CYLINDER_SEGMENTS = 24;
export function cylinderGeometry(w, h, d, offset = [0, 0, 0]) {
  const rx = w / 2;
  const rz = d / 2;
  const y = h / 2;
  const meanRadius = (rx + rz) / 2;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  // side: bottom/top vertex pairs per segment, seam duplicated at 2π
  for (let s = 0; s <= CYLINDER_SEGMENTS; s++) {
    const angle = (s / CYLINDER_SEGMENTS) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const nx = cos / rx;
    const nz = sin / rz;
    const nLen = Math.hypot(nx, nz);
    const u = angle * meanRadius;
    positions.push(rx * cos, -y, rz * sin, rx * cos, y, rz * sin);
    normals.push(nx / nLen, 0, nz / nLen, nx / nLen, 0, nz / nLen);
    uvs.push(u, -y + offset[1], u, y + offset[1]);
  }
  for (let s = 0; s < CYLINDER_SEGMENTS; s++) {
    const base = s * 2;
    indices.push(base, base + 1, base + 3, base, base + 3, base + 2);
  }
  // caps: center fan each, flat normals
  const cap = (capY, n, flip) => {
    const centerIndex = positions.length / 3;
    positions.push(0, capY, 0);
    normals.push(...n);
    uvs.push(...planarUv([0, capY, 0], n, offset));
    for (let s = 0; s < CYLINDER_SEGMENTS; s++) {
      const angle = (s / CYLINDER_SEGMENTS) * Math.PI * 2;
      const corner = [rx * Math.cos(angle), capY, rz * Math.sin(angle)];
      positions.push(...corner);
      normals.push(...n);
      uvs.push(...planarUv(corner, n, offset));
    }
    for (let s = 0; s < CYLINDER_SEGMENTS; s++) {
      const a = centerIndex + 1 + s;
      const b = centerIndex + 1 + ((s + 1) % CYLINDER_SEGMENTS);
      indices.push(centerIndex, flip ? b : a, flip ? a : b);
    }
  };
  cap(-y, [0, -1, 0], false);
  cap(y, [0, 1, 0], true);
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  };
}

/** Euler degrees [x, y, z], applied yaw(Y) → pitch(X) → roll(Z), to a glTF quaternion. */
export function eulerYXZToQuaternion([xDeg, yDeg, zDeg]) {
  const half = (deg) => (deg * Math.PI) / 360;
  const qy = [0, Math.sin(half(yDeg)), 0, Math.cos(half(yDeg))];
  const qx = [Math.sin(half(xDeg)), 0, 0, Math.cos(half(xDeg))];
  const qz = [0, 0, Math.sin(half(zDeg)), Math.cos(half(zDeg))];
  const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
    aw * bx + bw * ax + ay * bz - az * by,
    aw * by + bw * ay + az * bx - ax * bz,
    aw * bz + bw * az + ax * by - ay * bx,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
  return mul(mul(qy, qx), qz);
}

const IDENTITY = [0, 0, 0];

function isIdentity(rotationDeg) {
  return rotationDeg.every((v) => v === 0);
}

/** Build one GLB from the parts list. Deterministic. */
export async function buildGlb(parts, { withMaterials }) {
  const doc = new Document();
  const scene = doc.createScene("scene");
  doc.getRoot().setDefaultScene(scene);
  const buffer = doc.createBuffer();
  const materials = new Map();
  for (const part of parts) {
    // Collision-only parts (e.g. one seamless ribbon floor under several
    // visual floor segments) never render.
    if (withMaterials && part.collisionOnly === true) {
      continue;
    }
    if (!withMaterials && part.visualOnly === true) {
      continue;
    }
    const { name, size, center } = part;
    const { color, material: preset } = Array.isArray(part.color)
      ? { color: part.color, material: undefined }
      : part.color;
    const rotationDeg = part.rotationDeg ?? IDENTITY;
    // "mesh" parts carry world-space geometry (ribbon.mjs, geometry.mjs):
    // no node transform, UVs already world-scaled.
    const isMesh = part.kind === "mesh";
    const geometry = isMesh
      ? part.geometry
      : part.kind === "wedge"
        ? wedgeGeometry(...size, center)
        : part.kind === "cylinder"
          ? cylinderGeometry(...size, center)
          : boxGeometry(...size, center);
    const position = doc
      .createAccessor()
      .setType("VEC3")
      .setArray(geometry.positions)
      .setBuffer(buffer);
    const normal = doc
      .createAccessor()
      .setType("VEC3")
      .setArray(geometry.normals)
      .setBuffer(buffer);
    const indices = doc
      .createAccessor()
      .setType("SCALAR")
      .setArray(geometry.indices)
      .setBuffer(buffer);
    const primitive = doc
      .createPrimitive()
      .setAttribute("POSITION", position)
      .setAttribute("NORMAL", normal)
      .setIndices(indices);
    if (withMaterials) {
      // UVs only matter for the rendered model; collision stays lean.
      const uv = doc
        .createAccessor()
        .setType("VEC2")
        .setArray(geometry.uvs)
        .setBuffer(buffer);
      primitive.setAttribute("TEXCOORD_0", uv);
    }
    if (withMaterials) {
      const key =
        preset === undefined ? `${name}-mat` : `${preset}#${color.join(",")}`;
      let material = materials.get(key);
      if (material === undefined) {
        material = doc
          .createMaterial(key)
          .setBaseColorFactor([...color, 1])
          .setMetallicFactor(0)
          .setRoughnessFactor(1);
        materials.set(key, material);
      }
      primitive.setMaterial(material);
    }
    const mesh = doc.createMesh(name).addPrimitive(primitive);
    const node = doc.createNode(name).setMesh(mesh);
    if (!isMesh) {
      node.setTranslation(center);
    }
    if (!isMesh && !isIdentity(rotationDeg)) {
      node.setRotation(eulerYXZToQuaternion(rotationDeg));
    }
    scene.addChild(node);
  }
  return new NodeIO().writeBinary(doc);
}

/**
 * Visual-only decor helpers for ribbon-track generators (plan 011):
 * place procedural props (geometry.mjs primitives) in world space or
 * beside the route. Decor never enters collision.glb.
 */
import {
  ellipsoid,
  lathe,
  roundedBox,
  torus,
  transformGeometry,
} from "./geometry.mjs";

/**
 * @param parts the generator's parts array (props are appended)
 * @param track a ribbonTrack() result, for route-relative placement
 * @param floorThickness ribbon floor thickness (props stand on the slab under it)
 */
export function createDecor(parts, track, floorThickness) {
  let count = 0;
  const prop = (geometry, color, transform) => {
    parts.push({
      name: `decor-${count++}`,
      kind: "mesh",
      color,
      visualOnly: true,
      geometry: transformGeometry(geometry, transform),
    });
  };
  /**
   * Ground point `out` meters past the curb at arc length s on `side`
   * (+1 driver's left, -1 right), at the height of the slab under the
   * ribbon floor.
   */
  const beside = (s, side, out, width) => {
    const f = track.at(s);
    const d = width / 2 + 0.12 + out;
    return [
      f.p[0] + f.l[0] * d * side,
      f.p[1] - floorThickness,
      f.p[2] + f.l[2] * d * side,
    ];
  };
  /**
   * Many small props of one color as ONE visual-only part (one draw
   * call): `pieces` is a list of [geometry, transform] pairs.
   */
  const cluster = (pieces, color) => {
    parts.push({
      name: `decor-${count++}`,
      kind: "mesh",
      color,
      visualOnly: true,
      geometry: mergeGeometries(pieces),
    });
  };
  return { prop, beside, cluster };
}

/** Merge [geometry, transform] pairs into one world-space geometry. */
export function mergeGeometries(pieces) {
  const all = pieces.map(([g, t]) => transformGeometry(g, t));
  const vertices = all.reduce((n, g) => n + g.positions.length / 3, 0);
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const uvs = new Float32Array(vertices * 2);
  const indexCount = all.reduce((n, g) => n + g.indices.length, 0);
  const indices =
    vertices > 65535
      ? new Uint32Array(indexCount)
      : new Uint16Array(indexCount);
  let v = 0;
  let i = 0;
  for (const g of all) {
    positions.set(g.positions, v * 3);
    normals.set(g.normals, v * 3);
    uvs.set(g.uvs, v * 2);
    for (const k of g.indices) {
      indices[i++] = k + v;
    }
    v += g.positions.length / 3;
  }
  return { positions, normals, uvs, indices };
}

/** A classic yellow rubber duck of overall height ~`h`, facing yaw degrees. */
export function rubberDuck(prop, at, h, yawDeg, colors) {
  const s = h / 2.4;
  const yaw = (yawDeg * Math.PI) / 180;
  const fwd = [Math.sin(yaw), Math.cos(yaw)];
  const off = (f, up) => [
    at[0] + fwd[0] * f * s,
    at[1] + up * s,
    at[2] + fwd[1] * f * s,
  ];
  prop(ellipsoid([1.0 * s, 0.75 * s, 1.35 * s], 32, 20), colors.body, {
    position: off(0, 0.75),
    rotationDeg: [0, yawDeg, 0],
  });
  prop(ellipsoid([0.3 * s, 0.35 * s, 0.25 * s], 16, 10), colors.body, {
    position: off(-1.2, 1.25),
    rotationDeg: [30, yawDeg, 0],
  });
  prop(ellipsoid([0.62 * s, 0.6 * s, 0.6 * s], 28, 18), colors.body, {
    position: off(0.75, 1.85),
  });
  prop(ellipsoid([0.36 * s, 0.1 * s, 0.34 * s], 16, 8), colors.beak, {
    position: off(1.28, 1.75),
    rotationDeg: [0, yawDeg, 0],
  });
  for (const side of [-1, 1]) {
    const px = at[0] + fwd[0] * 1.2 * s + fwd[1] * 0.3 * side * s;
    const pz = at[2] + fwd[1] * 1.2 * s - fwd[0] * 0.3 * side * s;
    prop(ellipsoid([0.08 * s, 0.1 * s, 0.08 * s], 10, 8), colors.eye, {
      position: [px, at[1] + 2.0 * s, pz],
    });
  }
}

/** A cluster of foam bubbles (glossy spheres) around a point. */
export function foamPile(prop, at, radius, color, seed = 1) {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 14; i++) {
    const ang = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * radius;
    const r = radius * (0.25 + rand() * 0.35);
    prop(ellipsoid([r, r * 0.92, r], 18, 12), color, {
      position: [
        at[0] + Math.cos(ang) * d,
        at[1] + r * 0.7 + rand() * radius * 0.5,
        at[2] + Math.sin(ang) * d,
      ],
    });
  }
}

/** A bottle: lathe body + cap, overall height ~h. */
export function bottle(prop, at, h, bodyColor, capColor) {
  const k = h / 3;
  prop(
    lathe(
      [
        [0, 0],
        [0.55 * k, 0],
        [0.62 * k, 0.1 * k],
        [0.62 * k, 2.0 * k],
        [0.5 * k, 2.35 * k],
        [0.22 * k, 2.55 * k],
        [0, 2.55 * k],
      ],
      32,
    ),
    bodyColor,
    { position: at },
  );
  prop(
    lathe(
      [
        [0, 2.5 * k],
        [0.26 * k, 2.5 * k],
        [0.26 * k, 3.0 * k],
        [0, 3.0 * k],
      ],
      24,
    ),
    capColor,
    { position: at },
  );
}

export { ellipsoid, lathe, roundedBox, torus };

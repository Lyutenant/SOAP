/**
 * Mesh primitives for track generators (plan 011): rounded boxes, lathe
 * (revolved profile) solids, tori, spheres, and a helper to bake a node
 * transform into world-space geometry. Every function returns
 * { positions, normals, uvs, indices } typed arrays; UVs are world-scaled
 * planar projections (1 UV unit = 1 m) so the game's procedural textures
 * keep a consistent physical size (TRACK_FORMAT.md, "Material names").
 *
 * Deterministic and dependency-free.
 */

/** Meter-scaled planar UV picked by the dominant normal axis. */
export function planarUv(p, n) {
  const ax = Math.abs(n[0]);
  const ay = Math.abs(n[1]);
  const az = Math.abs(n[2]);
  if (ay >= ax && ay >= az) {
    return [p[0], p[2]];
  }
  if (az >= ax) {
    return [p[0], p[1]];
  }
  return [p[2], p[1]];
}

/**
 * Assemble typed arrays, computing planar UVs from final positions and
 * normals. Triangle winding is normalized to glTF's counter-clockwise
 * front faces: any triangle whose face normal disagrees with its vertex
 * normals is flipped, so primitives never need hand-checked winding.
 */
export function finish(positions, normals, indices) {
  indices = indices.slice();
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const fx = uy * vz - uz * vy;
    const fy = uz * vx - ux * vz;
    const fz = ux * vy - uy * vx;
    const nx = normals[a] + normals[b] + normals[c];
    const ny = normals[a + 1] + normals[b + 1] + normals[c + 1];
    const nz = normals[a + 2] + normals[b + 2] + normals[c + 2];
    if (fx * nx + fy * ny + fz * nz < 0) {
      const t = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = t;
    }
  }
  const uvs = [];
  for (let i = 0; i < positions.length; i += 3) {
    uvs.push(
      ...planarUv(
        [positions[i], positions[i + 1], positions[i + 2]],
        [normals[i], normals[i + 1], normals[i + 2]],
      ),
    );
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices:
      positions.length / 3 > 65535
        ? new Uint32Array(indices)
        : new Uint16Array(indices),
  };
}

/** Smooth vertex normals from triangles (area-weighted). */
export function computeNormals(positions, indices) {
  const normals = new Array(positions.length).fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      normals[k] += nx;
      normals[k + 1] += ny;
      normals[k + 2] += nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const l = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= l;
    normals[i + 1] /= l;
    normals[i + 2] /= l;
  }
  return normals;
}

/**
 * Rounded box: a box of size [w, h, d] whose edges are rounded with
 * `radius`, built as a superellipsoid-like sphere mapping so it stays
 * one smooth mesh. `segments` controls smoothness per corner.
 */
export function roundedBox([w, h, d], radius, segments = 4) {
  const r = Math.min(radius, w / 2, h / 2, d / 2);
  const inner = [w / 2 - r, h / 2 - r, d / 2 - r];
  // Unit cube grid per face, projected: p = clamp(q, inner) + r * normalize(q - clamp(q, inner)).
  const n = segments * 2 + 2;
  const positions = [];
  const normals = [];
  const indices = [];
  const faces = [
    [0, 1, 2, 1],
    [0, 1, 2, -1],
    [1, 2, 0, 1],
    [1, 2, 0, -1],
    [2, 0, 1, 1],
    [2, 0, 1, -1],
  ];
  const half = [w / 2, h / 2, d / 2];
  for (const [axis, u, v, sign] of faces) {
    const base = positions.length / 3;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const q = [0, 0, 0];
        q[axis] = sign * half[axis];
        q[u] = (i / n) * 2 * half[u] - half[u];
        q[v] = (j / n) * 2 * half[v] - half[v];
        const c = q.map((x, k) => Math.max(-inner[k], Math.min(inner[k], x)));
        const dx = q[0] - c[0];
        const dy = q[1] - c[1];
        const dz = q[2] - c[2];
        const l = Math.hypot(dx, dy, dz) || 1;
        const nn = [dx / l, dy / l, dz / l];
        positions.push(c[0] + nn[0] * r, c[1] + nn[1] * r, c[2] + nn[2] * r);
        normals.push(...nn);
      }
    }
    const flip = sign > 0 !== (axis === 1);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i;
        const b = a + 1;
        const c = a + n + 1;
        const e = c + 1;
        if (flip) {
          indices.push(a, c, b, b, c, e);
        } else {
          indices.push(a, b, c, b, e, c);
        }
      }
    }
  }
  return { positions, normals, indices };
}

/**
 * Lathe: revolve a profile of [radius, y] points around the Y axis.
 * Use for bottles, cups, faucets, plates, drains. Order the profile
 * bottom → top; normals point away from the axis side of the profile
 * (analytic, so winding cannot turn the solid inside out).
 */
export function lathe(profile, segments = 32) {
  const positions = [];
  const normals = [];
  const indices = [];
  const rings = profile.length;
  const profileNormal = (k) => {
    const prev = profile[Math.max(0, k - 1)];
    const next = profile[Math.min(rings - 1, k + 1)];
    const dr = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  };
  for (let s = 0; s <= segments; s++) {
    const a = (s / segments) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    profile.forEach(([r, y], k) => {
      const [nr, ny] = profileNormal(k);
      positions.push(r * cos, y, r * sin);
      normals.push(nr * cos, ny, nr * sin);
    });
  }
  for (let s = 0; s < segments; s++) {
    for (let k = 0; k < rings - 1; k++) {
      const a = s * rings + k;
      const b = a + rings;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return { positions, normals, indices };
}

/** Torus in the XZ plane. */
export function torus(radius, tube, segments = 32, sides = 12) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments) * Math.PI * 2;
    for (let j = 0; j <= sides; j++) {
      const v = (j / sides) * Math.PI * 2;
      const nx = Math.cos(v) * Math.cos(u);
      const ny = Math.sin(v);
      const nz = Math.cos(v) * Math.sin(u);
      positions.push(
        (radius + tube * Math.cos(v)) * Math.cos(u),
        tube * Math.sin(v),
        (radius + tube * Math.cos(v)) * Math.sin(u),
      );
      normals.push(nx, ny, nz);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, normals, indices };
}

/** UV sphere scaled to radii [rx, ry, rz]. */
export function ellipsoid([rx, ry, rz], segments = 24, rings = 16) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let j = 0; j <= rings; j++) {
    const v = (j / rings) * Math.PI;
    for (let i = 0; i <= segments; i++) {
      const u = (i / segments) * Math.PI * 2;
      const x = Math.sin(v) * Math.cos(u);
      const y = Math.cos(v);
      const z = Math.sin(v) * Math.sin(u);
      positions.push(rx * x, ry * y, rz * z);
      const n = [x / rx, y / ry, z / rz];
      const l = Math.hypot(...n) || 1;
      normals.push(n[0] / l, n[1] / l, n[2] / l);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { positions, normals, indices };
}

/** Euler degrees [x, y, z] applied yaw(Y) → pitch(X) → roll(Z), as a 3x3 row-major matrix. */
export function rotationMatrix([xDeg, yDeg, zDeg]) {
  const [x, y, z] = [xDeg, yDeg, zDeg].map((d) => (d * Math.PI) / 180);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  // R = Ry * Rx * Rz
  const Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  const Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  const mul = (A, B) => {
    const C = new Array(9).fill(0);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        for (let k = 0; k < 3; k++) {
          C[r * 3 + c] += A[r * 3 + k] * B[k * 3 + c];
        }
      }
    }
    return C;
  };
  return mul(mul(Ry, Rx), Rz);
}

/**
 * Bake scale → rotation → translation into raw geometry and return
 * finished typed arrays with world-space planar UVs.
 */
export function transformGeometry(
  { positions, normals, indices },
  { position = [0, 0, 0], rotationDeg = [0, 0, 0], scale = [1, 1, 1] } = {},
) {
  const R = rotationMatrix(rotationDeg);
  const outP = [];
  const outN = [];
  for (let i = 0; i < positions.length; i += 3) {
    const p = [
      positions[i] * scale[0],
      positions[i + 1] * scale[1],
      positions[i + 2] * scale[2],
    ];
    const n = [
      normals[i] / scale[0],
      normals[i + 1] / scale[1],
      normals[i + 2] / scale[2],
    ];
    const nl = Math.hypot(...n) || 1;
    for (let r = 0; r < 3; r++) {
      outP.push(
        R[r * 3] * p[0] +
          R[r * 3 + 1] * p[1] +
          R[r * 3 + 2] * p[2] +
          position[r],
      );
      outN.push(
        (R[r * 3] * n[0] + R[r * 3 + 1] * n[1] + R[r * 3 + 2] * n[2]) / nl,
      );
    }
  }
  return finish(outP, outN, indices);
}

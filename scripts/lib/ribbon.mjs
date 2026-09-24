/**
 * Spline "ribbon" track builder (plan 011). Turns a list of control
 * points into flowing, curved track geometry:
 *
 * - one continuous floor strip (no segment seams: separate floor boxes
 *   leave crevices that give the soap ghost-collision kicks — found as
 *   an intermittent full stall at a floor-box seam on the old office-01);
 * - rounded curbs on either side, with gaps where the design wants
 *   drops or open edges;
 * - surface-zone overlays: thin raised strips (6 mm) with feathered lips
 *   that start buried in the floor, so the soap rides up onto them;
 * - banking, and helpers that place checkpoints/respawns/start on the
 *   route by arc length.
 *
 * Sides are named from the driver's view: "left" is +x when travelling
 * +z (the chase camera looks along the travel direction).
 *
 * All output parts are world-space meshes (`kind: "mesh"`) consumed by
 * buildGlb in track-builder.mjs. Deterministic.
 */
import { finish } from "./geometry.mjs";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => scale(a, 1 / (len(a) || 1));
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Centripetal Catmull-Rom through the control points, densely sampled. */
function densePath(points, closed, perSegment = 24) {
  const n = points.length;
  const at = (i) =>
    closed
      ? points[((i % n) + n) % n]
      : points[Math.max(0, Math.min(n - 1, i))];
  const out = [];
  const segments = closed ? n : n - 1;
  for (let i = 0; i < segments; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const t01 = Math.pow(len(sub(p1, p0)) || 1e-4, 0.5);
    const t12 = Math.pow(len(sub(p2, p1)) || 1e-4, 0.5);
    const t23 = Math.pow(len(sub(p3, p2)) || 1e-4, 0.5);
    const m1 = scale(
      add(
        sub(p2, p1),
        scale(
          sub(scale(sub(p1, p0), 1 / t01), scale(sub(p2, p0), 1 / (t01 + t12))),
          t12,
        ),
      ),
      1,
    );
    const m2 = scale(
      add(
        sub(p2, p1),
        scale(
          sub(scale(sub(p3, p2), 1 / t23), scale(sub(p3, p1), 1 / (t12 + t23))),
          t12,
        ),
      ),
      1,
    );
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      out.push(
        add(
          add(scale(p1, h00), scale(m1, h10)),
          add(scale(p2, h01), scale(m2, h11)),
        ),
      );
    }
  }
  out.push(closed ? points[0] : points[n - 1]);
  return out;
}

/** Resample a polyline at uniform arc-length spacing. */
function resample(path, step) {
  const lengths = [0];
  for (let i = 1; i < path.length; i++) {
    lengths.push(lengths[i - 1] + len(sub(path[i], path[i - 1])));
  }
  const total = lengths[lengths.length - 1];
  const count = Math.max(2, Math.round(total / step) + 1);
  const samples = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const s = (k / (count - 1)) * total;
    while (j < path.length - 2 && lengths[j + 1] < s) {
      j++;
    }
    const span = lengths[j + 1] - lengths[j] || 1;
    const f = (s - lengths[j]) / span;
    samples.push({ s, p: add(path[j], scale(sub(path[j + 1], path[j]), f)) });
  }
  return { samples, total };
}

/** Local frame per sample: tangent t, banked lateral l (driver's left), up u. */
function frames(samples, bank) {
  const out = [];
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[Math.max(0, i - 1)].p;
    const next = samples[Math.min(samples.length - 1, i + 1)].p;
    const t = norm(sub(next, prev));
    const flat = norm([t[2], 0, -t[0]]);
    const up0 = norm(cross(t, flat));
    const b = bank(samples[i].s);
    const l = add(scale(flat, Math.cos(b)), scale(up0, Math.sin(b)));
    const u = norm(cross(t, l));
    out.push({ ...samples[i], t, l, u });
  }
  return out;
}

const inRanges = (s, ranges) => ranges.some(([a, b]) => s >= a && s <= b);

/**
 * Build a strip mesh: for each frame, a cross-section of [lateral, up]
 * offsets (driver's left positive); consecutive sections are joined.
 * `sectionAt(frame)` may return null to break the strip (gaps).
 */
function sweep(framesList, sectionAt, smooth = true) {
  const positions = [];
  const normals = [];
  const indices = [];
  let prevRow = null;
  let rowSize = 0;
  for (const f of framesList) {
    const section = sectionAt(f);
    if (section === null) {
      prevRow = null;
      continue;
    }
    rowSize = section.length;
    const base = positions.length / 3;
    for (let k = 0; k < section.length; k++) {
      const [x, y] = section[k];
      const p = add(add(f.p, scale(f.l, x)), scale(f.u, y));
      positions.push(...p);
      // Section normal from neighbouring section points (2D), mapped to 3D.
      const a = section[Math.max(0, k - 1)];
      const b = section[Math.min(section.length - 1, k + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      // Rotate the 2D tangent by -90° → outward for sections listed
      // clockwise from the driver's view (see callers).
      const n2 = norm([dy, -dx, 0]);
      const n = norm(add(scale(f.l, n2[0]), scale(f.u, n2[1])));
      normals.push(...n);
    }
    if (prevRow !== null) {
      for (let k = 0; k < rowSize - 1; k++) {
        const a = prevRow + k;
        const b = base + k;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    prevRow = base;
  }
  void smooth;
  return finish(positions, normals, indices);
}

/**
 * @param spec {
 *   points: [x, y, z][]  control points (floor-top height),
 *   closed?: boolean,
 *   width: number | (s) => number,
 *   step?: number        sample spacing (m), default 0.25,
 *   bank?: (s) => radians (positive raises the left edge),
 *   floor: { color, thickness?, name? },       // color = {color, material}
 *   curbs?: { color, height?, thickness?, left?: [s0, s1][] | true, right?: [s0, s1][] | true },
 *   zones?: { name, lipName, from, to, color, width? }[],
 * }
 * @returns {{ parts, length, at(s), addZone(zone), centerline(spacing), gate(s, opts), transform(s, lift) }}
 */
export function ribbonTrack(spec) {
  const step = spec.step ?? 0.25;
  const bank = spec.bank ?? (() => 0);
  const widthAt =
    typeof spec.width === "function" ? spec.width : () => spec.width;
  const { samples, total } = resample(
    densePath(spec.points, spec.closed ?? false),
    step,
  );
  const f = frames(samples, bank);
  const parts = [];
  const name = spec.floor.name ?? "floor";
  const thickness = spec.floor.thickness ?? 0.12;
  const bevel = Math.min(0.03, thickness / 3);

  // Floor: top surface as a 5-column strip (collision + visual), plus a
  // visual-only beveled skirt so the slab reads as a thick counter.
  // With `floor.segments`, the collision floor stays ONE seamless mesh
  // (collision-only) and the visible floor is split into differently
  // dressed segments (visual-only) — look varies, physics has no seams.
  const floorSection = (fr) => {
    const w = widthAt(fr.s) / 2;
    return [
      [w, 0],
      [w / 2, 0],
      [0, 0],
      [-w / 2, 0],
      [-w, 0],
    ];
  };
  const segments = spec.floor.segments ?? [];
  parts.push({
    name,
    kind: "mesh",
    color: spec.floor.color,
    collisionOnly: segments.length > 0,
    geometry: sweep(f, floorSection),
  });
  segments.forEach((segment, i) => {
    parts.push({
      name: `${name}-look-${i}`,
      kind: "mesh",
      color: segment.color,
      visualOnly: true,
      geometry: sweep(
        f.filter(
          (fr) => fr.s >= segment.from - step && fr.s <= segment.to + step,
        ),
        floorSection,
      ),
    });
  });
  for (const side of [1, -1]) {
    parts.push({
      name: `${name}-edge-${side > 0 ? "l" : "r"}`,
      kind: "mesh",
      color: spec.floor.color,
      visualOnly: true,
      geometry: sweep(f, (fr) => {
        const w = widthAt(fr.s) / 2;
        const pts = [
          [w - bevel, 0],
          [w, -bevel],
          [w, -thickness],
          [w - bevel * 2, -thickness],
        ];
        return side > 0 ? pts.reverse() : pts.map(([x, y]) => [-x, y]);
      }),
    });
  }

  // Curbs: rounded-top walls standing on the floor edges.
  if (spec.curbs !== undefined) {
    const c = spec.curbs;
    const h = c.height ?? 0.3;
    const th = c.thickness ?? 0.1;
    const r = th / 2;
    for (const [sideName, sign] of [
      ["left", 1],
      ["right", -1],
    ]) {
      const ranges = c[sideName];
      if (ranges === undefined || ranges === false) {
        continue;
      }
      const all = ranges === true;
      const arc = [];
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI - (k / 8) * Math.PI;
        arc.push([r + r * Math.cos(a), h - r + r * Math.sin(a)]);
      }
      // Cross-section in local wall space (x from inner face outward),
      // listed from the inner foot, up and over the top, down the outer
      // face — then mapped onto the chosen side.
      const local = [
        [0, -0.02],
        [0, h - r],
        ...arc.slice(1, -1),
        [th, h - r],
        [th, -thickness],
      ];
      parts.push({
        name: `curb-${sideName}`,
        kind: "mesh",
        color: c.color,
        geometry: sweep(f, (fr) => {
          if (!all && !inRanges(fr.s, ranges)) {
            return null;
          }
          const w = widthAt(fr.s) / 2;
          const pts = local.map(([x, y]) => [sign * (w + x), y]);
          return sign > 0 ? pts.reverse() : pts;
        }),
      });
    }
  }

  // End cap: a rounded curb across the end of the lane, so the soap
  // coasting past the finish meets a wall instead of the void.
  if (spec.curbs !== undefined && spec.curbs.endCap === true) {
    const c = spec.curbs;
    const h = c.height ?? 0.3;
    const th = c.thickness ?? 0.1;
    const last = f[f.length - 1];
    const w = widthAt(last.s) / 2 + th;
    const across = [];
    for (let k = 0; k <= 12; k++) {
      across.push(-w + (2 * w * k) / 12);
    }
    const cap = [];
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI - (k / 8) * Math.PI;
      cap.push([
        th / 2 + (th / 2) * Math.cos(a),
        h - th / 2 + (th / 2) * Math.sin(a),
      ]);
    }
    const profile = [
      [0, -0.02],
      [0, h - th / 2],
      ...cap.slice(1, -1),
      [th, h - th / 2],
      [th, -thickness],
    ];
    // Sweep the profile along the lane's lateral axis at the end.
    const capFrames = across.map((x) => ({
      s: last.s,
      p: add(last.p, scale(last.l, x)),
      l: last.t,
      u: last.u,
      t: last.l,
    }));
    parts.push({
      name: "curb-end",
      kind: "mesh",
      color: c.color,
      // Beyond the last sample along +travel; listed outer→inner so the
      // swept normals put the inner face toward the approaching soap.
      geometry: sweep(capFrames, () => [...profile].reverse()),
    });
  }

  // Zones: raised overlay strips with feathered lips (collision + visual).
  // Full width by default so the strip's sides tuck under the curbs'
  // inner feet: an exposed 6 mm side step beside a curb knocked the soap
  // (track-bot finding on kitchen-01/bathtub-01). Lips are long and the
  // rise small so the entry/exit ramps are gentle at speed.
  const RISE = 0.004;
  const LIP = 0.4;
  const addZone = (zone) => {
    const inside = f.filter((fr) => fr.s >= zone.from && fr.s <= zone.to);
    // Lips measured from the first/last sample actually included, so the
    // strip's end edges always start buried even when zone.from/to fall
    // between samples (they sat up to ~2 mm proud and tripped the soap —
    // track-designer finding, plan 011).
    const first = inside[0]?.s ?? zone.from;
    const last = inside[inside.length - 1]?.s ?? zone.to;
    const part = {
      name: zone.name,
      kind: "mesh",
      color: zone.color,
      geometry: sweep(inside, (fr) => {
        const w = (zone.width ?? widthAt(fr.s)) / 2;
        const into = Math.min(fr.s - first, last - fr.s);
        const lift = -0.001 + (RISE + 0.001) * Math.min(1, into / LIP);
        return [
          [w, lift],
          [0, lift],
          [-w, lift],
        ];
      }),
    };
    parts.push(part);
    return part;
  };
  for (const zone of spec.zones ?? []) {
    addZone(zone);
  }

  const frameAt = (s) => {
    const clamped = Math.max(0, Math.min(total, s));
    let best = f[0];
    for (const fr of f) {
      if (Math.abs(fr.s - clamped) < Math.abs(best.s - clamped)) {
        best = fr;
      }
    }
    return best;
  };
  const yawDeg = (t) => (Math.atan2(t[0], t[2]) * 180) / Math.PI;
  const round = (v) => Math.round(v * 1000) / 1000;

  return {
    parts,
    length: total,
    at: frameAt,
    /**
     * Add a surface-zone overlay from arc length `from` to `to`
     * ({ name, from, to, color, width? }); returns the part.
     */
    addZone,
    /** Route centerline for the manifest, ~every `spacing` meters. */
    centerline(spacing = 2) {
      const out = [];
      const count = Math.max(1, Math.round(total / spacing));
      for (let k = 0; k <= count; k++) {
        const fr = frameAt((k / count) * total);
        out.push(fr.p.map(round));
      }
      return out;
    },
    /** Checkpoint gate at arc length s. */
    gate(s, { width, height = 1 } = {}) {
      const fr = frameAt(s);
      return {
        position: add(fr.p, scale(fr.u, height / 2)).map(round),
        rotation: [0, round(yawDeg(fr.t)), 0],
        width: round(width ?? widthAt(fr.s) + 0.1),
        height,
      };
    },
    /** Arc length of the route sample nearest to a world point. */
    nearestS(point) {
      let best = f[0];
      let bestD = Infinity;
      for (const fr of f) {
        const d = len(sub(fr.p, point));
        if (d < bestD) {
          bestD = d;
          best = fr;
        }
      }
      return best.s;
    },
    /** A pickup position hovering over the route at arc length s. */
    pickup(s, hover = 0.15) {
      const fr = frameAt(s);
      return {
        position: add(fr.p, scale(fr.u, hover)).map(round),
        kind: "boost",
      };
    },
    /** Spawn/respawn transform at arc length s, lifted above the floor. */
    transform(s, lift = 0.07) {
      const fr = frameAt(s);
      return {
        position: add(fr.p, scale(fr.u, lift)).map(round),
        rotation: [0, round(yawDeg(fr.t)), 0],
      };
    },
  };
}

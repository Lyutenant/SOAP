import type { Vec3Tuple } from "@soap/track-schema";

/**
 * Offline racing-line planner for the headless track bot (pure, no
 * engine). The route centerline is a rough spine — office-01's runs
 * straight through the keycap slalom — so the bot plans its own line:
 * stations every `spacing` meters along the centerline, each with a
 * row of lateral samples whose floor heights the harness measures by
 * raycast. Dynamic programming then picks one sample per station so
 * the line never climbs a step the soap cannot (walls, obstacle tops),
 * keeps clear of step edges, passes every gate, and collects pickups.
 */

export interface Station {
  /** Centerline point. */
  x: number;
  y: number;
  z: number;
  /** Unit horizontal normal pointing left of the travel direction. */
  nx: number;
  nz: number;
  /** Arc length along the centerline. */
  s: number;
}

export interface RacingLineOptions {
  /** Station spacing along the centerline, meters. */
  spacing: number;
  /** Lateral sample spacing, meters. */
  lateralStep: number;
  /** Largest upward floor step between neighboring samples the soap can take, meters. */
  climb: number;
  /** Largest drop between stations the line may take, meters. */
  maxDrop: number;
  /** Preferred clearance from step edges, meters; closer costs more. */
  clearance: number;
  /** Cost weights: edge proximity, offset from the centerline, lateral shift. */
  clearanceWeight: number;
  offsetWeight: number;
  shiftWeight: number;
  /** Reward for passing within `pickupRadius` of a pickup. */
  pickupReward: number;
  pickupRadius: number;
  /** Margin kept inside each gate's half-width, meters. */
  gateMargin: number;
}

export const DEFAULT_RACING_LINE_OPTIONS: RacingLineOptions = {
  spacing: 0.1,
  lateralStep: 0.05,
  climb: 0.03,
  maxDrop: 0.9,
  clearance: 0.25,
  clearanceWeight: 40,
  offsetWeight: 0.2,
  shiftWeight: 0.3,
  pickupReward: 20,
  pickupRadius: 0.12,
  gateMargin: 0.2,
};

/**
 * Stations along the centerline every `spacing` meters. Normals come
 * from the direction over a ±0.5 m window, so the sample rows turn
 * smoothly through a sparse centerline's sharp corners.
 */
export function routeStations(
  centerline: readonly Vec3Tuple[],
  spacing: number,
): Station[] {
  const arc = [0];
  for (let i = 1; i < centerline.length; i += 1) {
    const a = centerline[i - 1]!;
    const b = centerline[i]!;
    arc.push(arc[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const length = arc[arc.length - 1]!;
  const at = (s: number): Vec3Tuple => {
    const clamped = Math.min(length, Math.max(0, s));
    let i = 0;
    while (i < centerline.length - 2 && arc[i + 1]! < clamped) {
      i += 1;
    }
    const a = centerline[i]!;
    const b = centerline[i + 1]!;
    const span = arc[i + 1]! - arc[i]!;
    const t = span === 0 ? 0 : (clamped - arc[i]!) / span;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ];
  };
  const stations: Station[] = [];
  const count = Math.max(1, Math.round(length / spacing));
  for (let k = 0; k <= count; k += 1) {
    const s = (k / count) * length;
    const [x, y, z] = at(s);
    const ahead = at(s + 0.5);
    const behind = at(s - 0.5);
    const tx = ahead[0] - behind[0];
    const tz = ahead[2] - behind[2];
    const tl = Math.hypot(tx, tz) || 1;
    // Left of travel in the Y-up right-handed world: (tz, -tx).
    stations.push({ x, y, z, nx: tz / tl, nz: -tx / tl, s });
  }
  return stations;
}

/** A gate the line must pass: allowed lateral offsets at one station. */
export interface LineGate {
  station: number;
  minOffset: number;
  maxOffset: number;
}

/**
 * Pick one lateral offset per station. `heights[i][j]` is the floor
 * height under station i's sample j (offset `offsets[j]`), NaN where
 * there is no drivable floor. The first station is pinned to the
 * sample nearest offset 0 (the start grid sits on the centerline).
 * Returns offsets per station, or null when no line exists — then the
 * caller falls back to the centerline.
 */
export function planRacingLine(
  stations: readonly Station[],
  offsets: readonly number[],
  heights: readonly (readonly number[])[],
  gates: readonly LineGate[],
  pickups: readonly Vec3Tuple[],
  options: RacingLineOptions = DEFAULT_RACING_LINE_OPTIONS,
): number[] | null {
  const n = stations.length;
  const m = offsets.length;
  // Step edges: samples next to a step the soap cannot drive over (or
  // next to missing floor), across the row or along the route.
  const isStep = (a: number, b: number | undefined): boolean =>
    b !== undefined && (Number.isNaN(b) || Math.abs(b - a) > options.climb);
  const edgeCells: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < m; j += 1) {
      const h = heights[i]![j]!;
      if (
        !Number.isNaN(h) &&
        (isStep(h, heights[i]![j - 1]) ||
          isStep(h, heights[i]![j + 1]) ||
          isStep(h, heights[i - 1]?.[j]) ||
          isStep(h, heights[i + 1]?.[j]))
      ) {
        edgeCells.push([i, j]);
      }
    }
  }
  // Distance from each sample to the nearest edge cell, searched only
  // out to the clearance radius (beyond it the cost is zero anyway).
  const edgeDistance: number[][] = stations.map(() =>
    offsets.map(() => Infinity),
  );
  const reachI = Math.ceil(options.clearance / options.spacing);
  const reachJ = Math.ceil(options.clearance / options.lateralStep);
  for (const [ei, ej] of edgeCells) {
    for (
      let i = Math.max(0, ei - reachI);
      i <= Math.min(n - 1, ei + reachI);
      i += 1
    ) {
      for (
        let j = Math.max(0, ej - reachJ);
        j <= Math.min(m - 1, ej + reachJ);
        j += 1
      ) {
        const d = Math.hypot(
          (i - ei) * options.spacing,
          (j - ej) * options.lateralStep,
        );
        if (d < edgeDistance[i]![j]!) {
          edgeDistance[i]![j] = d;
        }
      }
    }
  }
  const nodeCost = (i: number, j: number): number => {
    const h = heights[i]![j]!;
    const edge = edgeDistance[i]![j]!;
    let cost = options.offsetWeight * Math.abs(offsets[j]!);
    if (edge < options.clearance) {
      const shortfall = (options.clearance - edge) / options.clearance;
      cost += options.clearanceWeight * shortfall * shortfall;
    }
    const st = stations[i]!;
    const x = st.x + st.nx * offsets[j]!;
    const z = st.z + st.nz * offsets[j]!;
    for (const pickup of pickups) {
      if (
        Math.hypot(pickup[0] - x, pickup[2] - z) < options.pickupRadius &&
        Math.abs(pickup[1] - h) < 0.4
      ) {
        cost -= options.pickupReward;
      }
    }
    return cost;
  };

  const allowed: boolean[][] = stations.map((_, i) =>
    offsets.map((_, j) => !Number.isNaN(heights[i]![j]!)),
  );
  for (const gate of gates) {
    const row = allowed[gate.station];
    if (row === undefined) {
      continue;
    }
    offsets.forEach((offset, j) => {
      if (offset < gate.minOffset || offset > gate.maxOffset) {
        row[j] = false;
      }
    });
  }

  let start = 0;
  for (let j = 1; j < m; j += 1) {
    if (Math.abs(offsets[j]!) < Math.abs(offsets[start]!)) {
      start = j;
    }
  }
  const cost: number[][] = stations.map(() => offsets.map(() => Infinity));
  const from: number[][] = stations.map(() => offsets.map(() => -1));
  if (!allowed[0]![start]) {
    return null;
  }
  cost[0]![start] = 0;
  for (let i = 1; i < n; i += 1) {
    for (let k = 0; k < m; k += 1) {
      if (!allowed[i]![k]) {
        continue;
      }
      const hk = heights[i]![k]!;
      let best = Infinity;
      let bestFrom = -1;
      for (let j = Math.max(0, k - 1); j <= Math.min(m - 1, k + 1); j += 1) {
        const previous = cost[i - 1]![j]!;
        if (previous === Infinity) {
          continue;
        }
        const hj = heights[i - 1]![j]!;
        if (hk - hj > options.climb || hj - hk > options.maxDrop) {
          continue;
        }
        const total = previous + options.shiftWeight * Math.abs(k - j);
        if (total < best) {
          best = total;
          bestFrom = j;
        }
      }
      if (bestFrom >= 0) {
        cost[i]![k] = best + nodeCost(i, k);
        from[i]![k] = bestFrom;
      }
    }
  }
  let end = -1;
  for (let k = 0; k < m; k += 1) {
    if (
      cost[n - 1]![k]! < Infinity &&
      (end < 0 || cost[n - 1]![k]! < cost[n - 1]![end]!)
    ) {
      end = k;
    }
  }
  if (end < 0) {
    return null;
  }
  const line = new Array<number>(n);
  for (let i = n - 1, k = end; i >= 0; i -= 1) {
    line[i] = offsets[k]!;
    k = from[i]![k]!;
  }
  return line;
}

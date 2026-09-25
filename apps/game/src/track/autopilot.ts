import type { SoapInput } from "@soap/physics";
import type { Vec3Tuple } from "@soap/track-schema";

/**
 * A pure (engine-free) track autopilot for the headless track bot. It
 * follows a route polyline with pure pursuit — the harness's planned
 * racing line (racingLine.ts), or the manifest centerline — and drives
 * the soap the only way a player can (docs/game-design/SOAP_HANDLING.md):
 * steer turns the nose, the brake slows (and wears) the soap, and the
 * throttle input spends a boost charge. Obstacle sensing arrives as
 * numbers (ray clearances the harness measures), so this module never
 * touches the engine.
 */

export interface AutopilotConfig {
  /** Pursuit lookahead along the route at standstill, in meters. */
  lookaheadBase: number;
  /** Extra pursuit lookahead per m/s of speed, in seconds. */
  lookaheadPerSpeed: number;
  /** Steer command per radian of heading error. */
  steerGain: number;
  /** Steer command per rad/s of yaw rate, damping the nose swing. */
  yawRateGain: number;
  /** How far the nose leads past the aim, as a fraction of the velocity's error. */
  aimLead: number;
  /** Heading error in radians below which the bot holds the steer centered. */
  steerDeadband: number;
  /** Corner scan window: meters ahead, plus this many seconds of travel. */
  cornerLookahead: number;
  cornerLookaheadPerSpeed: number;
  /** Target speed at a 90° corner, in m/s (half of it at a hairpin). */
  cornerSpeed: number;
  /** Route turn angle (radians) below which a corner does not slow the bot. */
  cornerAngle: number;
  /** Aim at the next checkpoint gate once it is this close, in meters. */
  gateCapture: number;
  /**
   * Obstacle-sensing ray directions, radians off the direction of
   * travel (see travelDirection; left positive), sorted ascending. The harness reports each ray's free
   * distance in `AutopilotState.clearance`, in this order.
   */
  rayAngles: readonly number[];
  /** Ray length: meters at standstill, plus seconds of travel. */
  rayBase: number;
  rayPerSpeed: number;
  /** Weight for sticking with the last avoidance direction (see bestOpenAngle). */
  avoidCommitment: number;
  /** Target speed while the way to the target is blocked, in m/s. */
  obstacleSpeed: number;
  /** Brake command per m/s over the speed limit. */
  brakeGain: number;
  /** Speed cap in m/s (the soap cruises at 5.5; pads and boosts go past). */
  maxSpeed: number;
  /**
   * Speed-cap reduction per failed attempt at the same gate (respawn
   * without new progress): the bot drives more carefully each retry —
   * from `cautionBaseSpeed` down to `minCautiousSpeed` — and resets
   * once a new gate is passed.
   */
  cautionStep: number;
  cautionBaseSpeed: number;
  minCautiousSpeed: number;
  /** Spend boost charges on straights. */
  useBoost: boolean;
  /** Straight, clear route length ahead (meters) required before boosting. */
  boostStraight: number;
  /** Only boost below this speed, in m/s. */
  boostBelowSpeed: number;
}

export const DEFAULT_AUTOPILOT_CONFIG: AutopilotConfig = {
  lookaheadBase: 0.9,
  lookaheadPerSpeed: 0.3,
  steerGain: 2.5,
  yawRateGain: 0.25,
  aimLead: 0.5,
  steerDeadband: 0.03,
  cornerLookahead: 1.5,
  cornerLookaheadPerSpeed: 0.5,
  cornerSpeed: 4,
  cornerAngle: 0.5,
  gateCapture: 2,
  rayAngles: [-0.9, -0.6, -0.35, -0.15, 0, 0.15, 0.35, 0.6, 0.9],
  rayBase: 0.8,
  rayPerSpeed: 0.5,
  avoidCommitment: 1,
  obstacleSpeed: 1.8,
  brakeGain: 1,
  maxSpeed: Infinity,
  cautionStep: 0.8,
  cautionBaseSpeed: 5.5,
  minCautiousSpeed: 1.2,
  useBoost: true,
  boostStraight: 8,
  boostBelowSpeed: 6,
};

export interface AutopilotState {
  position: { x: number; y: number; z: number };
  /** Soap forward axis in world space (need not be normalized). */
  heading: { x: number; z: number };
  velocity: { x: number; y: number; z: number };
  /** Index of the next checkpoint gate to pass (race progress). */
  nextGate: number;
  /**
   * Free distance (meters) along each ray of `config.rayAngles`, up to
   * `rayLength(speed)`; Infinity when clear. Walls and obstacles only —
   * floors and ramps do not block.
   */
  clearance: readonly number[];
}

export interface RouteProjection {
  /** Index of the segment [i, i+1] closest to the point. */
  segment: number;
  /** Arc length along the route of the projected point, in meters. */
  distance: number;
  /** 3D distance from the point to the route, in meters. */
  offset: number;
}

/** Signed angle (radians) from direction a to direction b in the XZ plane; positive turns left. */
export function signedAngleXZ(
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  // Same sign convention as the controller's weathervane: positive
  // yaw torque swings the nose toward +cross (left, Y-up right-handed).
  const cross = az * bx - ax * bz;
  const dot = ax * bx + az * bz;
  return Math.atan2(cross, dot);
}

/**
 * The route polyline with cumulative arc lengths: projection of a point
 * onto it and point lookup by arc length. Allocation-free after
 * construction.
 */
export class RoutePath {
  readonly points: readonly Vec3Tuple[];
  /** Cumulative 3D arc length at each point. */
  readonly arc: readonly number[];
  readonly length: number;

  constructor(centerline: readonly Vec3Tuple[]) {
    if (centerline.length < 2) {
      throw new Error("a route needs at least two points");
    }
    this.points = centerline;
    const arc = [0];
    for (let i = 1; i < centerline.length; i += 1) {
      const a = centerline[i - 1]!;
      const b = centerline[i]!;
      arc.push(arc[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    this.arc = arc;
    this.length = arc[arc.length - 1]!;
  }

  get segmentCount(): number {
    return this.points.length - 1;
  }

  /**
   * Closest point on segments [first, last] (clamped to the route) to
   * `p`, written into `out`.
   */
  project(
    p: { x: number; y: number; z: number },
    first: number,
    last: number,
    out: RouteProjection,
  ): RouteProjection {
    const lo = Math.max(0, first);
    const hi = Math.min(this.segmentCount - 1, last);
    let best = Infinity;
    for (let i = lo; i <= hi; i += 1) {
      const a = this.points[i]!;
      const b = this.points[i + 1]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const dz = b[2] - a[2];
      const lengthSq = dx * dx + dy * dy + dz * dz;
      const t =
        lengthSq === 0
          ? 0
          : Math.min(
              1,
              Math.max(
                0,
                ((p.x - a[0]) * dx + (p.y - a[1]) * dy + (p.z - a[2]) * dz) /
                  lengthSq,
              ),
            );
      const ex = a[0] + dx * t - p.x;
      const ey = a[1] + dy * t - p.y;
      const ez = a[2] + dz * t - p.z;
      const distSq = ex * ex + ey * ey + ez * ez;
      if (distSq < best) {
        best = distSq;
        out.segment = i;
        out.distance = this.arc[i]! + t * Math.sqrt(lengthSq);
        out.offset = Math.sqrt(distSq);
      }
    }
    return out;
  }

  /** The route point at arc length `s` (clamped to the route ends). */
  pointAt(s: number, out: { x: number; y: number; z: number }): void {
    const clamped = Math.min(this.length, Math.max(0, s));
    let i = 0;
    while (i < this.segmentCount - 1 && this.arc[i + 1]! < clamped) {
      i += 1;
    }
    const a = this.points[i]!;
    const b = this.points[i + 1]!;
    const span = this.arc[i + 1]! - this.arc[i]!;
    const t = span === 0 ? 0 : (clamped - this.arc[i]!) / span;
    out.x = a[0] + (b[0] - a[0]) * t;
    out.y = a[1] + (b[1] - a[1]) * t;
    out.z = a[2] + (b[2] - a[2]) * t;
  }

  /**
   * Largest horizontal direction change (radians) of the route between
   * arc lengths `from` and `to`, measured against the direction at `from`.
   */
  turnAngle(from: number, to: number): number {
    const start = this.segmentAt(from);
    const a = this.points[start]!;
    const b = this.points[start + 1]!;
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    let largest = 0;
    for (
      let i = start + 1;
      i < this.segmentCount && this.arc[i]! < to;
      i += 1
    ) {
      const c = this.points[i]!;
      const d = this.points[i + 1]!;
      const ex = d[0] - c[0];
      const ez = d[2] - c[2];
      if (ex * ex + ez * ez < 1e-8) {
        continue;
      }
      largest = Math.max(largest, Math.abs(signedAngleXZ(dx, dz, ex, ez)));
    }
    return largest;
  }

  /** Index of the segment containing arc length `s`. */
  segmentAt(s: number): number {
    let i = 0;
    while (i < this.segmentCount - 1 && this.arc[i + 1]! <= s) {
      i += 1;
    }
    return i;
  }
}

/**
 * Pure-pursuit route follower. Keeps its progress along the route so
 * overlapping or hairpin sections resolve to the right lane: each
 * update only searches a few segments around the current one.
 * `relocate()` after a respawn searches the whole route again. Near
 * the next checkpoint it aims at the gate itself (the gates are what
 * count). When the way to the target is blocked, it steers for the
 * free ray nearest the target direction and slows to weaving speed — a
 * safety net for obstacles the followed line runs into (the bare
 * centerline runs straight through office-01's keycap slalom).
 */
export class Autopilot {
  private readonly path: RoutePath;
  private readonly projection: RouteProjection = {
    segment: 0,
    distance: 0,
    offset: 0,
  };
  private readonly target = { x: 0, y: 0, z: 0 };
  private readonly travel = { x: 0, z: 1 };
  /** World yaw of the last avoidance aim, null when not avoiding. */
  private aimYaw: number | null = null;
  private readonly trackWidth: number;
  /** Arc length of each gate's projection onto the route. */
  private readonly gateArcs: readonly number[];
  private segment = 0;
  private lastHeadingAngle: number | null = null;
  private boostHeld = false;
  /** Failed attempts since the last new gate (see `cautionStep`). */
  private caution = 0;
  private gateReached = 0;

  constructor(
    route: { centerline: readonly Vec3Tuple[]; trackWidth: number },
    private readonly gates: readonly Vec3Tuple[] = [],
    readonly config: AutopilotConfig = DEFAULT_AUTOPILOT_CONFIG,
  ) {
    this.path = new RoutePath(route.centerline);
    this.trackWidth = route.trackWidth;
    // Gates are ordered along the route: search forward from the
    // previous gate so parallel lanes resolve to the right one.
    let from = 0;
    this.gateArcs = gates.map((gate) => {
      const hit = this.path.project(
        { x: gate[0], y: gate[1], z: gate[2] },
        from,
        this.path.segmentCount - 1,
        { segment: 0, distance: 0, offset: 0 },
      );
      from = hit.segment;
      return hit.distance;
    });
  }

  get routeLength(): number {
    return this.path.length;
  }

  /** Arc length along the route of the last projected position. */
  get progress(): number {
    return this.projection.distance;
  }

  /** Sensing ray length at a horizontal speed, in meters. */
  rayLength(speed: number): number {
    return this.config.rayBase + this.config.rayPerSpeed * speed;
  }

  /**
   * After a respawn teleport: forget local progress (the next update
   * searches the whole route) and drive the retry more carefully.
   */
  relocate(): void {
    this.segment = -1;
    this.lastHeadingAngle = null;
    this.aimYaw = null;
    this.caution += 1;
  }

  update(state: AutopilotState, dt: number, out: SoapInput): SoapInput {
    const cfg = this.config;
    const path = this.path;
    const { position: p, heading: h, velocity: v } = state;
    if (state.nextGate > this.gateReached) {
      this.gateReached = state.nextGate;
      this.caution = 0;
    }
    if (this.segment >= 0) {
      path.project(p, this.segment - 1, this.segment + 2, this.projection);
    }
    // Lost (just respawned, or far off the local window): search all.
    if (this.segment < 0 || this.projection.offset > this.trackWidth) {
      path.project(p, 0, path.segmentCount - 1, this.projection);
    }
    this.segment = this.projection.segment;

    const speed = Math.hypot(v.x, v.z);
    const lookahead = cfg.lookaheadBase + cfg.lookaheadPerSpeed * speed;
    // Never pursue past the next unpassed gate: the target waits just
    // beyond it, so a missed gate turns the bot around to hunt it down.
    const gate = this.gates[state.nextGate];
    const gateArc = this.gateArcs[state.nextGate] ?? Infinity;
    path.pointAt(
      Math.min(this.projection.distance + lookahead, gateArc + 0.5),
      this.target,
    );
    if (gate !== undefined) {
      const gx = gate[0] - p.x;
      const gz = gate[2] - p.z;
      if (gx * gx + gz * gz < cfg.gateCapture * cfg.gateCapture) {
        this.target.x = gate[0];
        this.target.z = gate[2];
      }
    }

    // Direction to steer for, relative to the direction of travel (the
    // rays point along it too): the target itself when its way is
    // clear, else the free ray closest to it (the longest if none is).
    const travel = travelDirection(h, v, this.travel);
    const targetAngle = signedAngleXZ(
      travel.x,
      travel.z,
      this.target.x - p.x,
      this.target.z - p.z,
    );
    const reach = this.rayLength(speed);
    // Only what lies before the target blocks the way to it.
    const targetDistance = Math.hypot(this.target.x - p.x, this.target.z - p.z);
    const blocked = !isDirectionClear(
      cfg.rayAngles,
      state.clearance,
      Math.min(reach, Math.max(targetDistance, cfg.rayBase)),
      targetAngle,
      0.5,
    );
    // While avoiding, stay with the side already chosen (the last aim,
    // re-expressed in this step's travel frame) — dithering between two
    // gaps meets the obstacle nose-first.
    const travelYaw = Math.atan2(travel.x, travel.z);
    const committed =
      this.aimYaw === null ? null : wrapAngle(this.aimYaw - travelYaw);
    const aim = blocked
      ? bestOpenAngle(
          cfg.rayAngles,
          state.clearance,
          reach,
          targetAngle,
          committed,
          cfg.avoidCommitment,
        )
      : targetAngle;
    this.aimYaw = blocked ? travelYaw + aim : null;
    // The nose leads the velocity: point it at the aim direction and
    // past it by `aimLead` of the velocity's own error, since velocity
    // follows the nose with a lag.
    const aimX = travel.x * Math.cos(aim) + travel.z * Math.sin(aim);
    const aimZ = -travel.x * Math.sin(aim) + travel.z * Math.cos(aim);
    const noseError = signedAngleXZ(h.x, h.z, aimX, aimZ) + cfg.aimLead * aim;

    const headingAngle = Math.atan2(h.x, h.z);
    let yawRate = 0;
    if (this.lastHeadingAngle !== null && dt > 0) {
      let delta = headingAngle - this.lastHeadingAngle;
      delta -= Math.round(delta / (2 * Math.PI)) * 2 * Math.PI;
      // atan2(x, z) grows as the nose swings toward +x — left, the
      // same positive sense as signedAngleXZ.
      yawRate = delta / dt;
    }
    this.lastHeadingAngle = headingAngle;

    // Left-positive error needs a left turn: steer -1 is full left.
    let steer = cfg.yawRateGain * yawRate;
    if (Math.abs(noseError) > cfg.steerDeadband) {
      steer -= cfg.steerGain * noseError;
    }
    steer = Math.min(1, Math.max(-1, steer));

    // Speed: capped (more so on retries), slowed for sharp corners in
    // the scan window and for obstacles in the way. The brake is its
    // own input, independent of the steer.
    let limit =
      this.caution === 0
        ? cfg.maxSpeed
        : Math.max(
            cfg.minCautiousSpeed,
            Math.min(cfg.maxSpeed, cfg.cautionBaseSpeed) -
              this.caution * cfg.cautionStep,
          );
    const scan = cfg.cornerLookahead + cfg.cornerLookaheadPerSpeed * speed;
    const turn = path.turnAngle(
      this.projection.distance,
      this.projection.distance + scan,
    );
    if (turn > cfg.cornerAngle) {
      limit = Math.min(
        limit,
        cfg.cornerSpeed * Math.min(2, Math.max(0.5, Math.PI / 2 / turn)),
      );
    }
    if (blocked) {
      limit = Math.min(limit, cfg.obstacleSpeed);
    }
    out.brake = Math.min(1, Math.max(0, (speed - limit) * cfg.brakeGain));
    out.steer = steer;

    // Boost: tap (press, then release next update) on a long, clear
    // straight when well aligned and below cruise-plus speed.
    let boost = false;
    if (
      cfg.useBoost &&
      this.caution === 0 &&
      !this.boostHeld &&
      !blocked &&
      speed < cfg.boostBelowSpeed &&
      limit === Infinity
    ) {
      const straight =
        path.turnAngle(
          this.projection.distance,
          this.projection.distance + cfg.boostStraight,
        ) < 0.15;
      const remaining = path.length - this.projection.distance;
      boost =
        straight &&
        Math.abs(targetAngle) < 0.08 &&
        remaining > cfg.boostStraight &&
        this.projection.offset < 0.5;
    }
    this.boostHeld = boost;
    out.throttle = boost ? 1 : 0;
    return out;
  }
}

/**
 * The direction the soap is actually traveling (horizontal velocity),
 * or its heading when nearly stopped; normalized, written into `out`.
 * The sensing rays fan out around it.
 */
export function travelDirection(
  heading: { x: number; z: number },
  velocity: { x: number; z: number },
  out: { x: number; z: number },
): { x: number; z: number } {
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed > 0.5) {
    out.x = velocity.x / speed;
    out.z = velocity.z / speed;
  } else {
    const length = Math.hypot(heading.x, heading.z) || 1;
    out.x = heading.x / length;
    out.z = heading.z / length;
  }
  return out;
}

/** An angle wrapped into [-π, π]. */
function wrapAngle(angle: number): number {
  return angle - Math.round(angle / (2 * Math.PI)) * 2 * Math.PI;
}

/** Index of the ray nearest `angle` (rays sorted ascending). */
function nearestRay(angles: readonly number[], angle: number): number {
  let best = 0;
  for (let i = 1; i < angles.length; i += 1) {
    if (Math.abs(angles[i]! - angle) < Math.abs(angles[best]! - angle)) {
      best = i;
    }
  }
  return best;
}

/**
 * True when the ray nearest `angle` is free to `reach` and its
 * neighbors to `neighborFraction` of it — side room for the soap's
 * width (the target check passes 0.5, so a far gap still counts; an
 * escape ray needs full-length neighbors for margin). Directions outside
 * the fan count as clear: they are turns, and the fan's edge rays
 * guard them as the nose swings round.
 */
export function isDirectionClear(
  angles: readonly number[],
  clearance: readonly number[],
  reach: number,
  angle: number,
  neighborFraction = 1,
): boolean {
  if (angles.length === 0) {
    return true;
  }
  if (angle < angles[0]! || angle > angles[angles.length - 1]!) {
    return true;
  }
  const i = nearestRay(angles, angle);
  if ((clearance[i] ?? Infinity) < reach) {
    return false;
  }
  const side = reach * neighborFraction;
  return (
    (clearance[i - 1] ?? Infinity) >= side &&
    (clearance[i + 1] ?? Infinity) >= side
  );
}

/**
 * The ray angle to steer for when the way to the target is blocked:
 * the clear direction (see isDirectionClear) nearest the target —
 * and, weighted by `commitment`, nearest the `committed` angle the bot
 * chose last step — or the ray with the most room when nothing is clear.
 */
export function bestOpenAngle(
  angles: readonly number[],
  clearance: readonly number[],
  reach: number,
  targetAngle: number,
  committed: number | null = null,
  commitment = 0,
): number {
  let best: number | null = null;
  let bestCost = Infinity;
  for (let i = 0; i < angles.length; i += 1) {
    const angle = angles[i]!;
    if (!isDirectionClear(angles, clearance, reach, angle, 0.6)) {
      continue;
    }
    const cost =
      Math.abs(angle - targetAngle) +
      (committed === null ? 0 : commitment * Math.abs(angle - committed));
    if (cost < bestCost) {
      best = angle;
      bestCost = cost;
    }
  }
  if (best !== null) {
    return best;
  }
  let roomiest = 0;
  for (let i = 1; i < angles.length; i += 1) {
    if ((clearance[i] ?? Infinity) > (clearance[roomiest] ?? Infinity)) {
      roomiest = i;
    }
  }
  return angles[roomiest] ?? 0;
}

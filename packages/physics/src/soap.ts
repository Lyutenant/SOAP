import { clamp } from "@soap/shared";
import type { Film } from "./film";
import { PHYSICS_STEP_SECONDS as DT } from "./fixedStep";
import { pose, type Loop } from "./loop";

export interface RacingInput {
  steer: number;
  throttle: number;
  /** Throws the bar sideways on the road and rolls it in the air. */
  drift: boolean;
  boost: boolean;
}
export function racingInput(): RacingInput {
  return { steer: 0, throttle: 0, drift: false, boost: false };
}
export interface Handling {
  /** 30 cruises at CRUISE. Others scale with it. */
  speed: number;
  grip: number;
  burst: number;
}
export const CLASSIC: Handling = { speed: 30, grip: 1, burst: 1 };

export const BOOST_CAP = 3;
export const AIR_TIME = 0.94;
export const RAMP_HEIGHT = 0.93;
export const TRICK_WINDOW = 0.49;
export const HALF_LENGTH = 1.25;
export const HALF_WIDTH = 0.85;
/** Contact between two bars, whichever way they face. */
const BAR_RADIUS = 1.02;

/** Cruising speed on a clean road, and what a full coat of film adds. */
const CRUISE = 34;
const FILM_SPEED = 7;
const PUSH = 1.3;
/** Extra top speed while a boost lasts. */
const BOOST_SPEED = 8;
/** Share of an edge's grip that film leaves. */
const FILM_GRIP = 0.45;
/** Extra grip when fully broadside, because the long edge digs in. */
const DIG = 0.8;
/** Share of each bend that the road carries for the player. In the air it
 * carries all of it. Most ramps are in bends, and a bar flying straight on
 * would come down on the rail. */
const CAMBER = 0.2;
/** Turning while Space is held, when no keel pulls the bar into line. */
const SWING_STEER = 27;
const SWING_SETTLE = 5;
const FILM_KEEL = 0.65;
/** Share of speed a rail takes for each m/s the bar runs into it. */
const RAIL_COST = 0.045;
/** Share of the speed into a rail that comes back off it. */
const RAIL_BOUNCE = 0.15;
/** How fast a hit turns the bar flat against the rail. Too low and a hard
 * hit leaves it pointing across the road, where W drives it into the other
 * rail and back. */
const RAIL_FLAT = 4;
/** Film left by one pass, end-on and broadside. */
const TRAIL = 0.35;
const SCRUB_TRAIL = 0.9;
/** Top speed in a spill, and how hard it pulls the bar down to it. */
const SPILL_SPEED = 14;
const SPILL_DRAG = 3.8;

/** Most sideways acceleration an edge can give, and the sideways speed at
 * which it starts to bite. A higher bite slides wider. */
const EDGE = 17;
const BITE = 8;
/** Steering pushes against the keel, which pulls the nearest end back into
 * line. The keel is weak, so the bar swings past it until it's caught. */
export const STEER = 14;
export const KEEL = 16;
/** How fast turning dies away by itself. */
export const SETTLE = 3;
/** Extra pull round a bend when the bar is well across its path. It turns
 * the path without slowing the bar, and peaks at about 60°. */
const HOOK = 3;
/** A swing counts as a throw once the bar is this far across its path. */
const THROWN = Math.SQRT1_2;

/**
 * A bar with momentum of its own and no front. Velocity is kept in the
 * road's frame. The road turns underneath and does not steer the bar.
 */
export class Soap {
  distance = 0;
  offset = 0;
  /** Speed along the road and across it. */
  along = 0;
  slip = 0;
  steer = 0;
  /** Which way the bar points, relative to the road. It isn't wrapped, so
   * a full spin interpolates smoothly. */
  yaw = 0;
  /** How fast the bar is turning, in rad/s. */
  turning = 0;
  /** Film under the leading edge, 0 to 1. */
  film = 0;
  boosts = 1;
  turbo = 0;
  flight = 0;
  /** Height along the sloping take-off board, supplied by the course. */
  ramp = 0;
  trickStart = 0;
  trickDirection = 1;
  sticky = 0;
  impact = 0;
  drifting = false;
  // These are true only for the step in which they happen.
  wallHit = false;
  landedTrick = false;
  boosted = false;
  thrown = false;
  private counted = false;
  private boostHeld = false;
  private here = pose();

  constructor(
    readonly handling: Handling = CLASSIC,
    /** The road's film, shared by every bar on it. */
    readonly coat?: Film,
  ) {}

  get speed() {
    return Math.hypot(this.along, this.slip);
  }
  /** Direction of travel, relative to the road. */
  get travel() {
    return this.speed > 0.5 ? Math.atan2(this.slip, this.along) : 0;
  }
  /** 0 when sliding end-on, 1 when broadside. */
  get broadside() {
    return this.speed > 0.5 ? Math.abs(Math.sin(this.yaw - this.travel)) : 0;
  }
  get altitude() {
    const t = this.flight / AIR_TIME;
    return this.ramp + t * (RAMP_HEIGHT + (1 - t) * 12.8);
  }

  recenter() {
    this.along = Math.min(this.speed, 11);
    this.slip = this.offset = this.yaw = this.turning = this.steer = 0;
    this.turbo = this.flight = this.ramp = this.trickStart = this.sticky = 0;
    this.drifting = false;
    this.impact = 0.42;
  }

  jump() {
    this.ramp = this.trickStart = 0;
    this.flight = AIR_TIME;
    this.accelerate(0.63, 2);
  }

  /** Boosts always push down the road, whichever way the bar points. */
  accelerate(duration: number, kick: number) {
    this.turbo = Math.max(this.turbo, duration * this.handling.burst);
    this.along += kick;
    this.sticky = 0;
  }

  hit(direction: number) {
    this.along *= 0.45;
    this.slip = direction * 8;
    this.turning = direction * 11;
    this.turbo = 0;
    this.impact = 0.68;
  }

  spill() {
    this.sticky = 0.69;
    this.turbo = 0;
  }

  private fly(input: Readonly<RacingInput>) {
    if (
      !this.trickStart &&
      this.flight > AIR_TIME - TRICK_WINDOW &&
      input.drift
    ) {
      this.trickStart = this.flight;
      this.trickDirection = Math.sign(input.steer || this.slip || 1);
    }
    this.flight = Math.max(0, this.flight - DT);
    if (!this.flight && this.trickStart) {
      this.trickStart = 0;
      this.landedTrick = true;
      this.accelerate(0.86, 3.5);
    }
  }

  step(loop: Loop, input: Readonly<RacingInput>) {
    const bend = loop.sample(this.distance, this.here).bend;
    this.wallHit = this.landedTrick = this.boosted = this.thrown = false;
    this.impact = Math.max(0, this.impact - DT);
    this.turbo = Math.max(0, this.turbo - DT);
    this.sticky = Math.max(0, this.sticky - DT);
    if (this.flight > 0) this.fly(input);
    if (input.boost && !this.boostHeld && this.boosts > 0) {
      this.boosts--;
      this.accelerate(1.17, 5);
      this.boosted = true;
    }
    this.boostHeld = input.boost;
    this.steer += (input.steer - this.steer) * Math.min(1, 14 * DT);

    const air = this.flight > 0;
    const speed = this.speed;
    const travel = this.travel;
    // Read the road ahead of the bar and coat the road behind it, so it
    // never slides on the film it is laying down.
    const film = (this.film =
      this.coat?.sample(
        this.distance + Math.cos(travel) * 2,
        this.offset + Math.sin(travel) * 2,
      ) ?? 0);

    const across = this.yaw - travel;
    const swing = (this.drifting = input.drift && !air);
    const keel =
      swing || air
        ? 0
        : KEEL * (1 - film * (1 - FILM_KEEL)) * Math.min(1, speed / 9);
    this.turning +=
      (this.steer * (swing ? SWING_STEER : STEER) -
        keel * Math.sin(2 * across) -
        this.turning * (swing ? SWING_SETTLE : SETTLE)) *
      DT;

    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    const sideways = this.slip * cos - this.along * sin;
    const dig = 1 + (DIG * Math.abs(sideways)) / Math.max(1, speed);
    const edge = air
      ? 0
      : (-EDGE *
          this.handling.grip *
          dig *
          (1 - film * (1 - FILM_GRIP)) *
          sideways) /
        Math.hypot(sideways, BITE);
    // Fade out as the path turns away from the road, or a bounce off a rail
    // could send the bar back the way it came.
    const forward = Math.max(0, Math.cos(travel));
    const hook =
      speed > 0.5
        ? (HOOK *
            forward *
            (edge / dig) *
            this.broadside ** 3 *
            Math.cos(across)) /
          speed
        : 0;

    // Either end can lead. Push along the bar towards whichever end is
    // further down the road. A bar knocked backwards is pushed forwards.
    const throttle = air ? 0 : input.throttle;
    const slowed = this.sticky > 0;
    const top = slowed
      ? SPILL_SPEED
      : (CRUISE * this.handling.speed) / CLASSIC.speed +
        FILM_SPEED * film +
        (this.turbo > 0 ? BOOST_SPEED : 0);
    const back = Math.max(0, -this.along);
    const ahead = this.along + back * 4 + 6;
    const lead =
      (ahead * cos + this.slip * sin) /
      Math.max(1, Math.hypot(ahead, this.slip));
    const push =
      throttle *
      PUSH *
      Math.max(0, top - speed + back) *
      (0.15 + 0.85 * lead * lead);
    const drive = push * Math.sign(lead || 1);
    // Pinned square against a rail, a push along the bar goes nowhere.
    const nudge =
      throttle * (1 - lead * lead) * clamp(4 - this.along, 0, 8) * 3;
    const drag = air
      ? 0
      : slowed
        ? Math.max(0, speed - top) * SPILL_DRAG
        : throttle
          ? Math.max(0, speed - top) * 0.6
          : speed * (0.3 - 0.18 * film);
    const slow = speed > 0.01 ? drag / speed : 0;

    const pace = this.along / (1 - clamp(this.offset * bend, -0.6, 0.6));
    const turn = bend * pace;
    const slack = air ? 0 : 1 - CAMBER;
    this.along +=
      (drive * cos +
        nudge -
        edge * sin -
        slow * this.along +
        turn * this.slip -
        hook * this.slip -
        this.here.slope * 14) *
      DT;
    this.slip +=
      (drive * sin +
        edge * cos -
        slow * this.slip +
        hook * this.along -
        turn * this.along * slack) *
      DT;
    this.yaw += (this.turning - turn * slack) * DT;
    this.offset += this.slip * DT;
    this.distance += pace * DT;

    this.touchRail(loop.width);

    const wide = this.broadside;
    if (!swing) this.counted = false;
    else if (!this.counted && wide > THROWN) this.counted = this.thrown = true;
    if (air) return;
    this.coat?.smear(
      this.distance - Math.cos(travel) * 1.2,
      this.offset - Math.sin(travel) * 1.2,
      HALF_WIDTH + (HALF_LENGTH - HALF_WIDTH) * wide,
      this.speed * DT,
      TRAIL + (SCRUB_TRAIL - TRAIL) * wide,
    );
  }

  private touchRail(width: number) {
    const reach =
      Math.abs(Math.sin(this.yaw)) * HALF_LENGTH +
      Math.abs(Math.cos(this.yaw)) * HALF_WIDTH;
    const limit = width / 2 - reach;
    if (Math.abs(this.offset) <= limit) return;
    const side = Math.sign(this.offset);
    this.offset = side * limit;
    const into = this.slip * side;
    if (into <= 0) return;
    this.slip = -side * into * RAIL_BOUNCE;
    this.along *= 1 - clamp(into * RAIL_COST, 0.01, 0.55);
    // The bar slaps flat, whichever end is nearer. Light touches turn it
    // less.
    const askew = this.yaw - Math.PI * Math.round(this.yaw / Math.PI);
    this.turning +=
      (-askew * RAIL_FLAT - this.turning) * Math.min(1, into * 0.25);
    if (into > 3 && this.impact === 0) {
      this.wallHit = true;
      this.impact = 0.38;
    }
  }
}

// Elliptical contact in the plane of the track. Resolve overlap sideways
// even when the soaps are already separating. Transfer leftover correction
// at a guardrail to the other bar without changing either one's lap distance.
export function bump(a: Soap, b: Soap, lapLength: number, width: number) {
  let gap = a.distance - b.distance;
  gap -= Math.round(gap / lapLength) * lapLength;
  const lateral = a.offset - b.offset;
  if (
    Math.abs(gap) >= 2.54 ||
    Math.abs(lateral) >= 2.32 ||
    Math.abs(a.altitude - b.altitude) > 1.05
  )
    return false;
  const depth = 2.32 * Math.sqrt(1 - (gap / 2.54) ** 2) - Math.abs(lateral);
  if (depth <= 0) return false;
  const side = lateral < 0 ? -1 : 1;
  const limit = width * 0.5 - BAR_RADIUS;
  const correction = Math.min(depth, 0.62);
  const roomA = limit - a.offset * side;
  const roomB = limit + b.offset * side;
  const shift = clamp(correction * 0.5, correction - roomB, roomA);
  a.offset += side * shift;
  b.offset -= side * (correction - shift);
  const closing = (b.slip - a.slip) * side;
  if (closing < 0) return false;
  const j = side * clamp(2 + closing * 0.62, 2, 9);
  a.slip += j;
  b.slip -= j;
  const chase = gap > 0 ? b.along - a.along : a.along - b.along;
  if (chase > 0) {
    const n = Math.sign(gap) * chase * 0.25;
    a.along += n;
    b.along -= n;
  }
  return true;
}

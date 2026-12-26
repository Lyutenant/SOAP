import { clamp } from "@soap/shared";
import { PHYSICS_STEP_SECONDS as DT } from "./fixedStep";
import { pose, type Loop } from "./loop";

export interface RacingInput {
  steer: number;
  throttle: number;
  brake: boolean;
  drift: boolean;
  boost: boolean;
}
export function racingInput(): RacingInput {
  return { steer: 0, throttle: 0, brake: false, drift: false, boost: false };
}
export interface Handling {
  speed: number;
  grip: number;
  burst: number;
}

export const CLASSIC: Handling = { speed: 30, grip: 1, burst: 1 };
export const MINI_CHARGE = 0.42;
export const FULL_CHARGE = 1.04;
/** Road turn, in rad/s, where a drift starts to charge and where it peaks. */
export const CORNER_START = 0.4;
export const CORNER_FULL = 0.9;
export const CORNER_GAIN = 1.6;
export const BOOST_CAP = 3;
export const BAR_RADIUS = 1.02;
export const AIR_TIME = 0.94;
export const RAMP_HEIGHT = 0.93;
export const TRICK_WINDOW = 0.49;

const approach = (current: number, target: number, rate: number) =>
  current + (target - current) * Math.min(1, rate * DT);

/**
 * Integrate in the ribbon's tangent frame. Forward momentum, lateral slip
 * and yaw respond at different rates. Guidance follows the broad arc of
 * the course but leaves uncompensated inertia pulling toward the outside.
 * The visible bar can yaw past the direction it's actually moving.
 */
export class Slider {
  distance = 0;
  offset = 0;
  speed = 0;
  slip = 0;
  steer = 0;
  yaw = 0;
  charge = 0;
  boosts = 1;
  turbo = 0;
  flight = 0;
  /** Height along the sloping take-off board, supplied by the course. */
  ramp = 0;
  trickStart = 0;
  trickDirection = 1;
  landedTrick = false;
  sticky = 0;
  impact = 0;
  spin = 0;
  drifting = false;
  driftSign = 0;
  wallHit = false;
  /** 1/2 mini or full drift release, 3 bottle boost. Cleared each step. */
  released = 0;
  private boostHeld = false;
  private road = pose();

  constructor(readonly handling: Handling = CLASSIC) {}

  get altitude() {
    const t = this.flight / AIR_TIME;
    return this.ramp + t * (RAMP_HEIGHT + (1 - t) * 12.8);
  }

  recenter() {
    this.speed = Math.min(this.speed, 11);
    this.slip = this.offset = this.yaw = this.steer = 0;
    this.charge =
      this.turbo =
      this.flight =
      this.ramp =
      this.trickStart =
      this.spin =
      this.sticky =
        0;
    this.drifting = false;
    this.impact = 0.42;
  }

  jump() {
    this.ramp = this.trickStart = 0;
    this.flight = AIR_TIME;
    this.accelerate(0.63, 4);
  }

  accelerate(duration: number, kick: number) {
    this.turbo = Math.max(this.turbo, duration * this.handling.burst);
    this.speed = Math.min(this.speed + kick, this.handling.speed + 17);
    this.sticky = 0;
  }

  hit(direction: number) {
    this.speed *= 0.55;
    this.charge = this.turbo = 0;
    this.impact = 0.68;
    this.slip = direction * 8;
    this.spin = direction * 0.57;
  }

  step(loop: Loop, input: Readonly<RacingInput>) {
    const p = loop.sample(this.distance, this.road);
    const tune = this.handling;
    this.wallHit = false;
    this.released = 0;
    this.turbo = Math.max(0, this.turbo - DT);
    this.sticky = Math.max(0, this.sticky - DT);
    this.landedTrick = false;
    if (this.flight > 0) {
      if (
        !this.trickStart &&
        this.flight > AIR_TIME - TRICK_WINDOW &&
        input.drift &&
        !input.brake
      ) {
        this.trickStart = this.flight;
        this.trickDirection = Math.sign(input.steer || this.slip || 1);
      }
      this.flight = Math.max(0, this.flight - DT);
      if (!this.flight && this.trickStart) {
        this.trickStart = 0;
        if (!input.brake) {
          this.landedTrick = true;
          this.accelerate(0.86, 7);
        }
      }
    }
    this.spin = Math.sign(this.spin) * Math.max(0, Math.abs(this.spin) - DT);
    this.impact = Math.max(0, this.impact - DT);
    if (input.boost && !this.boostHeld && this.boosts > 0) {
      this.boosts--;
      this.accelerate(1.17, 10);
      this.released = 3;
    }
    this.boostHeld = input.boost;

    const air = this.flight > 0;
    const grip = tune.grip;
    const slow = this.sticky > 0;
    const speed = this.speed;
    this.steer = approach(this.steer, input.steer, input.steer === 0 ? 14 : 11);
    const turn = Math.abs(this.steer);
    this.drifting =
      !air &&
      input.drift &&
      !input.brake &&
      speed > 11 &&
      !slow &&
      this.spin === 0;
    if (this.drifting && turn > 0.23) {
      if (this.driftSign * this.steer < 0) this.charge *= 0.83;
      this.driftSign = Math.sign(this.steer);
      // Only steering into a real bend builds charge. Weaving down a
      // straight with drift held earns nothing.
      const into = this.driftSign * p.bend * speed;
      const corner =
        CORNER_GAIN *
        clamp((into - CORNER_START) / (CORNER_FULL - CORNER_START), 0, 1);
      this.charge = Math.min(
        FULL_CHARGE,
        this.charge + DT * (0.48 + 0.8 * turn) * corner,
      );
    } else if (!air) {
      if (this.charge >= MINI_CHARGE && !input.brake && !slow) {
        const full = this.charge >= FULL_CHARGE;
        this.released = full ? 2 : 1;
        this.accelerate(full ? 1.08 : 0.56, full ? 9 : 5);
      }
      this.charge = 0;
    }

    const drift = this.drifting;
    const steerPower = (drift ? 0.535 : 0.441) * (0.83 + grip * 0.17);
    const angularSpeed = clamp(p.bend * speed, -1.9, 1.9);
    const yawTarget =
      this.steer * steerPower - clamp(angularSpeed * 0.136, -0.24, 0.24);
    this.yaw = approach(this.yaw, yawTarget, air ? 3.4 : drift ? 6.8 : 9.8);
    // Holding a slide loosens grip. Letting go catches it, with enough
    // residual velocity for small counter-steering corrections.
    const friction =
      (input.brake ? 13 : air ? 2.5 : drift ? 4.15 : 7.45) * grip;
    const lateralTarget = Math.sin(this.yaw) * speed;
    this.slip +=
      ((lateralTarget - this.slip) * friction -
        angularSpeed * speed * (drift ? 0.61 : 0.49)) *
      DT;
    this.offset += this.slip * DT;

    const limit = loop.width * 0.5 - BAR_RADIUS;
    if (Math.abs(this.offset) > limit) {
      const dir = Math.sign(this.offset);
      this.offset = dir * limit;
      if (this.impact === 0) {
        this.speed *=
          1 - clamp(0.157 + Math.abs(this.slip) * 0.012, 0.17, 0.39);
        this.wallHit = true;
        this.impact = 0.38;
        this.turbo = 0;
        this.charge = 0;
      }
      this.slip = -dir * Math.max(4.8, Math.abs(this.slip) * 0.51);
      this.yaw = -dir * 0.21;
    }

    // Coasting never strands a bar. Braking adds grip and overrides boost.
    const thrust = 0.59 + 0.41 * input.throttle;
    const target = input.brake
      ? 5
      : slow
        ? 14
        : this.turbo > 0
          ? tune.speed + 14
          : tune.speed * thrust;
    const rate = input.brake
      ? 3.45
      : slow
        ? 3.8
        : this.turbo > 0
          ? 3.6
          : this.speed < target
            ? 1.68
            : 1.33;
    this.speed = approach(this.speed, target, rate);
    this.speed = Math.max(
      0,
      this.speed - (p.slope * 14 + turn * turn * (drift ? 4.6 : 2.4)) * DT,
    );
    // The inside line takes less distance than the outside. Bound this
    // correction where the osculating radius is close to the road width.
    const line = 1 - clamp(this.offset * p.bend, -0.207, 0.207);
    const forward =
      this.speed / Math.hypot(1, this.slip / Math.max(this.speed, 1));
    this.distance += (DT * forward) / line;
  }
}

// Elliptical contact in the plane of the track. Resolve overlap sideways
// even when the soaps are already separating. Transfer leftover correction
// at a guardrail to the other bar without changing either one's lap distance.
export function bump(a: Slider, b: Slider, lapLength: number, width: number) {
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
  const chase = gap > 0 ? b.speed - a.speed : a.speed - b.speed;
  if (chase > 0) {
    const n = Math.sign(gap) * chase * 0.25;
    a.speed += n;
    b.speed -= n;
  }
  return true;
}

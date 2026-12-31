import { clamp } from "@soap/shared";

import { PHYSICS_STEP_SECONDS as DT } from "./fixedStep";
import { wrap, type Pose, type Road } from "./road";
import { frame, type Path, type Stretch } from "./path";
import type { RacingInput, Soap } from "./soap";

/** The pull that `Soap` already uses on slopes. */
const GRAVITY = 14;
/** Extra pull down a drop. With the usual pull a drop hardly changes the bar's
 * speed, so it doesn't feel like one. */
const DIVE = 16;
/** What the water pulls the bar towards where it enters and where it leaves. It
 * hits hard at the bottom and eases off before the turn at the top. */
export const JET_SPEED = 90;
export const JET_TOP = 72;
/** How much slower the water is at the edges. */
export const JET_EDGE = 25;
/** How hard it pulls. Higher gets there sooner. */
const JET_PULL = 4;
/** A slower bar gets a push off the edge, or it would crawl through the air. */
export const LEAP_SPEED = 35;
/** Sliding. The bar needs a high grip to hold a bend at this speed, but that
 * also straightens it and makes a slide brake nearly three times as hard as on
 * the grip that `Soap` was made for. These give the slide back. Angles are across the bar's path. */
/** How hard a held key swings the back out in a bend, and how far. */
const TAIL = 16;
const TAIL_ANGLE = 0.8;
/** Bends gentler than 150 m don't count, and from 50 m they count in full. */
const BEND_FROM = 1 / 150;
const BEND_FULL = 1 / 50;
/** A throw stops swinging round about here. */
const THROW_ANGLE = 0.8;
const CATCH = 40;
const CATCH_SETTLE = 6;
/** Share of the speed lost in a slide that comes back, and how sideways the
 * bar has to be. */
const KEEP = 0.7;
const KEEP_FROM = 0.3;
const KEEP_FULL = 0.6;
/** Nearer to a rail than this the bar could be touching it, and a rail must
 * cost speed. */
const RAIL_ROOM = 1.6;

/** Extra push for a soap on the mark of another one. */
const TOW = 8;

/** Push of the water from a tap, and how far it runs down the road. */
const STREAM = 14;
export const STREAM_LENGTH = 36;
/** What toothpaste slows a bar down to, how hard, and half its length. */
const PASTE_SPEED = 28;
const PASTE_DRAG = 2;
export const PASTE_REACH = 4.2;
/** Share of its speed that a bar keeps when it hits something. */
const HIT_KEEP = 0.5;
/** How hard that throws it aside. At this grip a harder knock swings it into the
 * rail before anyone can catch it. */
const HIT_KNOCK = 0.3;
/** A roll has to start in this first part of a leap, or it wouldn't be done
 * before the landing. */
const ROLL_BEFORE = 0.5;

/**
 * A road that climbs, banks and leaps, with water that carries the bar up.
 * `Soap` only knows how a bar slides. Everything that the road does to it acts
 * from outside.
 */
export class Ride implements Road {
  readonly length: number;
  private readonly here = frame();

  constructor(
    readonly path: Path,
    readonly width: number,
    readonly jets: readonly Stretch[] = [],
    readonly leaps: readonly Stretch[] = [],
  ) {
    this.length = path.length;
  }

  /** Bend is measured within the surface, so a bank already takes its share.
   * Slope is the pull of gravity along the surface. */
  sample(distance: number, out: Pose, offset = 0) {
    const { at, forward, bend } = this.path.sample(distance, this.here, offset);
    out.x = at[0];
    out.y = at[1];
    out.z = at[2];
    out.yaw = Math.atan2(forward[0], forward[2]);
    out.slope = forward[1];
    out.bend = bend;
    return out;
  }

  /** One fixed step of a bar on this road. `towed` is whether it's on the mark
   * of another one. */
  step(soap: Soap, input: Readonly<RacingInput>, towed = false) {
    const { path } = this;
    const before = soap.distance;
    const leap = path.find(before, this.leaps);
    const gap = leap !== undefined;
    // A roll off a ramp ends with its flight instead.
    const landed = !gap && !soap.flight && soap.trickStart > 0;
    if (gap) {
      if (!soap.gap) soap.along = Math.max(soap.along, LEAP_SPEED);
      if (input.drift && this.canRoll(soap)) {
        soap.trickStart = before;
        soap.trickDirection = Math.sign(input.steer || soap.slip || 1);
      }
    } else {
      const { right, forward, bend } = path.sample(before, this.here);
      soap.slip -= right[1] * GRAVITY * DT;
      soap.along += Math.max(0, -forward[1]) * DIVE * DT;
      if (towed) soap.along += input.throttle * TOW * DT;
      this.swing(soap, input, bend);
      const jet = path.find(before, this.jets);
      if (jet) {
        const from = path.marks[jet[0]]!,
          to = path.marks[jet[1]]!;
        const up = (wrap(before, path.length) - from) / (to - from);
        const side = clamp(Math.abs(soap.offset) / (this.width / 2), 0, 1);
        const flow =
          JET_SPEED - (JET_SPEED - JET_TOP) * up - JET_EDGE * side * side;
        soap.along += JET_PULL * (flow - soap.along) * DT;
      }
    }
    soap.gap = gap;
    const { speed } = soap;
    soap.step(this, input);
    if (gap) this.stayOverLanding(soap);
    else this.keepSpeed(soap, speed);
    if (landed) soap.landRoll();
  }

  /** One step in the water of a tap. */
  carry(soap: Soap) {
    soap.along += STREAM * DT;
  }
  smear(soap: Soap) {
    soap.spill(PASTE_SPEED, PASTE_DRAG);
  }
  strike(soap: Soap, direction: number) {
    soap.hit(direction, HIT_KEEP, HIT_KNOCK);
  }

  /** Share of a leap that lies behind. */
  private flown(distance: number, [from, to]: Stretch) {
    const { marks, length } = this.path;
    return (
      (wrap(distance, length) - marks[from]!) / (marks[to]! - marks[from]!)
    );
  }

  /** Whether Space would start a roll now. */
  canRoll({ distance, trickStart }: Soap) {
    const leap = this.path.find(distance, this.leaps);
    return !!leap && !trickStart && this.flown(distance, leap) < ROLL_BEFORE;
  }

  /** Share of its roll that a bar in the air has done. */
  rolled({ distance, trickStart, flight }: Soap) {
    if (flight > 0 && trickStart) return 1 - flight / trickStart;
    const leap = trickStart > 0 && this.path.find(distance, this.leaps);
    if (!leap) return 0;
    const from = this.flown(trickStart, leap);
    return (this.flown(distance, leap) - from) / (1 - from);
  }

  /** Back to the middle of the road, or to the edge of the leap. */
  recover(soap: Soap) {
    const { path } = this;
    const leap = path.find(soap.distance, this.leaps);
    soap.recenter();
    if (!leap) return;
    const lap = Math.floor(soap.distance / path.length) * path.length;
    soap.distance = lap + path.marks[leap[0]]! - 0.5;
  }

  private swing(soap: Soap, input: Readonly<RacingInput>, bend: number) {
    // Either end can lead, so count from the nearer one.
    const turned = soap.yaw - soap.travel;
    const across = turned - Math.PI * Math.round(turned / Math.PI);
    if (input.drift) {
      const over = Math.abs(across) - THROW_ANGLE;
      if (over > 0)
        soap.turning -=
          (Math.sign(across) * CATCH * over + CATCH_SETTLE * soap.turning) * DT;
    } else if (input.steer * bend > 0) {
      const corner = clamp(
        (Math.abs(bend) - BEND_FROM) / (BEND_FULL - BEND_FROM),
        0,
        1,
      );
      const left = clamp(1 - (across * input.steer) / TAIL_ANGLE, 0, 1);
      soap.turning += input.steer * TAIL * left * corner * DT;
    }
  }

  private keepSpeed(soap: Soap, before: number) {
    const lost = before - soap.speed;
    if (lost <= 0 || soap.speed < 5 || soap.sticky > 0) return;
    if (Math.abs(soap.offset) > this.width / 2 - RAIL_ROOM) return;
    const wide = (soap.broadside - KEEP_FROM) / (KEEP_FULL - KEEP_FROM);
    const back = 1 + (KEEP * clamp(wide, 0, 1) * lost) / soap.speed;
    soap.along *= back;
    soap.slip *= back;
  }

  private stayOverLanding(soap: Soap) {
    const limit = this.width / 2 - 1.3;
    if (Math.abs(soap.offset) <= limit) return;
    soap.offset = clamp(soap.offset, -limit, limit);
    soap.slip = 0;
  }
}

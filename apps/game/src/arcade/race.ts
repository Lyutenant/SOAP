import {
  Soap,
  Marks,
  Path,
  Ride,
  bump,
  racingInput,
  wrap,
  BOOST_CAP,
  CLASSIC,
  PASTE_REACH,
  RAMP_HEIGHT,
  STREAM_LENGTH,
  PHYSICS_STEP_SECONDS as DT,
} from "@soap/physics";
import type { Handling, RacingInput } from "@soap/physics";
import type { Circuit, Feature } from "@soap/track-schema";
import { bars, type Difficulty } from "./catalog";
import { driveRival } from "./rivals";
import { thingOf } from "./rooms";

export type Moment =
  | "bump"
  | "hit"
  | "pad"
  | "pickup"
  | "jump"
  | "land"
  | "trick"
  | "sticky"
  | "turbo"
  | "lap"
  | "finish"
  | "reset";
export const FIELD_SIZE = 6;
const start = -16;
/** Length of a ramp, and how far before its place a bar leaves it. */
export const RAMP_LENGTH = 12.6;
export const RAMP_LIP = 1.5;
/** How far a bar rises or falls in a step when it takes a ramp from the side. */
const RAMP_STEP = 0.3;
/** How far a bar reaches to each side. */
const BAR_REACH = 0.74;
/** Balls in a row, and how wide each is. */
export const ROW = 5;
export const BALL = 1.5;

/** The height of a ramp, so many metres before its place. */
function rampHeight(gap: number) {
  return RAMP_HEIGHT * Math.min(1, 1 - (gap - RAMP_LIP) / RAMP_LENGTH);
}

function featureWidth(kind: Feature) {
  switch (kind) {
    case "pad":
      return 4.6;
    case "ramp":
      return 8.4;
    case "sticky":
      return 5.5;
    case "bubble":
      return 1.45;
    default:
      return 2.8;
  }
}

/** How far before and behind its place a feature counts. */
function featureReach(kind: Feature): [before: number, behind: number] {
  switch (kind) {
    case "ramp":
      return [RAMP_LENGTH + RAMP_LIP, 1.4];
    case "pad":
      // The water lands here and runs on down the road.
      return [1, STREAM_LENGTH];
    case "sticky":
      return [PASTE_REACH, PASTE_REACH];
    case "bubble":
      return [1.6, 1.4];
    default:
      return [2.04, 1.4];
  }
}

export class Obstacle {
  readonly at: number;
  halfWidth: number;
  readonly before: number;
  readonly behind: number;
  readonly home: number;
  amplitude: number;
  offset: number;
  /** Half the width of a row of balls that hangs still, or 0. */
  private rest = 0;
  constructor(
    readonly kind: Feature,
    place: number,
    lane: number,
    loop: Ride,
  ) {
    this.home = this.offset = lane * loop.width * 0.5;
    this.at = place * 0.001 * loop.length;
    this.halfWidth = featureWidth(kind) * 0.5;
    [this.before, this.behind] = featureReach(kind);
    this.amplitude = kind === "sweep" ? loop.width * 0.321 : 0;
  }
  /** Turns it into a row of balls. One of them is always out, as far as other
   * things go, and the road is closed from there to the far end of the row. */
  hang() {
    this.rest = (ROW * BALL) / 2;
    this.amplitude = (this.amplitude + this.halfWidth - this.rest) / 2;
  }
  /** The middle of what's in the way. */
  lane(time: number) {
    return this.amplitude
      ? this.home + this.amplitude * Math.sin(time * 1.71 + this.at)
      : this.home;
  }
  /** Half the width of it, when its middle is there. */
  half(lane: number) {
    return this.rest ? this.rest + Math.abs(lane - this.home) : this.halfWidth;
  }
  /** Whether it's in the way of a bar. Between the ball that's out and the
   * others there's room, for whoever dares. */
  blocks(lane: number) {
    const { rest, offset, home } = this;
    if (Math.abs(lane - offset) > this.halfWidth + BAR_REACH) return false;
    if (!rest) return true;
    const side = offset < home ? -1 : 1;
    const past = (lane - home) * side - (rest - BALL);
    return past < BAR_REACH || past > 2 * (offset - home) * side - BAR_REACH;
  }
  /** Which way it knocks a bar that hits it: 1 is right. */
  push(lane: number) {
    const { rest, offset, home } = this;
    const side = offset < home ? -1 : 1;
    const past = (lane - home) * side - (rest - BALL);
    // In the gap, a bar hits the ball that's out.
    const ball = 2 * offset - home + side * (rest - BALL / 2);
    return lane >= (rest && past >= BAR_REACH ? ball : offset) ? 1 : -1;
  }
  move(time: number) {
    this.offset = this.lane(time);
    this.halfWidth = this.half(this.offset);
  }
}

export class Competitor {
  readonly bar: Soap;
  readonly input = racingInput();
  readonly taken: Int16Array;
  readonly lapTimes: number[] = [];
  lapStart = 0;
  finish = 0;
  pickups = 0;
  /** Throws with Space. Saved profiles call them drifts. */
  drifts = 0;
  tricks = 0;
  crashes = 0;
  /** In the water of a tap. */
  carried = false;
  lastReset = -1;
  constructor(
    readonly skin: number,
    readonly grid: number,
    featureCount: number,
    handling: Handling,
  ) {
    this.bar = new Soap(handling);
    this.bar.distance = start + Math.ceil(grid / 2) * 4.25;
    this.bar.offset = grid === 0 ? 0 : grid % 2 === 1 ? -3.56 : 3.56;
    this.taken = new Int16Array(featureCount).fill(-1);
  }
}

export class Race {
  readonly loop: Ride;
  /** What each soap leaves on the road. It lasts only a second. */
  readonly marks: Marks;
  readonly features: Obstacle[];
  readonly field: Competitor[] = [];
  readonly player: Competitor;
  readonly finishLine: number;
  readonly order: Competitor[] = [];
  ticks = 0;
  private bumpDelay = 0;
  /** `thing` is what the player touched, if anything. */
  onMoment: (event: Moment, thing?: Obstacle) => void = () => {};

  constructor(
    readonly track: Circuit,
    skin: number,
    readonly difficulty: Difficulty,
    readonly solo = false,
    grid?: number[],
    /** A whole number. The same seed always gives the same rivals. */
    readonly seed = 0,
  ) {
    const { points, width, ride } = track;
    this.loop = new Ride(new Path(points), width, ride.jets, ride.leaps);
    this.marks = new Marks(this.loop, solo ? 1 : FIELD_SIZE);
    this.finishLine = this.loop.length * track.laps;
    this.features = track.features.map(
      ([kind, place, lane]) => new Obstacle(kind, place, lane, this.loop),
    );
    for (const f of this.features) {
      if (f.kind === "sweep" && thingOf(track.room, f, this.features).row)
        f.hang();
      f.move(0);
    }
    this.player = this.enter(skin, 0);
    this.field.push(this.player);
    if (!solo) {
      for (let i = 1; i < FIELD_SIZE; i++) {
        const style = grid?.[i] ?? (skin + 3 * i) % bars.length;
        this.field.push(this.enter(style, i));
      }
    }
    this.order.push(...this.field);
    this.rank();
  }

  private enter(skin: number, grid: number) {
    const { ride } = this.track;
    const { handling } = bars[skin]!;
    const { speed, grip } = handling;
    return new Competitor(skin, grid, this.features.length, {
      ...handling,
      speed: (speed * ride.speed) / CLASSIC.speed,
      grip: grip * ride.grip,
    });
  }

  get elapsed() {
    return this.ticks * DT;
  }
  get position() {
    return this.order.indexOf(this.player) + 1;
  }
  /** Whether the player is on the mark of another soap. */
  get towed() {
    return !this.player.finish && this.marks.leaders[0]! >= 0;
  }
  get lap() {
    return Math.min(this.track.laps, 1 + this.player.lapTimes.length);
  }

  resetLine() {
    const p = this.player;
    if (p.finish || this.elapsed - p.lastReset < 1) return;
    p.lastReset = this.elapsed;
    this.marks.wipe(0);
    this.loop.recover(p.bar);
    this.onMoment("reset");
  }

  /** How high a ramp is under a bar, or 0 without one. */
  rampUnder({ distance, offset }: Soap) {
    const s = wrap(distance, this.loop.length);
    const ramp = this.features.find(
      (f) =>
        f.kind === "ramp" &&
        s >= f.at - f.before &&
        s <= f.at + f.behind &&
        Math.abs(offset - f.offset) <= f.halfWidth + BAR_REACH,
    );
    return ramp ? rampHeight(ramp.at - s) : 0;
  }

  // Gate taken per competitor, per lap. Finished or missed pickups never
  // respawn merely because a racer hits reset or the camera turns around.
  private interact(r: Competitor) {
    const { bar } = r;
    const { ramp } = bar;
    bar.ramp = Math.max(0, ramp - RAMP_STEP);
    r.carried = false;
    if (bar.distance < 0) return;
    const lap = Math.floor(bar.distance / this.loop.length);
    const s = bar.distance - lap * this.loop.length;
    for (let i = 0; i < this.features.length; i++) {
      const f = this.features[i]!;
      const gap = f.at - s;
      if (gap > f.before || gap < -f.behind) continue;
      if (!f.blocks(bar.offset)) continue;
      if (f.kind === "pad") {
        this.loop.carry(bar);
        r.carried = true;
      }
      if (r.taken[i] === lap) continue;
      if (f.kind === "bubble") {
        if (bar.boosts === BOOST_CAP) continue;
        bar.boosts++;
        r.pickups++;
        if (r === this.player) this.onMoment("pickup", f);
      } else if (bar.flight > 0) continue;
      else if (f.kind === "pad") {
        if (r === this.player) this.onMoment("pad", f);
      } else if (f.kind === "ramp") {
        if (gap > RAMP_LIP) {
          bar.ramp = Math.min(rampHeight(gap), ramp + RAMP_STEP);
          continue;
        }
        // Whoever came from the side too late to climb it just slides on.
        if (ramp < RAMP_HEIGHT - RAMP_STEP) continue;
        bar.jump();
        if (r === this.player) this.onMoment("jump");
      } else if (f.kind === "sticky") {
        this.loop.smear(bar);
        if (r === this.player) this.onMoment("sticky", f);
      } else if (!bar.impact) {
        this.loop.strike(bar, f.push(bar.offset));
        r.crashes++;
        if (r === this.player) this.onMoment("hit", f);
      }
      r.taken[i] = lap;
    }
  }

  private rank() {
    // The six-place field is almost sorted after each fixed step.
    for (let i = 1; i < this.order.length; i++) {
      const racer = this.order[i]!;
      let j = i;
      while (j > 0) {
        const prev = this.order[j - 1]!;
        const ahead = racer.finish
          ? !prev.finish || racer.finish < prev.finish
          : !prev.finish && racer.bar.distance > prev.bar.distance;
        if (!ahead) break;
        this.order[j] = prev;
        j--;
      }
      this.order[j] = racer;
    }
  }

  step(input: Readonly<RacingInput>) {
    if (this.player.finish) return;
    this.ticks++;
    this.advance(input, this.elapsed);
    if (this.player.finish) this.onMoment("finish");
  }

  /** Continue the remaining field at fixed steps for the results board.
   * The human clock, recording and placing are already final. */
  settle() {
    if (!this.player.finish || this.solo) return;
    const last = this.order.length - 1;
    for (let i = 1; !this.order[last]!.finish && i <= 10800; i++) {
      this.advance(this.player.input, (this.ticks + i) * DT);
    }
  }

  private advance(input: Readonly<RacingInput>, elapsed: number) {
    this.bumpDelay = Math.max(0, this.bumpDelay - DT);
    for (const f of this.features) f.move(elapsed);
    for (const r of this.field) {
      if (r.finish) {
        this.marks.lay(r.grid, r.bar, true);
        continue;
      }
      const bar = r.bar;
      const air = bar.flight > 0 || bar.gap;
      const before = bar.distance;
      if (r !== this.player) driveRival(r, this, elapsed);
      const keys = r === this.player ? input : r.input;
      this.loop.step(bar, keys, this.marks.find(r.grid, bar));
      this.marks.lay(r.grid, bar, r.carried);
      if (bar.thrown) r.drifts++;
      if (bar.wallHit) r.crashes++;
      if (bar.landedTrick) r.tricks++;
      if (r === this.player) {
        if (bar.wallHit) this.onMoment("bump");
        else if (bar.landedTrick) this.onMoment("trick");
        else if (bar.boosted) this.onMoment("turbo");
        else if (air && !bar.flight && !bar.gap) this.onMoment("land");
        else if (bar.gap && !air) this.onMoment("jump");
      }
      this.interact(r);
      const gate = (r.lapTimes.length + 1) * this.loop.length;
      if (bar.distance >= gate) {
        const time =
          elapsed - (DT * (bar.distance - gate)) / (bar.distance - before);
        r.lapTimes.push(time - r.lapStart);
        r.lapStart = time;
        if (gate >= this.finishLine) r.finish = time;
        else if (r === this.player) this.onMoment("lap");
      }
    }
    for (let i = 0; i < this.field.length; i++) {
      const a = this.field[i]!;
      if (a.finish) continue;
      for (let j = i + 1; j < this.field.length; j++) {
        const b = this.field[j]!;
        if (
          !b.finish &&
          bump(a.bar, b.bar, this.loop.length, this.loop.width) &&
          i === 0 &&
          !this.bumpDelay
        ) {
          this.onMoment("bump");
          this.bumpDelay = 0.61;
        }
      }
    }
    this.rank();
  }
}

import {
  Slider,
  Loop,
  pose,
  bump,
  racingInput,
  BOOST_CAP,
  RAMP_HEIGHT,
  wrap,
  PHYSICS_STEP_SECONDS as DT,
} from "@soap/physics";
import type { RacingInput } from "@soap/physics";
import { clamp } from "@soap/shared";
import type { Circuit, Feature } from "@soap/track-schema";
import { bars, type Difficulty } from "./catalog";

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
  | "drift"
  | "super"
  | "lap"
  | "finish"
  | "reset";
export const FIELD_SIZE = 6;
const start = -16;

export function featureWidth(kind: Feature) {
  switch (kind) {
    case "pad":
      return 4.6;
    case "ramp":
      return 5.3;
    case "sticky":
      return 5.5;
    case "bubble":
      return 1.45;
    default:
      return 2.8;
  }
}

export class Obstacle {
  readonly at: number;
  readonly halfWidth: number;
  readonly home: number;
  readonly amplitude: number;
  offset: number;
  constructor(
    readonly kind: Feature,
    place: number,
    lane: number,
    loop: Loop,
  ) {
    this.home = this.offset = lane * loop.width * 0.5;
    this.at = place * 0.001 * loop.length;
    this.halfWidth = featureWidth(kind) * 0.5;
    this.amplitude = kind === "sweep" ? loop.width * 0.321 : 0;
  }
  lane(time: number) {
    return this.amplitude
      ? this.home + this.amplitude * Math.sin(time * 1.71 + this.at)
      : this.home;
  }
}

export class Competitor {
  readonly bar: Slider;
  readonly input = racingInput();
  readonly taken: Int16Array;
  readonly lapTimes: number[] = [];
  lapStart = 0;
  finish = 0;
  pickups = 0;
  drifts = 0;
  tricks = 0;
  crashes = 0;
  lastReset = -1;
  constructor(
    readonly skin: number,
    readonly grid: number,
    featureCount: number,
  ) {
    this.bar = new Slider(bars[skin]!.handling);
    this.bar.distance = start + Math.ceil(grid / 2) * 4.25;
    this.bar.offset = grid === 0 ? 0 : grid % 2 === 1 ? -3.56 : 3.56;
    this.taken = new Int16Array(featureCount).fill(-1);
  }
}

// How hard rivals try. They press on when behind the player and ease off
// when ahead, but only through throttle, drifting and pickups.
const rivals: Record<
  Difficulty,
  { pace: number; chase: number; ease: number }
> = {
  Chill: { pace: 0.45, chase: 0.25, ease: 0.2 },
  Sport: { pace: 0.6, chase: 0.35, ease: 0.25 },
  Turbo: { pace: 0.8, chase: 0.2, ease: 0.35 },
};
const CHASE_RANGE = 30;
const RIVAL_SPACING = 8;

const preview = pose();
const near = pose();
// Opponents have the same grip, boost economy and collision hulls as the
// player. They see the next hazard and take different lines through a bend.
function drive(r: Competitor, world: Race, elapsed: number) {
  const { loop, features, difficulty, player, seed } = world;
  const bar = r.bar;
  const id = r.grid;
  const { pace, chase, ease } = rivals[difficulty];
  // The seed rotates which grid slot is strongest. Each strength holds its
  // own place around the player so the pack spreads out along the road.
  const strength = (id - 1 + seed) % (FIELD_SIZE - 1);
  const gap = player.finish
    ? 0
    : player.bar.distance - bar.distance - (strength - 2) * RIVAL_SPACING;
  const pull = clamp(gap / CHASE_RANGE, -1, 1) * (gap > 0 ? chase : ease);
  const skill = clamp(pace - strength * 0.03 + pull, 0, 1);
  const now = loop.sample(bar.distance, near);
  const look = loop.sample(bar.distance + bar.speed * 0.31, preview);
  const bend = 0.42 * now.bend + 0.58 * look.bend;
  const base = Math.sin(id * 57 + seed + elapsed * (0.7 + id * 0.017));
  let lane =
    base * (1.35 + 0.3 * id) +
    clamp(bend * 62, -2.7, 2.7) +
    (id === 1 ? -0.7 : 0.25);
  let nearest = 26;
  const position = wrap(bar.distance, loop.length);
  for (let i = 0; i < features.length; i++) {
    const f = features[i]!;
    const ahead = wrap(f.at - position, loop.length);
    if (ahead > nearest || ahead < 0.45) continue;
    const distance = f.lane(elapsed + ahead / Math.max(bar.speed, 8));
    const diff = lane - distance;
    if (f.kind === "block" || f.kind === "sweep" || f.kind === "sticky") {
      if (Math.abs(diff) < f.halfWidth + 1.5) {
        const side =
          Math.abs(distance) > 1.9 ? -Math.sign(distance) : diff > 0 ? 1 : -1;
        lane = distance + side * (f.halfWidth + 1.9);
        nearest = ahead;
      }
    } else if (Math.abs(diff) < 3.9 && skill > 0.44) {
      lane = distance;
      nearest = ahead;
    }
  }
  lane = clamp(lane, 1.95 - loop.width * 0.5, loop.width * 0.5 - 1.95);
  const turn = bend * bar.speed;
  const correction = (lane - bar.offset - bar.slip * 0.27) * 0.183;
  const reaction = base * (1 - skill) * 0.37;
  const steering = clamp(correction + turn * 0.465 + reaction, -1, 1);
  r.input.steer = steering;
  r.input.drift =
    bar.flight > 0
      ? skill > 0.44
      : skill > 0.81 &&
        Math.abs(turn) > 0.52 &&
        Math.sign(steering) === Math.sign(turn);
  r.input.throttle = clamp(
    skill + base * 0.067 - Math.max(0, Math.abs(turn) - 0.65) * 0.18,
    0,
    1,
  );
  r.input.boost =
    bar.turbo <= 0 &&
    bar.boosts > 0 &&
    elapsed > id * 1.2 &&
    Math.abs(turn) < 0.28 &&
    Math.sin(elapsed * 2.15 + id + seed) > 0.51;
}

export class Race {
  readonly loop: Loop;
  readonly features: Obstacle[];
  readonly field: Competitor[] = [];
  readonly player: Competitor;
  readonly finishLine: number;
  readonly order: Competitor[] = [];
  ticks = 0;
  private bumpDelay = 0;
  onMoment: (event: Moment) => void = () => {};

  constructor(
    readonly track: Circuit,
    skin: number,
    readonly difficulty: Difficulty,
    readonly solo = false,
    grid?: number[],
    /** A whole number. The same seed always gives the same rivals. */
    readonly seed = 0,
  ) {
    this.loop = new Loop(track.points, track.width);
    this.finishLine = this.loop.length * track.laps;
    this.features = track.features.map(
      ([kind, place, lane]) => new Obstacle(kind, place, lane, this.loop),
    );
    for (const f of this.features) f.offset = f.lane(0);
    this.player = new Competitor(skin, 0, this.features.length);
    this.field.push(this.player);
    if (!solo) {
      for (let i = 1; i < FIELD_SIZE; i++) {
        const style = grid?.[i] ?? (skin + 3 * i) % bars.length;
        this.field.push(new Competitor(style, i, this.features.length));
      }
    }
    this.order.push(...this.field);
    this.rank();
  }

  get elapsed() {
    return this.ticks * DT;
  }
  get position() {
    return this.order.indexOf(this.player) + 1;
  }
  get lap() {
    return Math.min(this.track.laps, 1 + this.player.lapTimes.length);
  }

  resetLine() {
    const p = this.player;
    if (p.finish || this.elapsed - p.lastReset < 1) return;
    p.lastReset = this.elapsed;
    p.bar.recenter();
    this.onMoment("reset");
  }

  // Gate taken per competitor, per lap. Finished or missed pickups never
  // respawn merely because a racer hits reset or the camera turns around.
  private interact(r: Competitor) {
    const bar = r.bar;
    bar.ramp = 0;
    if (bar.distance < 0) return;
    const lap = Math.floor(bar.distance / this.loop.length);
    const s = bar.distance - lap * this.loop.length;
    for (let i = 0; i < this.features.length; i++) {
      const f = this.features[i]!;
      const gap = f.at - s;
      const reach =
        f.kind === "ramp"
          ? 6.5
          : f.kind === "pad"
            ? 5.5
            : f.kind === "sticky"
              ? 2.65
              : f.kind === "bubble"
                ? 1.6
                : 2.04;
      if (gap > reach || gap < -1.4 || r.taken[i] === lap) continue;
      const side = bar.offset - f.offset;
      if (Math.abs(side) > f.halfWidth + 0.74) continue;
      if (f.kind === "bubble") {
        if (bar.boosts === BOOST_CAP) continue;
        bar.boosts++;
        r.pickups++;
        if (r === this.player) this.onMoment("pickup");
      } else if (bar.flight > 0) continue;
      else if (f.kind === "pad") {
        bar.accelerate(0.84, 8);
        if (r === this.player) this.onMoment("pad");
      } else if (f.kind === "ramp") {
        if (gap > 1.5) {
          bar.ramp = (RAMP_HEIGHT * (6.5 - gap)) / 5;
          continue;
        }
        bar.jump();
        if (r === this.player) this.onMoment("jump");
      } else if (f.kind === "sticky") {
        bar.sticky = 0.69;
        bar.turbo = 0;
        bar.charge = 0;
        if (r === this.player) this.onMoment("sticky");
      } else if (!bar.impact) {
        bar.hit(side >= 0 ? 1 : -1);
        r.crashes++;
        if (r === this.player) this.onMoment("hit");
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
    for (const f of this.features) f.offset = f.lane(elapsed);
    for (const r of this.field) {
      if (r.finish) continue;
      const bar = r.bar;
      const air = bar.flight > 0;
      const before = bar.distance;
      if (r !== this.player) drive(r, this, elapsed);
      bar.step(this.loop, r === this.player ? input : r.input);
      if (bar.released === 1 || bar.released === 2) r.drifts++;
      if (bar.wallHit) r.crashes++;
      if (bar.landedTrick) r.tricks++;
      if (r === this.player) {
        if (bar.wallHit) this.onMoment("bump");
        else if (bar.landedTrick) this.onMoment("trick");
        else if (bar.released)
          this.onMoment(
            bar.released === 3
              ? "turbo"
              : bar.released === 2
                ? "super"
                : "drift",
          );
        else if (air && !bar.flight) this.onMoment("land");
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

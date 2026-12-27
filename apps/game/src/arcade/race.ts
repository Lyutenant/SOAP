import {
  Film,
  Soap,
  Loop,
  bump,
  racingInput,
  BOOST_CAP,
  RAMP_HEIGHT,
  PHYSICS_STEP_SECONDS as DT,
} from "@soap/physics";
import type { RacingInput } from "@soap/physics";
import type { Circuit, Feature } from "@soap/track-schema";
import { bars, type Difficulty } from "./catalog";
import { driveRival } from "./rivals";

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
  lastReset = -1;
  constructor(
    readonly skin: number,
    readonly grid: number,
    featureCount: number,
    film: Film,
  ) {
    this.bar = new Soap(bars[skin]!.handling, film);
    this.bar.distance = start + Math.ceil(grid / 2) * 4.25;
    this.bar.offset = grid === 0 ? 0 : grid % 2 === 1 ? -3.56 : 3.56;
    this.taken = new Int16Array(featureCount).fill(-1);
  }
}

/** Share of the usual film each soap leaves in a full field. Six at full
 * strength coat the road within a lap, and then nothing grips. */
const FIELD_FILM = 0.4;

export class Race {
  readonly loop: Loop;
  /** Soap left on the road by the whole field. Every race starts clean. */
  readonly film: Film;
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
    this.film = new Film(this.loop.length, track.width, solo ? 1 : FIELD_FILM);
    this.finishLine = this.loop.length * track.laps;
    this.features = track.features.map(
      ([kind, place, lane]) => new Obstacle(kind, place, lane, this.loop),
    );
    for (const f of this.features) f.offset = f.lane(0);
    this.player = new Competitor(skin, 0, this.features.length, this.film);
    this.field.push(this.player);
    if (!solo) {
      for (let i = 1; i < FIELD_SIZE; i++) {
        const style = grid?.[i] ?? (skin + 3 * i) % bars.length;
        this.field.push(
          new Competitor(style, i, this.features.length, this.film),
        );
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
        bar.accelerate(0.84, 4);
        if (r === this.player) this.onMoment("pad");
      } else if (f.kind === "ramp") {
        if (gap > 1.5) {
          bar.ramp = (RAMP_HEIGHT * (6.5 - gap)) / 5;
          continue;
        }
        bar.jump();
        if (r === this.player) this.onMoment("jump");
      } else if (f.kind === "sticky") {
        bar.spill();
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
      if (r !== this.player) driveRival(r, this, elapsed);
      bar.step(this.loop, r === this.player ? input : r.input);
      if (bar.thrown) r.drifts++;
      if (bar.wallHit) r.crashes++;
      if (bar.landedTrick) r.tricks++;
      if (r === this.player) {
        if (bar.wallHit) this.onMoment("bump");
        else if (bar.landedTrick) this.onMoment("trick");
        else if (bar.boosted) this.onMoment("turbo");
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

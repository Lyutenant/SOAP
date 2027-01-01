// A scripted player for tests. The game never imports this file.
import {
  frame,
  KEEL,
  SETTLE,
  STEER,
  wrap,
  type Ride,
  type Soap,
} from "@soap/physics";
import { clamp } from "@soap/shared";
import { Driver } from "./controls";
import type { Race } from "./race";

/** Steps between decisions. People look, decide and press. */
const REACTION = 7;
const SIGHT = 140;
const GRAVITY = 14;
/** How hard it slows, by braking straight on and sideways. */
const SLOWING = 14;
/** Share of a bend that the bar has to hold by itself. */
const SLACK = 0.8;
/** How far ahead it notices things, in seconds, and the room it leaves. */
const LOOK_AHEAD = 1.5;
const CLEAR = 4;

/** It steers down one lane with keys that are on or off, brakes when too fast,
 * which throws the bar if it's also steering, and swings it wider when it's much
 * too fast. It presses the same keys as a player, so it can't do anything that a
 * player can't. */
export class StandIn {
  private keys = new Driver();
  private look = frame();

  /** The lane it's in now. */
  lane: number;

  constructor(
    private readonly home = 0,
    /** Sideways pull it trusts the bar to hold, as a share of all it has. */
    private readonly nerve = 1,
    /** Offsets when it makes its decisions. */
    private wait = 0,
  ) {
    this.lane = home;
  }

  /** Picks its lane: onto pads and ramps, and clear of anything in the way.
   * If it `follows`, it aims for the mark of the nearest soap ahead. */
  aim(race: Race, follows = false) {
    const { marks, field, features, loop, elapsed } = race;
    const { distance, speed } = race.player.bar;
    const sight = LOOK_AHEAD * Math.max(speed, 20);
    this.lane = this.home;
    let nearest = Infinity;
    if (follows)
      for (const { grid, bar } of field) {
        const gap = bar.distance - distance;
        if (gap < 5 || gap > nearest) continue;
        const lane = marks.lane(grid, distance + 12);
        if (lane === undefined) continue;
        nearest = gap;
        this.lane = clamp(lane, -7, 7);
      }
    nearest = sight;
    for (const f of features) {
      if (f.kind === "bubble") continue;
      const ahead = wrap(f.at - distance + f.behind, loop.length) - f.behind;
      if (ahead > nearest) continue;
      if (f.kind === "pad" || f.kind === "ramp") {
        this.lane = f.offset;
        continue;
      }
      const at = f.lane(elapsed + ahead / Math.max(speed, 20));
      const half = f.half(at);
      const room = half + CLEAR;
      if (Math.abs(this.lane - at) > room) continue;
      // Beside a cradle, only the side where no ball swings is free.
      const middle = Math.abs(at) > 3 || half > 3;
      const side = middle ? -Math.sign(at) : this.lane > at ? 1 : -1;
      this.lane = at + side * room;
      nearest = ahead;
    }
  }

  drive(ride: Ride, soap: Soap) {
    if (this.wait-- <= 0) {
      this.wait = REACTION - 1;
      this.decide(ride, soap);
    }
    return this.keys.read(soap);
  }

  private decide({ path }: Ride, soap: Soap) {
    const { keys, look } = this;
    const { grip } = soap.handling;

    // The tightest bend in sight decides how fast is too fast.
    let safe = Infinity;
    for (let ahead = 0; ahead < SIGHT; ahead += 4) {
      const { bend, right } = path.sample(soap.distance + ahead, look);
      const help = Math.max(0, -right[1] * Math.sign(bend)) * GRAVITY;
      const need = Math.max(SLACK * Math.abs(bend), 0.002);
      const braking = 2 * SLOWING * Math.max(0, ahead - 4);
      safe = Math.min(safe, (30 * grip * this.nerve + help) / need + braking);
    }
    const over = soap.speed - Math.sqrt(safe);

    // Sideways pull it needs, looking a reaction ahead.
    const { bend, right } = path.sample(
      soap.distance + soap.along * 0.25,
      look,
    );
    const want =
      2.75 * (this.lane - soap.offset) -
      2.6 * soap.slip +
      SLACK * bend * soap.along * soap.along +
      right[1] * GRAVITY;
    const most = 18.5 * grip * Math.min(1, 0.4 + soap.speed / 40);
    const use = clamp(want / most, -1, 1);
    const thrown = over > 2 && Math.abs(want) > 8;
    const angle = thrown
      ? Math.sign(want) * clamp(0.5 + over * 0.05, 0.5, 0.9)
      : use * (0.22 + 0.28 * use * use);

    const across = soap.yaw - soap.travel;
    const askew = across - Math.PI * Math.round(across / Math.PI);
    const hold = thrown ? 0 : (Math.sin(2 * angle) * KEEL) / STEER;
    const settle = thrown ? 0.16 : 0.6 / SETTLE;
    const steer = hold + (angle - askew) * 3 - soap.turning * settle;
    keys.key("KeyA", steer < -0.33);
    keys.key("KeyD", steer > 0.33);
    // Only an expert rolls.
    const air = soap.gap || soap.flight > 0;
    keys.key("Space", air ? this.nerve === 1 : over > 0);
  }
}

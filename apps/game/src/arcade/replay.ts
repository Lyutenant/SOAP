import { AIR_TIME, Soap, PHYSICS_STEP_SECONDS as DT } from "@soap/physics";
import type { Race } from "./race";

// Quantized poses every 100ms. Never replay executable input or let a
// ghost into the collision field. Cap recordings at six minutes per track.
const stride = 4;
const sampleRate = 6;
const interval = DT * sampleRate;
const maxFrames = 3601;
// 360 km/h, in centimetres a sample. The fastest bars reach about 300.
const maxMove = 1000;
// The bar spins freely and its angle isn't wrapped. This allows 1,500 turns.
const maxYaw = 1e6;
// At most one bounded best recording per built-in circuit. Use the same
// validation path for session-only and persistent replays.
const sessionTapes = new Map<string, { time: number; raw: string }>();
function key(id: string) {
  // Ghosts from v0.0.1 stay under v1, where that version still finds them.
  return "soap-racer:ghost:v2:" + id;
}

export class Tape {
  private data = new Int32Array(maxFrames * stride);
  private size = 0;
  private furthest = -Infinity;
  constructor(private race: Race) {}

  capture() {
    const { bar, finish } = this.race.player;
    // The partial last interval ends at the timing beam, not at the
    // previous 100 ms sample or at the next full physics tick.
    if (
      (!finish && this.race.ticks % sampleRate) ||
      this.size === this.data.length
    )
      return;
    // A bar knocked backwards waits for itself, so splits can be looked up
    // by distance.
    this.furthest = Math.max(
      this.furthest,
      finish ? this.race.finishLine : bar.distance,
    );
    this.data[this.size++] = Math.round(this.furthest * 100);
    this.data[this.size++] = Math.round(bar.offset * 100);
    this.data[this.size++] = Math.round(bar.yaw * 100);
    this.data[this.size++] = Math.round(bar.flight * 100);
  }
  save(persist: boolean) {
    const id = key(this.race.track.id);
    const { finish, skin } = this.race.player;
    sessionTapes.delete(id);
    if (finish > (maxFrames - 1) * interval) return "too-long";
    const raw = JSON.stringify({
      time: finish,
      skin,
      frames: Array.from(this.data.subarray(0, this.size)),
    });
    if (persist) {
      try {
        localStorage.setItem(id, raw);
        return "saved";
      } catch {
        // A browser quota may fit the record but not its larger replay.
      }
    }
    sessionTapes.set(id, { time: finish, raw });
    return "session";
  }
}

export class Replay {
  readonly bar = new Soap();
  private last: number;

  constructor(
    private frames: number[],
    private duration = (frames.length / stride - 1) * interval,
    readonly skin?: number,
  ) {
    this.last = frames.length / stride - 1;
  }

  private segmentDuration(index: number) {
    return index === this.last - 1
      ? this.duration - index * interval
      : interval;
  }

  /** Moves the ghost. With its race, it climbs the ramps on the way. */
  read(ticks: number, race?: Race) {
    const seconds = ticks * DT;
    if (seconds >= this.duration) return false;
    const frame = Math.min(Math.floor(ticks / sampleRate), this.last - 1);
    const start = frame * stride;
    const span = this.segmentDuration(frame);
    const t = (seconds - frame * interval) / span;
    this.bar.distance = this.channel(start, t);
    this.bar.offset = this.channel(start + 1, t);
    this.bar.yaw = this.channel(start + 2, t);
    // Flight is a countdown. Its takeoff jumps from zero to AIR_TIME.
    // Interpolating through that discontinuity would pop the ghost up
    // to the apex before it reached the lip.
    const nextFlight = this.frames[start + 3 + stride]! / 100;
    if (this.frames[start + 3] === 0 && nextFlight > 0) {
      const remaining = nextFlight + (1 - t) * span;
      this.bar.flight = remaining > AIR_TIME ? 0 : remaining;
    } else {
      this.bar.flight = this.channel(start + 3, t);
    }
    this.bar.ramp = (!this.bar.flight && race?.rampUnder(this.bar)) || 0;
    return true;
  }
  /** Interpolate a reference split at this exact point on the circuit.
   * Distances include laps, so a slow driver can still compare with a
   * rival who has already crossed the line. */
  timeAt(distance: number) {
    const d = distance * 100;
    let lo = 0,
      hi = this.last;
    if (d <= this.frames[0]!) return 0;
    if (d >= this.frames[hi * stride]!) return this.duration;
    while (hi - lo > 1) {
      const mid = (lo + hi) >>> 1;
      if (this.frames[mid * stride]! < d) lo = mid;
      else hi = mid;
    }
    const start = this.frames[lo * stride]!;
    return (
      interval * lo +
      this.segmentDuration(lo) *
        ((d - start) / (this.frames[hi * stride]! - start))
    );
  }

  private channel(i: number, t: number) {
    return (this.frames[i]! * (1 - t) + this.frames[i + stride]! * t) / 100;
  }
}

export function validFrames(frames: unknown, time: number): frames is number[] {
  if (
    !Array.isArray(frames) ||
    frames.length < stride * 2 ||
    frames.length % stride ||
    frames.length > maxFrames * stride ||
    frames[0] !== -1600 ||
    !Number.isFinite(time) ||
    time <= (frames.length / stride - 2) * interval ||
    Math.abs((frames.length / stride - 1) * interval - time) > interval + 0.001
  )
    return false;
  for (let i = 0; i < frames.length; i += stride) {
    const distance = frames[i],
      offset = frames[i + 1],
      yaw = frames[i + 2],
      flight = frames[i + 3];
    if (
      !Number.isInteger(distance) ||
      !Number.isInteger(offset) ||
      !Number.isInteger(yaw) ||
      !Number.isInteger(flight) ||
      Math.abs(offset) > 1500 ||
      Math.abs(yaw) > maxYaw ||
      flight < 0 ||
      flight > 95
    )
      return false;
    if (
      i &&
      (distance < frames[i - stride] || distance > frames[i - stride] + maxMove)
    )
      return false;
  }
  return true;
}

/** Drops the saved ghost of a circuit that is gone. */
export function forgetReplay(id: string) {
  localStorage.removeItem(key(id));
}

export function loadReplay(id: string, time: number | undefined) {
  try {
    if (!time) return null;
    const slot = key(id);
    const memory = sessionTapes.get(slot);
    const raw = memory?.time === time ? memory.raw : localStorage.getItem(slot);
    if (!raw || raw.length > 300000) return null;
    const tape = JSON.parse(raw);
    if (tape.time !== time || !validFrames(tape.frames, time)) return null;
    const skin =
      Number.isSafeInteger(tape.skin) && tape.skin >= 0 ? tape.skin : undefined;
    return new Replay(tape.frames, time, skin);
  } catch {
    return null;
  }
}

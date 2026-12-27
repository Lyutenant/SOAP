// Scripted players for tests. The game never imports this file.
import { KEEL, pose, SETTLE, STEER, turnDelta, wrap } from "@soap/physics";
import { clamp } from "@soap/shared";
import type { Race } from "./race";

export type Style = "hold W" | "steer" | "slide" | "hold Space" | "spin";
/** Steps between decisions. People look, decide and press. */
export const REACTION = 7;
const look = pose();

/** A simple stand-in for a player with on and off keys. It aims at a point
 * down the road and turns the bar until its path bends that way. */
export function drive(race: Race, style: Style, home: number, grip: number) {
  const { loop, player } = race;
  const { bar, input } = player;
  input.throttle = 1;
  input.steer = 0;
  input.drift = false;
  if (style === "spin") {
    // Two seconds of spinning, then hold W to the flag.
    input.drift = race.elapsed > 4 && race.elapsed < 6;
    input.steer = input.drift ? 1 : 0;
  }
  if (style === "hold W" || style === "spin") return;
  let lane = home;
  let nearest = 26;
  for (const f of race.features) {
    if (f.kind !== "block" && f.kind !== "sweep" && f.kind !== "sticky")
      continue;
    const ahead = wrap(f.at - bar.distance, loop.length);
    if (ahead > nearest) continue;
    const at = f.lane(race.elapsed + ahead / Math.max(bar.speed, 8));
    if (Math.abs(lane - at) > f.halfWidth + 1.7) continue;
    const side = Math.abs(at) > 1.9 ? -Math.sign(at) : lane > at ? 1 : -1;
    lane = at + side * (f.halfWidth + 2.1);
    nearest = ahead;
  }
  const { x: cx, z: cz, yaw } = loop.sample(bar.distance, look);
  const x = cx + Math.cos(yaw) * bar.offset,
    z = cz - Math.sin(yaw) * bar.offset;
  const aim = loop.sample(bar.distance + 7 + bar.speed * 0.5, look, lane);
  const wanted = turnDelta(yaw, Math.atan2(aim.x - x, aim.z - z));
  const error = turnDelta(bar.travel, wanted);
  // The tightest bend within stopping range decides how fast is too fast.
  let safe = 99;
  for (let d = 0; d < 26; d += 3) {
    const bend = Math.abs(loop.sample(bar.distance + d, look).bend);
    const hold = grip * (1 - bar.film * 0.5);
    safe = Math.min(safe, Math.sqrt(hold / Math.max(bend, 0.004)) + d * 0.35);
  }
  const over = bar.speed - safe;
  const across = turnDelta(bar.travel, bar.yaw);
  const askew = across - Math.PI * Math.round(across / Math.PI);
  const wide = style === "slide" && over > 1.5;
  const angle = wide
    ? Math.sign(error || 1) * clamp(0.4 + over * 0.15, 0.4, 0.8)
    : clamp(error * 1.4, -0.5, 0.5);
  input.drift = wide || style === "hold Space";
  const settle = input.drift ? 0.16 : 0.6 / SETTLE;
  const hold = input.drift ? 0 : (Math.sin(2 * angle) * KEEL) / STEER;
  const steer = hold + (angle - askew) * 3 - bar.turning * settle;
  input.steer = Math.abs(steer) < 0.33 ? 0 : Math.sign(steer);
}

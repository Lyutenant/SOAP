import { KEEL, pose, STEER, wrap } from "@soap/physics";
import { clamp } from "@soap/shared";
import type { Difficulty } from "./catalog";
import type { Competitor, Race } from "./race";

// How hard rivals try. They press on when behind the player and ease off
// when ahead, but only through the same controls the player has.
const levels: Record<
  Difficulty,
  { pace: number; chase: number; ease: number }
> = {
  Chill: { pace: 0.42, chase: 0.3, ease: 0.1 },
  Sport: { pace: 0.6, chase: 0.35, ease: 0.3 },
  Turbo: { pace: 0.86, chase: 0.2, ease: 0.5 },
};
const CHASE_RANGE = 30;
const SPACING = 8;
/** Skill lost from each rival to the next weaker one. */
const STRENGTH_STEP = 0.05;
/** Skill needed to throw the bar, and to roll and go for pickups. */
const THROW_SKILL = 0.25;
const TRICK_SKILL = 0.44;

/** Road ahead that a rival reads, and the room it likes beside a duck. */
const SIGHT = 60;
const ROOM = 3;
/** Sideways speed it counts on when judging which lanes it can reach. */
const LANE_SPEED = 5;
const LANES = 20;

/** Sideways acceleration it trusts the edges to hold in a bend. */
const TRUST = 30;
/** How hard it slows by lifting off, and by throwing the bar sideways. */
const LIFT = 7;
const THROW = 20;

const here = pose();
const look = pose();
const costs = new Float64Array(LANES + 1);

/** Cheapest lane to be in, given everything in sight. */
function chooseLane(
  { bar }: Competitor,
  { loop, features }: Race,
  elapsed: number,
  wish: number,
  picksUp: boolean,
) {
  const edge = loop.width / 2 - 2.6;
  const position = wrap(bar.distance, loop.length);
  const speed = Math.max(bar.speed, 8);
  // It can't steer in the air, so plan from where it comes down.
  const landing = bar.offset + bar.slip * bar.flight;
  const ideal = clamp(wish, -edge, edge);
  for (let i = 0; i <= LANES; i++) {
    const lane = edge * ((2 * i) / LANES - 1);
    costs[i] = Math.abs(lane - ideal) * 0.5 + Math.abs(lane - landing) * 0.3;
  }
  for (let j = 0; j < features.length; j++) {
    const f = features[j]!;
    const ahead = wrap(f.at - position, loop.length);
    if (ahead > SIGHT || ahead < 0.45) continue;
    const time = ahead / speed;
    const target = f.lane(elapsed + time);
    const reach = Math.max(0, time - bar.flight) * LANE_SPEED;
    const avoid =
      f.kind === "block" || f.kind === "sweep" || f.kind === "sticky";
    for (let i = 0; i <= LANES; i++) {
      // Compare where the bar can be by then, not where the lane is.
      const shift = edge * ((2 * i) / LANES - 1) - landing;
      const gap = Math.abs(landing + clamp(shift, -reach, reach) - target);
      if (avoid) {
        const overlap = f.halfWidth + ROOM - gap;
        if (overlap > 0)
          costs[i]! +=
            (overlap * overlap * 1.5 + (gap < f.halfWidth + 1 ? 5 : 0)) *
            (1.15 - ahead / SIGHT);
      } else if (picksUp && gap < 1.5) costs[i]! -= 1.2;
    }
  }
  let best = 0;
  for (let i = 1; i <= LANES; i++) if (costs[i]! < costs[best]!) best = i;
  return edge * ((2 * best) / LANES - 1);
}

/** Highest speed that still makes every bend in sight. */
function safeSpeed(
  { bar }: Competitor,
  loop: Race["loop"],
  skill: number,
  wet: number,
) {
  const nerve = 0.9 * (0.7 + 0.3 * skill);
  const hold = TRUST * bar.handling.grip * wet * nerve * nerve;
  const slowing = (LIFT + (THROW - LIFT) * skill) * wet;
  let limit = 24 + 18 * skill;
  for (let ahead = 0; ahead < SIGHT; ahead += 4) {
    const bend = Math.abs(loop.sample(bar.distance + ahead, look).bend);
    const square =
      hold / Math.max(0.8 * bend, 0.004) + 2 * slowing * Math.max(0, ahead - 4);
    if (square < limit * limit) limit = Math.sqrt(square);
  }
  return limit;
}

/** Sets a rival's controls for one step. Rivals have the same handling, boosts
 * and collisions as the player. */
export function driveRival(rival: Competitor, race: Race, elapsed: number) {
  const { loop, player, seed } = race;
  const { bar, input, grid } = rival;
  const { pace, chase, ease } = levels[race.difficulty];
  // The seed rotates which grid slot is strongest. Each strength holds its
  // own place around the player so the pack spreads out along the road.
  const strength = (grid - 1 + seed) % (race.field.length - 1);
  const gap = player.finish
    ? 0
    : player.bar.distance - bar.distance - (strength - 2) * SPACING;
  const pull = clamp(gap / CHASE_RANGE, -1, 1) * (gap > 0 ? chase : ease);
  const skill = clamp(pace - strength * STRENGTH_STEP + pull, 0, 1);

  const { bend } = loop.sample(bar.distance, here);
  const soon = loop.sample(bar.distance + bar.along * 0.35, look).bend;
  const weave = Math.sin(grid * 57 + seed + elapsed * (0.7 + grid * 0.017));
  const lane = chooseLane(
    rival,
    race,
    elapsed,
    weave * (1.35 + 0.3 * grid) +
      clamp(soon * 130, -4.5, 4.5) +
      (grid === 1 ? -0.7 : 0.25),
    skill > TRICK_SKILL,
  );
  const wet = 1 - 0.55 * bar.film;
  const limit = safeSpeed(rival, loop, skill, wet);
  const over = bar.speed - limit;

  // Sideways pull wanted, then the angle across the path that gives it.
  const want =
    2.75 * (lane - bar.offset) -
    2.2 * bar.slip +
    0.8 * (0.4 * bend + 0.6 * soon) * bar.along * bar.along;
  const most =
    18.5 * bar.handling.grip * wet * Math.min(1, 0.4 + bar.speed / 40);
  const use = clamp(want / most, -1, 1);
  let angle = use * (0.22 + 0.28 * use * use);
  // Too fast for a bend: throw the bar into it, as a player would.
  const thrown =
    skill > THROW_SKILL &&
    bar.flight === 0 &&
    over > (bar.drifting ? 0.5 : 1) &&
    Math.abs(want) > 5;
  if (thrown) angle = Math.sign(want) * clamp(0.55 + over * 0.05, 0.55, 0.9);

  // Turn whichever end is nearer to that angle, holding it against the keel.
  const across = bar.yaw - bar.travel;
  const askew = across - Math.PI * Math.round(across / Math.PI);
  const keel = thrown ? 0 : KEEL * (1 - bar.film * 0.35) * Math.sin(2 * askew);
  const turn = keel + 90 * (angle - askew) - (thrown ? 8 : 10) * bar.turning;
  input.steer = clamp(turn / (thrown ? 27 : STEER), -1, 1);
  input.drift = bar.flight > 0 ? skill > TRICK_SKILL : thrown;
  input.throttle = clamp(-over * 0.6, 0, 1);
  input.boost =
    bar.turbo <= 0 &&
    bar.boosts > 0 &&
    elapsed > grid * 1.2 &&
    over < -6 &&
    Math.abs(askew) < 0.3 &&
    Math.sin(elapsed * 2.15 + grid + seed) > 0.51;
}

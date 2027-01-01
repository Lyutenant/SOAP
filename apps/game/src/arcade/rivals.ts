import { CLASSIC, KEEL, pose, STEER, wrap } from "@soap/physics";
import { clamp } from "@soap/shared";
import type { Difficulty } from "./catalog";
import type { Competitor, Race } from "./race";

// How hard rivals try. They press on when behind the player and ease off
// when ahead, but only through the same controls the player has.
const levels: Record<
  Difficulty,
  { pace: number; chase: number; ease: number }
> = {
  Chill: { pace: 0.22, chase: 0.2, ease: 0.6 },
  Sport: { pace: 0.55, chase: 0.2, ease: 0.5 },
  Turbo: { pace: 0.85, chase: 0.15, ease: 0.5 },
};
/** The least effort a rival makes, however far ahead it is. A player who never
 * steers is slower still. */
const LAZIEST = -0.2;
const CHASE_RANGE = 30;
/** Closer together they all share one mark and swap places at random. */
const SPACING = 20;
/** Skill lost from each rival to the next weaker one. */
const STRENGTH_STEP = 0.05;
/** Skill needed to throw the bar, and to roll and go for pickups. */
const THROW_SKILL = 0.25;
const TRICK_SKILL = 0.44;
/** Rolling over a leap is easier. */
const LEAP_SKILL = 0.4;

/** Road ahead that a rival reads, and the room it likes beside what's in the
 * way. */
const SIGHT = 60;
const ROOM = 6;
/** Sideways speed it counts on when judging which lanes it can reach. */
const LANE_SPEED = 10;
const LANES = 20;
/** From further away than this, where a swinging thing will be is a guess.
 * Rivals that dodged it too early darted across the road and hit what stood
 * before it. */
const SWING_SIGHT = 80;
/** How much a rival wants to be in water that carries it on. */
const PAD_WISH = 5;
/** How far ahead in seconds it looks for the mark of another soap, and how much
 * it wants to be on it. */
const MARK_SIGHT = 0.35;
const MARK_WISH = 3;
const MARK_REACH = 1.2;
/** From this close behind another soap it pulls out to pass, and how much room
 * it likes beside it. */
const PASS_GAP = 9;
const PASS_ROOM = 2.6;
/** Extra speed it dares on a mark. */
const TOWED = 8;

/** Sideways acceleration it trusts the edges to hold in a bend. */
const TRUST = 30;
/** How hard it slows by lifting off, and by throwing the bar sideways. */
const LIFT = 7;
const THROW = 20;
/** Sideways pull that is worth a throw. */
const THROW_PULL = 5;

const here = pose();
const look = pose();
const costs = new Float64Array(LANES + 1);

/** Makes the lanes on a mark cheaper, and those right behind a soap dearer. */
function followMarks({ bar, grid }: Competitor, race: Race, edge: number) {
  const { field, loop, marks } = race;
  const sight = bar.distance + bar.speed * MARK_SIGHT;
  for (let j = 0; j < field.length; j++) {
    if (j === grid || field[j]!.finish) continue;
    const other = field[j]!.bar;
    const gap = wrap(other.distance - bar.distance, loop.length);
    const close = gap < PASS_GAP;
    const lane = close ? other.offset : marks.lane(j, sight);
    if (lane === undefined) continue;
    for (let i = 0; i <= LANES; i++) {
      const off = Math.abs(edge * ((2 * i) / LANES - 1) - lane);
      if (close) costs[i]! += Math.max(0, PASS_ROOM - off) * 2;
      else if (off < MARK_REACH) costs[i]! -= MARK_WISH;
    }
  }
}

/** Cheapest lane to be in, given everything in sight. */
function chooseLane(
  rival: Competitor,
  race: Race,
  elapsed: number,
  wish: number,
  picksUp: boolean,
  sight: number,
) {
  const { bar } = rival;
  const { loop, features } = race;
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
  followMarks(rival, race, edge);
  for (let j = 0; j < features.length; j++) {
    const f = features[j]!;
    const ahead = wrap(f.at - position, loop.length);
    const seen = f.kind === "sweep" ? SWING_SIGHT : sight;
    if (ahead > seen || ahead < 0.45) continue;
    const time = ahead / speed;
    const target = f.lane(elapsed + time);
    const half = f.half(target);
    const reach = Math.max(0, time - bar.flight) * LANE_SPEED;
    const avoid =
      f.kind === "block" || f.kind === "sweep" || f.kind === "sticky";
    for (let i = 0; i <= LANES; i++) {
      // Compare where the bar can be by then, not where the lane is.
      const shift = edge * ((2 * i) / LANES - 1) - landing;
      const gap = Math.abs(landing + clamp(shift, -reach, reach) - target);
      if (avoid) {
        const overlap = half + ROOM - gap;
        if (overlap > 0)
          costs[i]! +=
            (overlap * overlap * 1.5 + (gap < half + 1 ? 5 : 0)) *
            (1.15 - ahead / sight);
      } else if (f.kind === "pad") {
        if (gap < half) costs[i]! -= PAD_WISH;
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
  fast: number,
  sight: number,
  extra: number,
) {
  const nerve = 0.9 * (0.7 + 0.3 * skill);
  const hold = TRUST * bar.handling.grip * nerve * nerve;
  const slowing = LIFT + (THROW - LIFT) * Math.max(0, skill);
  let limit = (24 + 18 * skill) * fast + extra;
  for (let ahead = 0; ahead < sight; ahead += 4) {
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
  // Stopping takes the square of the speed, so a fast circuit needs far more
  // sight.
  const { speed, grip: hold } = race.track.ride;
  const fast = speed / CLASSIC.speed;
  const sight = SIGHT * fast * fast;
  // The seed rotates which grid slot is strongest. Each strength holds its
  // own place around the player so the pack spreads out along the road.
  const strength = (grid - 1 + seed) % (race.field.length - 1);
  const gap = player.finish
    ? 0
    : player.bar.distance - bar.distance - (strength - 2) * SPACING;
  const pull = clamp(gap / CHASE_RANGE, -1, 1) * (gap > 0 ? chase : ease);
  const skill = clamp(pace - strength * STRENGTH_STEP + pull, LAZIEST, 1);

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
    sight,
  );
  const extra = race.marks.leaders[grid]! >= 0 ? TOWED : 0;
  const limit = safeSpeed(rival, loop, skill, fast, sight, extra);
  const over = bar.speed - limit;

  // Sideways pull wanted, then the angle across the path that gives it.
  const want =
    2.75 * (lane - bar.offset) -
    2.2 * bar.slip +
    0.8 * (0.4 * bend + 0.6 * soon) * bar.along * bar.along;
  const most = 18.5 * bar.handling.grip * Math.min(1, 0.4 + bar.speed / 40);
  const use = clamp(want / most, -1, 1);
  let angle = use * (0.22 + 0.28 * use * use);
  // Too fast for a bend: throw the bar into it, as a player would.
  const thrown =
    skill > THROW_SKILL &&
    bar.flight === 0 &&
    over > (bar.drifting ? 0.5 : 1) &&
    Math.abs(want) > THROW_PULL * hold * fast;
  if (thrown) angle = Math.sign(want) * clamp(0.55 + over * 0.05, 0.55, 0.9);

  // Turn whichever end is nearer to that angle, holding it against the keel.
  const across = bar.yaw - bar.travel;
  const askew = across - Math.PI * Math.round(across / Math.PI);
  const keel = thrown ? 0 : KEEL * Math.sin(2 * askew);
  const turn = keel + 90 * (angle - askew) - (thrown ? 8 : 10) * bar.turning;
  input.steer = clamp(turn / (thrown ? 27 : STEER), -1, 1);
  input.drift =
    bar.flight > 0
      ? skill > TRICK_SKILL
      : bar.gap
        ? skill > LEAP_SKILL
        : thrown;
  input.throttle = clamp(-over * 0.6, 0, 1);
  input.boost =
    bar.turbo <= 0 &&
    bar.boosts > 0 &&
    elapsed > grid * 1.2 &&
    over < -6 &&
    Math.abs(askew) < 0.3 &&
    Math.sin(elapsed * 2.15 + grid + seed) > 0.51;
}

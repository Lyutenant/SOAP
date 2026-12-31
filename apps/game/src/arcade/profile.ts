import { clamp } from "@soap/shared";
import {
  bars,
  courses,
  cups,
  difficulties,
  points,
  retired,
  type Cup,
  type Difficulty,
  type Progress,
} from "./catalog";
import { FIELD_SIZE, type Race } from "./race";
import { forgetReplay } from "./replay";

export const cameras = ["Chase", "Wide", "Soap cam"] as const;
export type CameraView = (typeof cameras)[number];
export interface Options {
  muted: boolean;
  effects: number;
  music: number;
  calm: boolean;
  camera: CameraView;
  cruise: boolean;
  ghost: boolean;
  hints: boolean;
  quality: "Auto" | "High" | "Low";
}
export interface Tour {
  /** Its name. Saves from v0.1.0 have a number here, of a cup that is gone. */
  cup: string;
  round: number;
  skin: number;
  difficulty: Difficulty;
  scores: number[];
  /** Finish order of the last round breaks points ties. */
  order: number[];
}
export interface Profile extends Progress {
  skin: number;
  difficulty: Difficulty;
  options: Options;
  records: Record<string, number>;
  /** Best place for a circuit or championship in each rival class. */
  placings: Record<Difficulty, Record<string, number>>;
  tour: Tour | null;
}
export function blankProfile(): Profile {
  return {
    finishes: 0,
    wins: 0,
    drifts: 0,
    bubbles: 0,
    trials: {},
    pastTrials: [],
    medals: {},
    records: {},
    placings: { Chill: {}, Sport: {}, Turbo: {} },
    tour: null,
    skin: 0,
    difficulty: "Sport",
    options: {
      muted: false,
      effects: 0.72,
      music: 0.41,
      calm: false,
      camera: "Chase",
      cruise: false,
      ghost: true,
      hints: true,
      quality: "Auto",
    },
  };
}
const profileKey = "soap-racer:arcade:v3";
/** Saves from v0.1.0 and v0.0.1. Read, but never written, because an old version
 * that is still open would drop what it doesn't know. */
const oldProfileKeys = ["soap-racer:arcade:v2", "soap-racer:arcade:v1"];
const nat = (x: unknown, max = 1e7): x is number =>
  typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= max;
const validTime = (x: unknown): x is number =>
  typeof x === "number" && x > 0 && x < 86400;
function object(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
function validTour(t: unknown): t is Tour {
  if (
    !object(t) ||
    !cups.some(({ name }) => name === t.cup) ||
    !nat(t.round, 2) ||
    t.round === 0 ||
    !nat(t.skin, bars.length - 1)
  )
    return false;
  const { scores, order, round } = t;
  if (
    !difficulties.some((d) => d === t.difficulty) ||
    !Array.isArray(scores) ||
    scores.length !== FIELD_SIZE ||
    !scores.every((x) => nat(x, round * 12)) ||
    !Array.isArray(order) ||
    order.length !== FIELD_SIZE ||
    !order.every((x) => nat(x, FIELD_SIZE - 1)) ||
    new Set(order).size !== FIELD_SIZE
  )
    return false;
  // Peel off the most recent award. A prior round, when present, must
  // contain each available point value exactly once.
  const prior = order.map((id, i) => scores[id]! - points[i]!);
  return round === 1
    ? prior.every((x) => x === 0)
    : new Set(prior).size === FIELD_SIZE &&
        prior.every((x) => points.includes(x));
}

export function readProfile(raw: unknown, reducedMotion = false): Profile {
  const p = blankProfile();
  p.options.calm = reducedMotion;
  if (!object(raw)) return p;
  for (const key of ["finishes", "wins", "drifts", "bubbles"] as const)
    if (nat(raw[key])) p[key] = raw[key];
  for (const key of ["trials", "records"] as const) {
    const table = raw[key];
    if (object(table))
      for (const { id } of courses) {
        const time = table[id];
        if (validTime(time)) p[key][id] = time;
      }
  }
  const past = new Set<unknown>(
    Array.isArray(raw.pastTrials) ? raw.pastTrials : [],
  );
  const { trials } = raw;
  if (object(trials))
    for (const id of retired.circuits) if (validTime(trials[id])) past.add(id);
  p.pastTrials = [...retired.circuits, ...courses.map((c) => c.id)].filter(
    (id) => past.has(id),
  );
  if (object(raw.placings)) {
    const events = [...courses.map((c) => c.id), ...cups.map((c) => c.name)];
    for (const difficulty of difficulties) {
      const scores = raw.placings[difficulty];
      if (!object(scores)) continue;
      for (const event of events) {
        const rank = scores[event];
        if (nat(rank, FIELD_SIZE) && rank > 0)
          p.placings[difficulty][event] = rank;
      }
    }
  }
  const medals = raw.medals;
  if (object(medals))
    for (const name of [...retired.cups, ...cups.map((c) => c.name)]) {
      const v = medals[name];
      if (nat(v, 6) && v > 0) p.medals[name] = v;
    }
  p.difficulty = difficulties.find((d) => d === raw.difficulty) ?? p.difficulty;
  if (nat(raw.skin, bars.length - 1) && bars[raw.skin]!.unlocked(p))
    p.skin = raw.skin;
  if (validTour(raw.tour) && bars[raw.tour.skin]!.unlocked(p))
    p.tour = raw.tour;
  if (object(raw.options)) {
    const o = raw.options;
    p.options.camera =
      cameras.find((camera) => camera === o.camera) ??
      (o.wide === true ? "Wide" : "Chase");
    for (const key of ["muted", "calm", "cruise", "ghost", "hints"] as const)
      if (typeof o[key] === "boolean") p.options[key] = o[key];
    for (const key of ["music", "effects"] as const) {
      const value = o[key];
      if (typeof value === "number" && Number.isFinite(value))
        p.options[key] = clamp(value, 0, 1);
    }
    if (o.quality === "Low" || o.quality === "High")
      p.options.quality = o.quality;
  }
  return p;
}

const reducedMotion = () =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function loadProfile() {
  let raw: string | null = null;
  try {
    for (const key of [profileKey, ...oldProfileKeys])
      raw ??= localStorage.getItem(key);
  } catch {
    return null;
  }
  try {
    return readProfile(JSON.parse(raw ?? "null"), reducedMotion());
  } catch {
    return readProfile(null, reducedMotion());
  }
}

function keepBest(
  local: Record<string, number>,
  stored: Record<string, number>,
) {
  for (const [id, value] of Object.entries(stored))
    local[id] = Math.min(local[id] ?? Infinity, value);
}

/** One live profile per tab. The baseline tells us which choices were
 * actually edited here, even after an unsuccessful write. */
export class ProfileStore {
  readonly profile = loadProfile() ?? readProfile(null, reducedMotion());
  private baseline = structuredClone(this.profile);

  refresh(reviewCup = false) {
    const stored = loadProfile();
    if (!stored) return null;
    const p = this.profile;
    const base = this.baseline;
    // Import only the increments we haven't already counted. Any local
    // awards still pending after a quota failure stay in the live profile.
    for (const key of ["finishes", "wins", "drifts", "bubbles"] as const) {
      const extra = Math.max(0, stored[key] - base[key]);
      p[key] += extra;
      base[key] += extra;
    }
    for (const key of ["records", "trials", "medals"] as const)
      keepBest(p[key], stored[key]);
    for (const level of difficulties)
      keepBest(p.placings[level], stored.placings[level]);
    p.pastTrials = [...new Set([...p.pastTrials, ...stored.pastTrials])];
    // Never switch the active championship underneath a running race.
    if (reviewCup && JSON.stringify(p.tour) === JSON.stringify(base.tour)) {
      p.tour = stored.tour;
      base.tour = structuredClone(stored.tour);
    }
    return stored;
  }

  save() {
    const stored = this.refresh();
    if (!stored) return "unavailable";
    const p = this.profile;
    const base = this.baseline;
    const next = { ...p, options: { ...p.options } };
    for (const key of Object.keys(p.options) as (keyof Options)[]) {
      if (p.options[key] === base.options[key])
        Object.assign(next.options, { [key]: stored.options[key] });
    }
    if (p.skin === base.skin) next.skin = stored.skin;
    if (p.difficulty === base.difficulty) next.difficulty = stored.difficulty;
    const prior = JSON.stringify(base.tour);
    const local = JSON.stringify(p.tour);
    const other = JSON.stringify(stored.tour);
    const conflict = prior !== other && prior !== local && other !== local;
    if (prior !== other) next.tour = stored.tour;
    try {
      localStorage.setItem(profileKey, JSON.stringify(next));
      for (const id of retired.circuits) forgetReplay(id);
    } catch {
      return "unavailable";
    }
    this.baseline = structuredClone(p);
    return conflict ? "cup-conflict" : "saved";
  }
}

export function startCup(p: Profile, cup: Cup): Tour {
  return {
    cup: cup.name,
    round: 0,
    skin: p.skin,
    difficulty: p.difficulty,
    scores: Array<number>(FIELD_SIZE).fill(0),
    order: Array.from({ length: FIELD_SIZE }, (_, i) => i),
  };
}
export function standings(tour: Tour) {
  return [...tour.order].sort((a, b) => tour.scores[b]! - tour.scores[a]!);
}

/** Called exactly once per finished race. Only completed rounds count,
 * so leaving from pause cannot duplicate points. */
export function award(p: Profile, race: Race, tour: Tour | null) {
  const old = bars.map((b) => b.unlocked(p));
  const id = race.track.id;
  const player = race.player;
  const times = race.solo ? p.trials : p.records;
  const previous = times[id] ?? Infinity;
  const best = player.finish < previous;
  if (best) times[id] = player.finish;
  p.drifts += player.drifts;
  p.bubbles += player.pickups;
  p.finishes++;
  const placings = p.placings[race.difficulty];
  if (!race.solo) {
    if (race.position === 1) p.wins++;
    placings[id] = Math.min(placings[id] ?? Infinity, race.position);
  }
  if (tour) {
    tour.order = race.order.map((r) => r.grid);
    tour.order.forEach((grid, i) => {
      tour.scores[grid] = tour.scores[grid]! + points[i]!;
    });
    tour.round++;
    const { name, tracks } = cups.find((cup) => cup.name === tour.cup)!;
    if (tour.round === tracks.length) {
      const result = standings(tour).indexOf(0) + 1;
      placings[name] = Math.min(placings[name] ?? Infinity, result);
      p.medals[name] = Math.min(p.medals[name] ?? Infinity, result);
      p.tour = null;
    } else p.tour = tour;
  }
  const unlocks = bars.filter((bar, i) => !old[i] && bar.unlocked(p));
  return { best, previous, unlocks };
}
export type Award = ReturnType<typeof award>;

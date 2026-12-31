import { parseCircuits } from "@soap/track-schema";
import type { Circuit } from "@soap/track-schema";
import type { Handling } from "@soap/physics";
import { PINK, type Livery } from "../art/racer";
import recipes from "./circuits.json";

export const courses = parseCircuits(recipes);
export interface Cup {
  name: string;
  tracks: Circuit[];
}
/** What v0.1.0 had and is gone. Saves drop its records, but what was done there
 * still counts towards soaps. */
export const retired = {
  circuits: [
    "bubble-bay",
    "citrus-sprint",
    "desk-derby",
    "spin-city",
    "toybox-twist",
    "neon-nights",
  ],
  cups: ["Splash Cup", "Turbo Cup"],
};
/** The name of a cup mustn't be a retired one. */
export const cups: Cup[] = [{ name: "Soap Cup", tracks: courses.slice(0, 3) }];
export type Mode = "race" | "trophy" | "timer";
export const difficulties = ["Chill", "Sport", "Turbo"] as const;
export type Difficulty = (typeof difficulties)[number];
export const medals = ["Gold", "Silver", "Bronze"] as const;
export function medal(track: Circuit, time?: number) {
  return time ? medals[track.targets.findIndex((t) => time <= t)] : undefined;
}
export function nextTarget(track: Circuit, time?: number) {
  const i = time ? track.targets.findIndex((t) => time <= t) : -1;
  const target = i < 0 ? 2 : i - 1;
  return target < 0
    ? ""
    : medals[target] + " " + timeText(track.targets[target]!);
}
export const points = [12, 9, 7, 5, 3, 1];

export interface Progress {
  finishes: number;
  wins: number;
  bubbles: number;
  drifts: number;
  medals: Record<string, number>;
  trials: Record<string, number>;
  /** Circuits with a trial whose time no longer counts, because it's from
   * v0.0.1 or the circuit is gone. They still count towards Polar Pop. */
  pastTrials: string[];
}
export function triedCircuits({ trials, pastTrials }: Progress) {
  return new Set([...Object.keys(trials), ...pastTrials]).size;
}
/** Whether each of these cups was won. */
const champion = ({ medals }: Progress, names: string[]) =>
  names.every((name) => medals[name] === 1);
interface Bar {
  name: string;
  livery: Livery;
  handling: Handling;
  goal: string;
  unlocked: (progress: Progress) => boolean;
}

const style = (
  emblem: Livery["emblem"],
  body: number,
  stripe: number,
  frames = 0x13244b,
  lens = 0x15336c,
): Livery => ({ emblem, body, stripe, frames, lens });
export const bars: Bar[] = [
  {
    name: "Bubblegum",
    livery: PINK,
    handling: { speed: 30, grip: 1, burst: 1 },
    goal: "",
    unlocked: () => true,
  },
  {
    name: "Fresh Mint",
    livery: style("mint", 0x9ccbb0, 0x7fb196, 0x02314d, 0x09687a),
    handling: { speed: 28.9, grip: 1.27, burst: 0.98 },
    goal: "",
    unlocked: () => true,
  },
  {
    name: "Lemon Drop",
    livery: style("sun", 0xe8cb62, 0xceb04a),
    handling: { speed: 31.5, grip: 0.85, burst: 0.96 },
    goal: "Finish a race",
    unlocked: (p) => p.finishes > 0,
  },
  {
    name: "Blue Lagoon",
    livery: style("waves", 0x74a5c6, 0x5a8bad, 0x152856, 0x155977),
    handling: { speed: 29.4, grip: 1.05, burst: 1.18 },
    goal: "Collect 15 bubbles",
    unlocked: (p) => p.bubbles >= 15,
  },
  {
    name: "Wild Berry",
    livery: style("berries", 0x9775aa, 0x7d5c91, 0x341852, 0x791b6e),
    handling: { speed: 30.3, grip: 0.79, burst: 1.29 },
    goal: "Throw your soap 10 times",
    unlocked: (p) => p.drifts >= 10,
  },
  {
    name: "Peach Fizz",
    livery: style("heart", 0xe89f74, 0xce855b, 0x251644, 0x782245),
    handling: { speed: 30.2, grip: 1.14, burst: 0.91 },
    goal: "Win a race",
    unlocked: (p) => p.wins > 0,
  },
  {
    name: "Polar Pop",
    livery: style("snow", 0xe9ece8, 0xcfd5d3, 0x22497c, 0x007bce),
    handling: { speed: 31, grip: 0.93, burst: 1.05 },
    goal: "Set 3 time trial records",
    unlocked: (p) => triedCircuits(p) >= 3,
  },
  {
    name: "Midnight",
    livery: style("moon", 0x434c60, 0x343c4e, 0xffac0e, 0x451741),
    handling: { speed: 32.1, grip: 0.78, burst: 1 },
    goal: "Win the cup",
    unlocked: (p) =>
      champion(p, retired.cups) ||
      champion(
        p,
        cups.map(({ name }) => name),
      ),
  },
];

export function timeText(seconds: number) {
  const ticks = Math.floor(seconds * 1000 + 0.00001);
  return (
    Math.floor(ticks / 60000) +
    ":" +
    String(Math.floor((ticks % 60000) / 1000)).padStart(2, "0") +
    "." +
    String(ticks % 1000).padStart(3, "0")
  );
}
export function place(n: number) {
  return n + (["st", "nd", "rd"][n - 1] ?? "th");
}

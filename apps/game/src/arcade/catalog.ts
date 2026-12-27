import { parseCircuits } from "@soap/track-schema";
import type { Circuit } from "@soap/track-schema";
import type { Handling } from "@soap/physics";
import { PINK, type Livery } from "../art/racer";
import recipes from "./circuits.json";

export const courses = parseCircuits(recipes);
export const cups = [
  { name: "Splash Cup", tracks: courses.slice(0, 3) },
  { name: "Turbo Cup", tracks: courses.slice(3, 6) },
];
export type Cup = (typeof cups)[number];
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
  /** Circuits with a trial in v0.0.1. Their times no longer count, but they
   * still count towards Polar Pop. */
  pastTrials: string[];
}
export function triedCircuits({ trials, pastTrials }: Progress) {
  return new Set([...Object.keys(trials), ...pastTrials]).size;
}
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
    livery: style("mint", 0x18e4b0, 0xfffeee, 0x02314d, 0x09687a),
    handling: { speed: 28.9, grip: 1.27, burst: 0.98 },
    goal: "",
    unlocked: () => true,
  },
  {
    name: "Lemon Drop",
    livery: style("sun", 0xffce16, 0xff603c),
    handling: { speed: 31.5, grip: 0.85, burst: 0.96 },
    goal: "Finish a race",
    unlocked: (p) => p.finishes > 0,
  },
  {
    name: "Blue Lagoon",
    livery: style("waves", 0x32a4ff, 0xfffbf2, 0x152856, 0x155977),
    handling: { speed: 29.4, grip: 1.05, burst: 1.18 },
    goal: "Collect 15 bubbles",
    unlocked: (p) => p.bubbles >= 15,
  },
  {
    name: "Wild Berry",
    livery: style("berries", 0xb576ff, 0x93fffb, 0x341852, 0x791b6e),
    handling: { speed: 30.3, grip: 0.79, burst: 1.29 },
    goal: "Throw your soap 10 times",
    unlocked: (p) => p.drifts >= 10,
  },
  {
    name: "Peach Fizz",
    livery: style("heart", 0xff753e, 0xfff241, 0x251644, 0x782245),
    handling: { speed: 30.2, grip: 1.14, burst: 0.91 },
    goal: "Win a race",
    unlocked: (p) => p.wins > 0,
  },
  {
    name: "Polar Pop",
    livery: style("snow", 0xecffff, 0x1280e8, 0x22497c, 0x007bce),
    handling: { speed: 31, grip: 0.93, burst: 1.05 },
    goal: "Set 3 time trial records",
    unlocked: (p) => triedCircuits(p) >= 3,
  },
  {
    name: "Midnight",
    livery: style("moon", 0x363778, 0xffd625, 0xffac0e, 0x451741),
    handling: { speed: 32.1, grip: 0.78, burst: 1 },
    goal: "Win both Grand Prix cups",
    unlocked: (p) => cups.every((c) => p.medals[c.name] === 1),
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

export const themes = {
  bath: {
    label: "Bathroom",
    road: 0x8ddcf5,
    wall: 0x53cee6,
    ground: 0x37b4d3,
    accent: 0xff5959,
    trim: 0x107fd1,
    haze: 0xcbfaff,
  },
  kitchen: {
    label: "Kitchen",
    road: 0xffe2a9,
    wall: 0xffdb8e,
    ground: 0xc37432,
    accent: 0xff4c23,
    trim: 0x11a568,
    haze: 0xfff2c9,
  },
  office: {
    label: "Home office",
    road: 0xb0c4e7,
    wall: 0x73b8e6,
    ground: 0x9b5538,
    accent: 0xffaa13,
    trim: 0x34467f,
    haze: 0xf1dafa,
  },
  laundry: {
    label: "Laundry",
    road: 0xd3bbf3,
    wall: 0xa47ddd,
    ground: 0x6059ab,
    accent: 0x03c9e5,
    trim: 0xe44187,
    haze: 0xffdfed,
  },
  toys: {
    label: "Playroom",
    road: 0xffc985,
    wall: 0x83d9fe,
    ground: 0x24948d,
    accent: 0xff4330,
    trim: 0x1364cb,
    haze: 0xfff0d1,
  },
  arcade: {
    label: "Arcade",
    road: 0x403b91,
    wall: 0x251958,
    ground: 0x131342,
    accent: 0xff3dc4,
    trim: 0x1af1fa,
    haze: 0x372064,
  },
};
export type Theme = (typeof themes)[Circuit["room"]];

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bars, courses, cups, triedCircuits } from "./catalog";
import { ProfileStore, award, readProfile, startCup } from "./profile";
import { Race } from "./race";
import { loadReplay, Tape } from "./replay";

const disk = new Map<string, string>();
let full = false;

beforeEach(() => {
  disk.clear();
  full = false;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => disk.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw Error("Quota exceeded");
      disk.set(key, value);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("shared browser profile", () => {
  it("saves only the settings changed here and imports the latest unlocks", () => {
    const left = new ProfileStore();
    const right = new ProfileStore();
    right.profile.skin = 1;
    right.profile.difficulty = "Turbo";
    right.profile.options.music = 0.15;
    right.profile.finishes = 1;
    right.profile.trials["bubble-bay"] = 51;
    right.profile.placings.Chill["desk-derby"] = 2;
    expect(right.save()).toBe("saved");

    left.profile.options.muted = true;
    expect(left.save()).toBe("saved");
    expect(left.profile.finishes).toBe(1);
    expect(left.profile.options.music).not.toBe(0.15);
    right.profile.options.camera = "Wide";
    right.save();
    expect(new ProfileStore().profile).toMatchObject({
      finishes: 1,
      skin: 1,
      difficulty: "Turbo",
      trials: { "bubble-bay": 51 },
      placings: { Chill: { "desk-derby": 2 } },
      options: { music: 0.15, muted: true, camera: "Wide" },
    });
  });

  it("checks the current record at the flag before replacing a ghost", () => {
    const first = new ProfileStore();
    const second = new ProfileStore();
    const race = new Race(courses[0]!, 0, "Sport", true);
    race.player.finish = 45;
    award(first.profile, race, null);
    first.save();
    race.player.finish = 52;
    second.refresh();
    expect(award(second.profile, race, null)).toMatchObject({
      best: false,
      previous: 45,
    });
    second.save();
    first.refresh();
    first.refresh();
    expect(first.profile.finishes).toBe(2);
    expect(first.profile.trials[race.track.id]).toBe(45);
  });

  it("keeps local awards through a quota failure without adding them twice", () => {
    const a = new ProfileStore();
    const b = new ProfileStore();
    a.profile.drifts = 6;
    a.profile.records["bubble-bay"] = 72;
    full = true;
    expect(a.save()).toBe("unavailable");
    full = false;
    b.profile.drifts = 2;
    b.profile.records["bubble-bay"] = 69;
    b.save();
    a.refresh();
    a.save();
    b.save();
    expect(new ProfileStore().profile).toMatchObject({
      drifts: 8,
      records: { "bubble-bay": 69 },
    });
  });

  it("keeps new standings safe when an older tab changes settings or finishes a different cup round", () => {
    const a = new ProfileStore();
    const b = new ProfileStore();
    const menu = new ProfileStore();
    const round = (store: ProfileStore, index: number) => {
      const p = store.profile;
      const cup = cups[index]!;
      const t = p.tour ?? startCup(p, cup);
      const race = new Race(cup.tracks[t.round]!, 0, "Sport");
      race.player.finish = 61;
      award(p, race, t);
      return store.save();
    };
    expect(round(a, 0)).toBe("saved");
    b.profile.options.muted = true;
    expect(b.save()).toBe("saved");
    expect(round(b, 1)).toBe("cup-conflict");
    expect(b.profile.tour?.cup).toBe(1);
    expect(round(a, 0)).toBe("saved");
    menu.refresh(true);
    expect(menu.profile.tour).toMatchObject({ cup: 0, round: 2 });
    expect(menu.profile.finishes).toBe(3);
    expect(round(a, 0)).toBe("saved");
    menu.profile.options.camera = "Wide";
    menu.save();
    expect(new ProfileStore().profile.tour).toBeNull();
  });
});

describe("a save from v0.0.1", () => {
  const v1 = "soap-racer:arcade:v1";
  const v2 = "soap-racer:arcade:v2";
  // Everything unlocked, with Polar Pop equipped and a cup half finished.
  const earned = {
    finishes: 41,
    wins: 9,
    drifts: 212,
    bubbles: 118,
    medals: { "Splash Cup": 1, "Turbo Cup": 1 },
    placings: {
      Chill: { "bubble-bay": 1, "Splash Cup": 1 },
      Sport: { "desk-derby": 2, "Turbo Cup": 1 },
      Turbo: { "neon-nights": 4 },
    },
    tour: {
      cup: 1,
      round: 2,
      skin: 6,
      difficulty: "Turbo",
      scores: [21, 21, 14, 8, 8, 2],
      order: [1, 0, 2, 4, 3, 5],
    },
    skin: 6,
    difficulty: "Turbo",
    options: {
      muted: true,
      effects: 0.3,
      music: 0.1,
      calm: true,
      camera: "Soap cam",
      cruise: true,
      ghost: false,
      hints: false,
      quality: "Low",
    },
  };
  const times = {
    trials: { "bubble-bay": 44.2, "citrus-sprint": 71.5, "desk-derby": 80 },
    records: { "bubble-bay": 47.9, "neon-nights": 95.25 },
  };
  const old = JSON.stringify({ ...earned, ...times });

  it("keeps every unlock, placing, cup and setting, and drops the times", () => {
    disk.set(v1, old);
    const { profile } = new ProfileStore();
    expect(profile).toEqual({
      ...earned,
      trials: {},
      records: {},
      pastTrials: ["bubble-bay", "citrus-sprint", "desk-derby"],
    });
    expect(bars.every((bar) => bar.unlocked(profile))).toBe(true);
  });

  it("is read once and never changed", () => {
    disk.set(v1, old);
    const store = new ProfileStore();
    expect(disk.has(v2)).toBe(false);
    const race = new Race(courses[0]!, 6, "Sport", true);
    race.player.finish = 58;
    // Slower than the old time, which no longer counts.
    expect(award(store.profile, race, null)).toMatchObject({
      best: true,
      previous: Infinity,
      unlocks: [],
    });
    expect(store.save()).toBe("saved");
    expect(disk.get(v1)).toBe(old);

    // From here on only the new save counts.
    disk.set(v1, JSON.stringify({ finishes: 900, wins: 900 }));
    const { profile } = new ProfileStore();
    expect(profile).toMatchObject({
      finishes: 42,
      wins: 9,
      skin: 6,
      trials: { "bubble-bay": 58 },
      records: {},
    });
    expect(bars.every((bar) => bar.unlocked(profile))).toBe(true);
  });

  it("survives a full disk and two tabs without counting anything twice", () => {
    disk.set(v1, old);
    const a = new ProfileStore();
    const b = new ProfileStore();
    a.profile.finishes++;
    full = true;
    expect(a.save()).toBe("unavailable");
    full = false;
    b.profile.finishes++;
    expect(b.save()).toBe("saved");
    expect(a.save()).toBe("saved");
    expect(new ProfileStore().profile).toMatchObject({
      finishes: 43,
      wins: 9,
      drifts: 212,
      bubbles: 118,
    });
  });

  it("counts circuits tried before and after towards Polar Pop once each", () => {
    disk.set(
      v1,
      JSON.stringify({ trials: { "bubble-bay": 50, "desk-derby": 80 } }),
    );
    const store = new ProfileStore();
    const polarPop = bars[6]!;
    const finish = (track: (typeof courses)[number]) => {
      const race = new Race(track, 0, "Sport", true);
      race.player.finish = 99;
      return award(store.profile, race, null).unlocks.map((bar) => bar.name);
    };
    expect(triedCircuits(store.profile)).toBe(2);
    expect(finish(courses[0]!)).not.toContain(polarPop.name);
    expect(polarPop.unlocked(store.profile)).toBe(false);
    expect(finish(courses[5]!)).toContain(polarPop.name);
    store.save();
    expect(polarPop.unlocked(new ProfileStore().profile)).toBe(true);
  });

  it("leaves old ghosts in place without playing them", () => {
    const race = new Race(courses[0]!, 0, "Sport", true);
    race.player.input.throttle = 1;
    const tape = new Tape(race);
    tape.capture();
    while (!race.player.finish) {
      race.step(race.player.input);
      tape.capture();
    }
    const { finish } = race.player;
    tape.save(true);
    const ghost = disk.get("soap-racer:ghost:v2:bubble-bay")!;
    expect(loadReplay("bubble-bay", finish)).not.toBeNull();
    disk.clear();
    disk.set("soap-racer:ghost:v1:bubble-bay", ghost);
    expect(loadReplay("bubble-bay", finish)).toBeNull();
    expect(disk.get("soap-racer:ghost:v1:bubble-bay")).toBe(ghost);
  });

  it("accepts only known circuits as tried, and copes with a broken save", () => {
    expect(
      readProfile({ pastTrials: ["nowhere", 3, "desk-derby", "desk-derby"] })
        .pastTrials,
    ).toEqual(["desk-derby"]);
    expect(readProfile({ pastTrials: "bubble-bay" }).pastTrials).toEqual([]);
    disk.set(v1, "{not json");
    expect(new ProfileStore().profile.finishes).toBe(0);
  });
});

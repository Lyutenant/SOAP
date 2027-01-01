import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bars, courses, retired, triedCircuits } from "./catalog";
import { ProfileStore, award, readProfile } from "./profile";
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
    removeItem: (key: string) => disk.delete(key),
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
    right.profile.trials["the-plunge"] = 171;
    right.profile.pastTrials.push("spin-city");
    right.profile.placings.Chill["the-plunge"] = 2;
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
      trials: { "the-plunge": 171 },
      pastTrials: ["spin-city"],
      placings: { Chill: { "the-plunge": 2 } },
      options: { music: 0.15, muted: true, camera: "Wide" },
    });
  });

  it("checks the current record at the flag before replacing a ghost", () => {
    const first = new ProfileStore();
    const second = new ProfileStore();
    const race = new Race(courses[0]!, 0, "Sport", true);
    race.player.finish = 145;
    award(first.profile, race, null);
    first.save();
    race.player.finish = 152;
    second.refresh();
    expect(award(second.profile, race, null)).toMatchObject({
      best: false,
      previous: 145,
    });
    second.save();
    first.refresh();
    first.refresh();
    expect(first.profile.finishes).toBe(2);
    expect(first.profile.trials[race.track.id]).toBe(145);
  });

  it("keeps local awards through a quota failure without adding them twice", () => {
    const a = new ProfileStore();
    const b = new ProfileStore();
    a.profile.drifts = 6;
    a.profile.records["the-plunge"] = 172;
    full = true;
    expect(a.save()).toBe("unavailable");
    full = false;
    b.profile.drifts = 2;
    b.profile.records["the-plunge"] = 169;
    b.save();
    a.refresh();
    a.save();
    b.save();
    expect(new ProfileStore().profile).toMatchObject({
      drifts: 8,
      records: { "the-plunge": 169 },
    });
  });
});

/** The soaps that a save has unlocked. */
const names = (profile: Parameters<(typeof bars)[number]["unlocked"]>[0]) =>
  bars.filter((bar) => bar.unlocked(profile)).map(({ name }) => name);
const v1 = "soap-racer:arcade:v1";
const v2 = "soap-racer:arcade:v2";
const v3 = "soap-racer:arcade:v3";
const ghost = (id: string) => "soap-racer:ghost:v2:" + id;

describe("a save from v0.1.0", () => {
  const six = retired.circuits;
  const times = Object.fromEntries(six.map((id, i) => [id, 60.25 + i]));
  const places = Object.fromEntries(six.map((id, i) => [id, 1 + i]));
  const save = {
    finishes: 88,
    wins: 12,
    drifts: 340,
    bubbles: 205,
    trials: times,
    records: times,
    pastTrials: ["bubble-bay"],
    medals: { "Splash Cup": 1, "Turbo Cup": 1 },
    placings: {
      Chill: { ...places, "Splash Cup": 1 },
      Sport: { ...places, "Turbo Cup": 1 },
      Turbo: {},
    },
    // The second cup, one round from its end.
    tour: {
      cup: 1,
      round: 2,
      skin: 7,
      difficulty: "Turbo",
      scores: [21, 21, 14, 8, 8, 2],
      order: [1, 0, 2, 4, 3, 5],
    },
    skin: 7,
    difficulty: "Turbo",
    options: {
      muted: true,
      effects: 0.3,
      music: 0.1,
      calm: true,
      camera: "Soap cam",
      ghost: false,
      hints: false,
      quality: "Low",
    },
  };
  const { finishes, wins, drifts, bubbles, skin, difficulty, options } = save;
  const kept = {
    ...{ finishes, wins, drifts, bubbles, skin, difficulty, options },
    medals: save.medals,
    trials: {},
    records: {},
    placings: { Chill: {}, Sport: {}, Turbo: {} },
    pastTrials: six,
    tour: null,
  };

  it("keeps its soaps, wins, counters and settings, and drops the old maps", () => {
    disk.set(v2, JSON.stringify(save));
    for (const id of [...six, "the-plunge"]) disk.set(ghost(id), "{}");
    const store = new ProfileStore();
    expect(store.profile).toEqual(kept);
    expect(names(store.profile)).toHaveLength(bars.length);

    // And again after it's written in the new form.
    store.profile.trials["the-plunge"] = 158;
    full = true;
    expect(store.save()).toBe("unavailable");
    expect(disk.has(ghost("bubble-bay"))).toBe(true);
    full = false;
    expect(store.save()).toBe("saved");
    const { profile } = new ProfileStore();
    expect(profile).toEqual({ ...kept, trials: { "the-plunge": 158 } });
    expect(names(profile)).toHaveLength(bars.length);
    // Their ghosts would only take up space.
    expect([...disk.keys()]).toEqual([v2, ghost("the-plunge"), v3]);
  });

  it("is only read, so v0.1.0 can't undo what came later", () => {
    disk.set(v2, JSON.stringify(save));
    const store = new ProfileStore();
    store.profile.trials["the-plunge"] = 158;
    expect(store.save()).toBe("saved");
    expect(disk.get(v2)).toBe(JSON.stringify(save));
    // An old tab saves what it knows.
    disk.set(v2, JSON.stringify({ ...save, trials: {}, pastTrials: [] }));
    const { profile } = new ProfileStore();
    expect(profile.trials).toEqual({ "the-plunge": 158 });
    expect(names(profile)).toHaveLength(bars.length);
  });

  it("doesn't unlock anything that wasn't earned", () => {
    const two = { "bubble-bay": 50, "desk-derby": 80 };
    disk.set(
      v2,
      JSON.stringify({ trials: two, medals: { "Splash Cup": 1 }, skin: 7 }),
    );
    const { profile } = new ProfileStore();
    expect(names(profile)).toEqual(names(readProfile(null)));
    expect(profile.skin).toBe(0);
    // One cup and two trials aren't lost either.
    expect(profile.medals).toEqual({ "Splash Cup": 1 });
    expect(triedCircuits(profile)).toBe(2);
  });

  it("isn't undone by a tab that still has nothing", () => {
    const idle = new ProfileStore();
    disk.set(v2, JSON.stringify(save));
    idle.profile.options.camera = "Wide";
    expect(idle.save()).toBe("saved");
    expect(names(new ProfileStore().profile)).toHaveLength(bars.length);
  });
});

describe("a save that could turn acceleration off", () => {
  it.each([v1, v2, v3])("loses only that setting, under %s", (key) => {
    disk.set(key, JSON.stringify({ options: { cruise: false, music: 0.2 } }));
    const { options } = new ProfileStore().profile;
    expect(options).toEqual({ ...readProfile(null).options, music: 0.2 });
    expect(options).not.toHaveProperty("cruise");
  });
});

describe("a save from v0.0.1", () => {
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

  it("keeps every unlock and setting, and drops the old maps", () => {
    disk.set(v1, old);
    const { profile } = new ProfileStore();
    expect(profile).toEqual({
      ...earned,
      placings: { Chill: {}, Sport: {}, Turbo: {} },
      tour: null,
      trials: {},
      records: {},
      pastTrials: ["bubble-bay", "citrus-sprint", "desk-derby"],
    });
    expect(bars.every((bar) => bar.unlocked(profile))).toBe(true);
  });

  it("is read once and never changed", () => {
    disk.set(v1, old);
    const store = new ProfileStore();
    expect(disk.has(v3)).toBe(false);
    const race = new Race(courses[0]!, 6, "Sport", true);
    race.player.finish = 158;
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
      trials: { "the-plunge": 158 },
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
    expect(triedCircuits(store.profile)).toBe(2);
    expect(polarPop.unlocked(store.profile)).toBe(false);
    const race = new Race(courses[0]!, 0, "Sport", true);
    race.player.finish = 199;
    expect(award(store.profile, race, null).unlocks).toContain(polarPop);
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
    const { id } = race.track;
    const saved = disk.get(ghost(id))!;
    expect(loadReplay(id, finish)).not.toBeNull();
    disk.clear();
    disk.set("soap-racer:ghost:v1:" + id, saved);
    expect(loadReplay(id, finish)).toBeNull();
    expect(disk.get("soap-racer:ghost:v1:" + id)).toBe(saved);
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

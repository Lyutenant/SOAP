import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { courses, cups } from "./catalog";
import { ProfileStore, award, startCup } from "./profile";
import { Race } from "./race";

describe("shared browser profile", () => {
  let full = false;

  beforeEach(() => {
    let data: string | null = null;
    full = false;
    vi.stubGlobal("localStorage", {
      getItem: () => data,
      setItem: (_: string, value: string) => {
        if (full) throw Error("Quota exceeded");
        data = value;
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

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

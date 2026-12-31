import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bars, courses, cups, retired } from "./catalog";
import {
  award,
  blankProfile,
  ProfileStore,
  readProfile,
  standings,
  startCup,
  type Profile,
} from "./profile";
import { Race } from "./race";
import { cupPicker } from "./screens";
import { title } from "./title";

const [cup] = cups as [(typeof cups)[number]];
/** Finishes the next round. The player comes in at a place from 0 to 5. */
function round(p: Profile, place = 0) {
  const tour = p.tour ?? startCup(p, cup);
  const race = new Race(cup.tracks[tour.round]!, p.skin, "Sport");
  const [player, ...rivals] = race.field;
  rivals.splice(place, 0, player!);
  race.order.splice(0, 6, ...rivals);
  race.player.finish = 171;
  return { tour, ...award(p, race, tour) };
}

describe("Grand Prix", () => {
  it("has a round on each circuit, and a new name", () => {
    expect(cup.tracks).toEqual(courses);
    expect(retired.cups).not.toContain(cup.name);
    expect(title()).toContain("Grand Prix");
    expect(cupPicker(blankProfile())).toContain("Paper Jam");
  });
  it("drops inconsistent standings without losing other records", () => {
    const p = blankProfile();
    const tour = startCup(p, cup);
    const records = { "boiling-point": 117 };
    tour.round = 1;
    tour.scores = [12, 9, 7, 5, 3, 1];
    expect(readProfile({ tour, records }).tour).toEqual(tour);
    tour.scores[3] = 12;
    expect(readProfile({ tour, records })).toMatchObject({
      tour: null,
      records,
    });
    tour.round = 2;
    tour.scores = [13, 12, 12, 12, 12, 13];
    expect(readProfile({ tour }).tour).toEqual(tour);
    tour.order = [0, 0, 2, 3, 4, 5];
    expect(readProfile({ tour }).tour).toBeNull();
  });
  it("doesn't resume a cup from v0.1.0, which was saved by number", () => {
    const tour = {
      ...startCup(blankProfile(), cup),
      round: 1,
      scores: [12, 9, 7, 5, 3, 1],
    };
    expect(readProfile({ tour }).tour).toEqual(tour);
    expect(readProfile({ tour: { ...tour, cup: 0 } }).tour).toBeNull();
  });
  it("restores each round and counts a win only after the third", () => {
    let p = blankProfile();
    const midnight = bars.at(-1)!;
    for (const i of [0, 1, 2]) {
      const { tour, unlocks } = round(p);
      p = readProfile(JSON.parse(JSON.stringify(p)));
      expect(standings(tour)[0]).toBe(0);
      if (i < 2) {
        expect(p.tour?.round).toBe(i + 1);
        expect(p.tour?.scores[0]).toBe(12 * (i + 1));
        expect(p.medals).toEqual({});
        expect(midnight.unlocked(p)).toBe(false);
      } else {
        expect(p.tour).toBeNull();
        expect(p.medals).toEqual({ [cup.name]: 1 });
        expect(p.placings.Sport[cup.name]).toBe(1);
        expect(p.placings.Chill[cup.name]).toBeUndefined();
        expect(unlocks).toContain(midnight);
      }
    }
  });
  it("doesn't give Midnight for a lost cup", () => {
    const p = blankProfile();
    for (let i = 0; i < 3; i++) round(p, 5);
    expect(p.medals[cup.name]).toBe(6);
    expect(bars.at(-1)!.unlocked(p)).toBe(false);
  });
});

describe("a cup in two tabs", () => {
  const disk = new Map<string, string>();
  beforeEach(() => {
    disk.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => disk.get(key) ?? null,
      setItem: (key: string, value: string) => disk.set(key, value),
      removeItem: (key: string) => disk.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps new standings safe when an older tab changes settings or finishes another round", () => {
    const a = new ProfileStore();
    const b = new ProfileStore();
    const menu = new ProfileStore();
    const next = (store: ProfileStore, place: number) => {
      round(store.profile, place);
      return store.save();
    };
    expect(next(a, 0)).toBe("saved");
    b.profile.options.muted = true;
    expect(b.save()).toBe("saved");
    expect(next(b, 3)).toBe("cup-conflict");
    expect(b.profile.tour?.scores[0]).toBe(5);
    expect(next(a, 0)).toBe("saved");
    menu.refresh(true);
    expect(menu.profile.tour).toMatchObject({ cup: cup.name, round: 2 });
    expect(menu.profile.tour?.scores[0]).toBe(24);
    expect(menu.profile.finishes).toBe(3);
    expect(next(a, 0)).toBe("saved");
    menu.profile.options.camera = "Wide";
    menu.save();
    expect(new ProfileStore().profile.tour).toBeNull();
  });
});

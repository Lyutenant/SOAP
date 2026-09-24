import { describe, expect, it } from "vitest";
import {
  type Medals,
  medalFor,
  newlyUnlocked,
  nextMedal,
  parseMedals,
  tallyMedals,
  unlockedSkins,
  unlockRequirement,
} from "./progress";

const medals: Medals = { gold: 20, silver: 25, bronze: 30 };

describe("parseMedals", () => {
  it("accepts an ordered block of positive times", () => {
    expect(parseMedals({ gold: 20, silver: 25, bronze: 30 })).toEqual(medals);
  });

  it("rejects missing, malformed or out-of-order blocks", () => {
    expect(parseMedals(undefined)).toBeNull();
    expect(parseMedals("fast")).toBeNull();
    expect(parseMedals({ gold: 20, silver: 25 })).toBeNull();
    expect(parseMedals({ gold: "20", silver: 25, bronze: 30 })).toBeNull();
    expect(parseMedals({ gold: -1, silver: 25, bronze: 30 })).toBeNull();
    expect(parseMedals({ gold: 30, silver: 25, bronze: 20 })).toBeNull();
    expect(parseMedals({ gold: 20, silver: Infinity, bronze: 30 })).toBeNull();
  });
});

describe("medalFor", () => {
  it("awards the best tier the time beats (ties count)", () => {
    expect(medalFor(19, medals)).toBe("gold");
    expect(medalFor(20, medals)).toBe("gold");
    expect(medalFor(24.99, medals)).toBe("silver");
    expect(medalFor(30, medals)).toBe("bronze");
    expect(medalFor(30.01, medals)).toBeNull();
  });

  it("gives nothing without a time or without medals", () => {
    expect(medalFor(null, medals)).toBeNull();
    expect(medalFor(10, null)).toBeNull();
  });
});

describe("nextMedal", () => {
  it("names the next tier up and its target", () => {
    expect(nextMedal(null, medals)).toEqual({ tier: "bronze", seconds: 30 });
    expect(nextMedal("bronze", medals)).toEqual({
      tier: "silver",
      seconds: 25,
    });
    expect(nextMedal("silver", medals)).toEqual({ tier: "gold", seconds: 20 });
    expect(nextMedal("gold", medals)).toBeNull();
    expect(nextMedal(null, null)).toBeNull();
  });
});

describe("skin unlocks", () => {
  it("starts with mint and rose only", () => {
    expect(unlockedSkins(tallyMedals([null, null]))).toEqual(["mint", "rose"]);
  });

  it("unlocks lemon at one bronze and lavender at one silver", () => {
    expect(unlockedSkins(tallyMedals(["bronze"]))).toEqual([
      "mint",
      "rose",
      "lemon",
    ]);
    expect(unlockedSkins(tallyMedals(["silver"]))).toEqual([
      "mint",
      "rose",
      "lemon",
      "lavender",
    ]);
  });

  it("unlocks ocean at three medals of any tier and gold at one gold", () => {
    expect(
      unlockedSkins(tallyMedals(["bronze", "bronze", "bronze"])),
    ).toContain("ocean");
    expect(unlockedSkins(tallyMedals(["gold"]))).toEqual([
      "mint",
      "rose",
      "lemon",
      "lavender",
      "gold",
    ]);
  });

  it("reports only the skins a run newly unlocked", () => {
    expect(
      newlyUnlocked(
        tallyMedals(["bronze", "bronze", null]),
        tallyMedals(["bronze", "bronze", "gold"]),
      ),
    ).toEqual(["lavender", "ocean", "gold"]);
    expect(newlyUnlocked(tallyMedals(["gold"]), tallyMedals(["gold"]))).toEqual(
      [],
    );
  });

  it("describes what a locked skin needs", () => {
    expect(unlockRequirement("lemon")).toBe("Earn a bronze medal");
    expect(unlockRequirement("ocean")).toBe("Earn 3 medals");
    expect(unlockRequirement("gold")).toBe("Earn a gold medal");
  });
});

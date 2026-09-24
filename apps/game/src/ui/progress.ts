import type { SoapSkin } from "../render/soapVisual";

/**
 * Medals and cosmetic unlocks, computed from stored best times against
 * each track's optional `medals` block (track format 1.2). Pure; no DOM
 * or storage access — callers pass the numbers in.
 */

export type MedalTier = "gold" | "silver" | "bronze";

/** Target times in seconds; lower is better (gold ≤ silver ≤ bronze). */
export interface Medals {
  gold: number;
  silver: number;
  bronze: number;
}

export const MEDAL_TIERS: readonly MedalTier[] = ["gold", "silver", "bronze"];

export const MEDAL_NAMES: Record<MedalTier, string> = {
  gold: "Gold",
  silver: "Silver",
  bronze: "Bronze",
};

const RANK: Record<MedalTier, number> = { bronze: 1, silver: 2, gold: 3 };

export function medalRank(tier: MedalTier | null): number {
  return tier === null ? 0 : RANK[tier];
}

const isTime = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

/**
 * Read a track's `medals` block defensively: track data is untrusted and
 * the block is optional. Anything malformed or out of order is ignored
 * rather than guessed at.
 */
export function parseMedals(value: unknown): Medals | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const { gold, silver, bronze } = value as Record<string, unknown>;
  if (!isTime(gold) || !isTime(silver) || !isTime(bronze)) {
    return null;
  }
  if (!(gold <= silver && silver <= bronze)) {
    return null;
  }
  return { gold, silver, bronze };
}

/** The best medal a time earns, or null (no time, no medals, too slow). */
export function medalFor(
  seconds: number | null,
  medals: Medals | null,
): MedalTier | null {
  if (seconds === null || medals === null || !Number.isFinite(seconds)) {
    return null;
  }
  for (const tier of MEDAL_TIERS) {
    if (seconds <= medals[tier]) {
      return tier;
    }
  }
  return null;
}

/** The next medal above `current` and the time it needs, or null at gold. */
export function nextMedal(
  current: MedalTier | null,
  medals: Medals | null,
): { tier: MedalTier; seconds: number } | null {
  if (medals === null || current === "gold") {
    return null;
  }
  const tier: MedalTier =
    current === null ? "bronze" : current === "bronze" ? "silver" : "gold";
  return { tier, seconds: medals[tier] };
}

/** How many tracks hold at least each medal tier. */
export interface MedalTally {
  gold: number;
  silver: number;
  bronze: number;
}

export function tallyMedals(earned: readonly (MedalTier | null)[]): MedalTally {
  const tally: MedalTally = { gold: 0, silver: 0, bronze: 0 };
  for (const tier of earned) {
    const rank = medalRank(tier);
    if (rank >= RANK.bronze) tally.bronze += 1;
    if (rank >= RANK.silver) tally.silver += 1;
    if (rank >= RANK.gold) tally.gold += 1;
  }
  return tally;
}

/** Display order of the skins in the picker. */
export const SKIN_ORDER: readonly SoapSkin[] = [
  "mint",
  "rose",
  "lemon",
  "lavender",
  "ocean",
  "gold",
];

export function isSkin(value: unknown): value is SoapSkin {
  return SKIN_ORDER.includes(value as SoapSkin);
}

/** `count` tracks at `tier` or better; null = always unlocked. */
export interface SkinUnlock {
  tier: MedalTier;
  count: number;
}

export const SKIN_UNLOCKS: Record<SoapSkin, SkinUnlock | null> = {
  mint: null,
  rose: null,
  lemon: { tier: "bronze", count: 1 },
  lavender: { tier: "silver", count: 1 },
  ocean: { tier: "bronze", count: 3 },
  gold: { tier: "gold", count: 1 },
};

export function isSkinUnlocked(skin: SoapSkin, tally: MedalTally): boolean {
  const rule = SKIN_UNLOCKS[skin];
  return rule === null || tally[rule.tier] >= rule.count;
}

export function unlockedSkins(tally: MedalTally): SoapSkin[] {
  return SKIN_ORDER.filter((skin) => isSkinUnlocked(skin, tally));
}

/** Skins unlocked by `after` that `before` did not unlock. */
export function newlyUnlocked(
  before: MedalTally,
  after: MedalTally,
): SoapSkin[] {
  return SKIN_ORDER.filter(
    (skin) => isSkinUnlocked(skin, after) && !isSkinUnlocked(skin, before),
  );
}

/** Human text for a locked skin, e.g. "Earn a silver medal". */
export function unlockRequirement(skin: SoapSkin): string {
  const rule = SKIN_UNLOCKS[skin];
  if (rule === null) {
    return "Unlocked";
  }
  if (rule.tier === "bronze" && rule.count > 1) {
    return `Earn ${rule.count} medals`;
  }
  const name = MEDAL_NAMES[rule.tier].toLowerCase();
  return rule.count === 1
    ? `Earn a ${name} medal`
    : `Earn ${rule.count} ${name} medals`;
}

import { h } from "./dom";
import { formatTime } from "./format";
import {
  MEDAL_NAMES,
  MEDAL_TIERS,
  type MedalTier,
  type Medals,
} from "./progress";

/** A medal disc drawn in CSS; `null` draws the empty "not yet" ring. */
export function medalBadge(
  tier: MedalTier | null,
  size: "sm" | "md" | "xl" = "md",
): HTMLSpanElement {
  return h("span", {
    className: `medal medal-${tier ?? "none"} medal-${size}`,
    attrs: {
      role: "img",
      "aria-label":
        tier === null ? "No medal yet" : `${MEDAL_NAMES[tier]} medal`,
    },
  });
}

/** Row of the three target times; the earned tier and better are lit. */
export function medalTargets(
  medals: Medals,
  earned: MedalTier | null,
): HTMLDivElement {
  const rank = { gold: 3, silver: 2, bronze: 1 } as const;
  const earnedRank = earned === null ? 0 : rank[earned];
  return h(
    "div",
    { className: "medal-targets" },
    MEDAL_TIERS.map((tier) =>
      h(
        "span",
        {
          className: `medal-chip medal-chip-${tier}${rank[tier] <= earnedRank ? " earned" : ""}`,
          attrs: { title: `${MEDAL_NAMES[tier]} ${formatTime(medals[tier])}` },
        },
        [
          h("span", { className: `medal-dot medal-${tier}` }),
          h("span", {
            className: "medal-chip-time",
            text: formatTime(medals[tier]),
          }),
        ],
      ),
    ),
  );
}

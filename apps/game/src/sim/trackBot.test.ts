import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { AutopilotConfig } from "../track/autopilot";
import { runTrackBot, type BotResult } from "./headless";

/**
 * The track bot: a headless Havok autopilot drives every shipped track
 * (tracks/index.json) from the start grid to the finish, proving each
 * one can be finished and measuring the times medals are set from.
 */

const tracksRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "..",
  "tracks",
);
const trackIds = JSON.parse(
  readFileSync(join(tracksRoot, "index.json"), "utf8"),
) as string[];

/**
 * Driving styles. The soap's handling is chaotic enough that one tuning
 * can meet a trap another drives past, so a track counts as finishable
 * when a style finishes it cleanly — a track no style can finish is a
 * track bug.
 */
const STYLES: Record<string, Partial<AutopilotConfig>> = {
  racer: {},
  careful: { cornerSpeed: 1.5 },
  steady: { lookaheadBase: 0.7, maxSpeed: 3.5 },
  coast: { useBoost: false },
};
const MAX_SECONDS = 120;
const MAX_RESPAWNS = 3;

/**
 * Tracks even a well-tuned bot cannot finish, with the reason. These
 * are track bugs, reported to the track owner — not bot tuning.
 */
const KNOWN_UNFINISHABLE: Record<string, string> = {};

const respawnCount = (result: BotResult) =>
  Object.values(result.respawns).reduce((sum, n) => sum + n, 0);

function summary(style: string, result: BotResult): string {
  const r = result.respawns;
  return [
    `${result.trackId.padEnd(12)} ${style.padEnd(8)}`,
    result.finished ? `${result.seconds.toFixed(2)} s` : "DNF",
    `respawns fall ${r.fall} stall ${r.stall} worn ${r.worn} manual ${r.manual}`,
    `minMass ${result.minMass.toFixed(2)} pickups ${result.pickups}`,
    result.plannedLine ? "planned line" : "centerline",
    // Where the bot got in trouble — the spots to look at on a track.
    ...result.respawnLog.map(
      ({ reason, at }) =>
        `${reason} @ ${at.map((v) => v.toFixed(1)).join(",")}`,
    ),
  ].join(" | ");
}

describe("track bot", () => {
  for (const id of trackIds) {
    const skip = KNOWN_UNFINISHABLE[id];
    if (skip !== undefined) {
      it.skip(`finishes ${id} (skipped: ${skip})`, () => {});
      continue;
    }
    it(`finishes ${id}`, async () => {
      const results: [string, BotResult][] = [];
      for (const [style, autopilot] of Object.entries(STYLES)) {
        const result = await runTrackBot(join(tracksRoot, id), {
          maxSeconds: MAX_SECONDS,
          autopilot,
        });
        console.log(summary(style, result));
        results.push([style, result]);
      }
      const clean = results.filter(
        ([, result]) => result.finished && respawnCount(result) <= MAX_RESPAWNS,
      );
      expect(
        clean.length,
        `no style finished ${id} within ${MAX_SECONDS} s and ${MAX_RESPAWNS} respawns`,
      ).toBeGreaterThan(0);
      const best = clean.reduce((a, b) =>
        b[1].seconds < a[1].seconds ? b : a,
      );
      console.log(`${id}: best ${best[1].seconds.toFixed(2)} s (${best[0]})`);
    }, 60_000);
  }
});

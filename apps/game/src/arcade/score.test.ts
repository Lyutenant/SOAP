import { describe, expect, it } from "vitest";
import { harmony, score } from "./score";

describe("music arrangements", () => {
  it.each(Object.entries(score))(
    "%s loops on complete bars with valid pitches",
    (_, part) => {
      expect(part.tune.length % part.hits.length).toBe(0);
      for (const pattern of [part.bass, part.kick, part.hits]) {
        expect(new Set(pattern).size).toBe(pattern.length);
        expect(
          pattern.every((n) => Number.isInteger(n) && n >= 0 && n < 16),
        ).toBe(true);
      }
      for (let i = 0; i < 16; i++) {
        expect(harmony(part, i)).toHaveLength(4);
        for (const note of harmony(part, i))
          expect(part.tonic + note).toBeGreaterThanOrEqual(36);
      }
      expect(harmony(part, 16)).toEqual(harmony(part, 0));
    },
  );
});

# Soap Track Format

## Built-in arcade circuits

The six entries in `apps/game/src/arcade/circuits.json` are bundled game data. `parseCircuits` validates them with the strict Ajv schema in `packages/track-schema/src/circuit.ts` before a race is created. Each entry has a unique slug, display title, room, width, lap count and three ascending medal times in seconds (gold, silver, bronze).

- Control points are triples of horizontal X, horizontal Z and elevation. The loop joins the last point to the first. Spacing and slope are checked across that seam.
- Features are triples of kind, distance in thousandths of a lap and lateral offset in half-widths. A negative offset is left. Valid kinds are `bubble`, `pad`, `ramp`, `sticky`, `block` and `sweep`.
- The renderer selects the room's models and animation from compiled code. Circuit data cannot name a file, URL or script. There is no upload path.
- After changing a recipe, run `pnpm validate:tracks`, `pnpm test` and the browser checks. The arcade tests sample the full route, check curvature and clearance, then simulate all three laps.

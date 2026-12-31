# ADR 009 · Real rooms only

## Status

Accepted. The owner approved it with [plan 018](../plans/active/018-real-rooms.md) on 2026-12-29.

It amends [ADR 006](ADR-006-desktop-release.md), which keeps six circuits, [ADR 007](ADR-007-soap-handling.md), whose film makes the road faster each lap, and [ADR 008](ADR-008-coaster-circuits.md), which keeps two kinds of road.

## Context

[ADR 008](ADR-008-coaster-circuits.md) added The Plunge beside six toy circuits and left open whether the others would follow. The owner played it, loves it and wants every map to be made to its standard. The six are no longer needed.

The owner also wants a passing mode as in F1: a mark behind every soap that lasts one second and speeds up whoever drives on it.

## Decision

1. **The six circuits go**, with `Loop`, `Speedway`, their rooms and their format. `Ride` is the only kind of road, and `ride` is no longer optional.
2. **The bathroom's renderer becomes a kit** for realistic rooms. A room is a plan with its furniture.
3. **A one-second mark replaces the film.** Only the marks of others help, and only while accelerating. The rule lives in `packages/physics`, for the player and the rivals alike.
4. **Arrows, spills, ramps and obstacles stay in the format.** Each room draws them as things that belong there.
5. **Saves keep unlocked soaps, wins, counters and settings.** Records and ghosts of removed circuits are dropped.
6. **Grand Prix needs three circuits** and stays hidden until they exist.

## Alternatives

- **Keep the six until each has a successor.** The game never shrinks. But every change has to work on two kinds of road and in two renderers, and the owner doesn't want them.
- **Rebuild the six tracks in the new look.** Their laps are 540 m to 1 km long, nearly level, and never cross themselves. They would need new tracks anyway.
- **Keep the film and add the mark on top.** The Plunge would drive exactly as today. But from lap 2 the road is covered in rainbow, so the mark would be hard to see. In simulated races the field also spreads out more.

## Consequences

- One kind of road, one renderer and about 2,800 lines less.
- The next release has three maps instead of six, and each race is longer.
- The road no longer changes from lap to lap. What changes is where the others are.
- Times on The Plunge from the playtests don't count in the release. The playtest files keep saves of their own.

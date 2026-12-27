# Soap Handling Design

A bar of soap has momentum and no front. Steering turns the bar, not its path. The path bends only when an edge bites, and the player's skill is choosing how far sideways to go and when to catch it.

## How the bar slides

- **End-on is fast, sideways is slow.** With an end leading, the bar runs at full speed. Turned across its path, its edge grips, bends the path and scrubs off speed. The wider it goes, the harder it digs in. Turning sideways is the brake. There is no brake key.
- **Either end can lead.** After a half turn the bar carries on the other way round, as fast as before.
- **It swings past straight.** A weak pull brings the nearest end back into line, so the bar overshoots until the player catches it. A tap makes a small correction. A held key keeps the bar at an angle.
- **Space throws it.** Holding Space while steering removes that pull, so the bar swings round quickly. Its edge then also hooks the path round the bend. Holding Space without steering lets the bar keep whatever angle it has. A throw counts towards Wild Berry once the bar is 45° across its path.
- **W pushes the bar along its length**, towards the end that is further down the road. Letting go glides, and further on a soapy road.

## Soap on the road

Every bar leaves film where it slides, and more when it's sideways. Film raises top speed by up to about a fifth and takes away up to 55% of an edge's grip. It stays until the flag, so each lap is faster and harder to hold than the last. Everyone shares the same road, and every race starts clean.

In a full field each soap leaves 40% as much as in Time Trial. At full strength, the road under the player was already about half coated on lap two and left little to grip.

## Boosts, ramps and contact

- Each soap starts with one boost and can carry three. Tapping Shift spends one. A held key can't use up the whole stock. A tap of Shift or the mouse wheel is remembered between steps, even if it follows the release of a held boost. Boosts push down the road, whichever way the bar points.
- A purple ramp lifts the soap before takeoff. Press or hold Space during the first 0.49 seconds of the 0.94 second jump for a roll. Landing it gives one more boost. In the air the bar follows the bend.
- A rail takes more speed the harder the bar runs into it. The bar slaps flat against the rail and barely bounces, so one hit doesn't send it across to the other side.
- A duck or another obstacle takes more than half the speed and spins the bar. A spill holds it near 50 km/h for 0.69 seconds. Bumping another bar pushes both sideways. Lap progress is never lost.

## On the road and off it

In a race the soaps are plain bars in their own color, with the emblem on top. Sunglasses, a face and stripes would give the bar a front that it doesn't have. They appear on the title screen, in the garage and on the podium.

The eight tuning sets in `apps/game/src/arcade/catalog.ts` change cruising speed, edge grip and how long boosts last. See [the physics specification](../technical/PHYSICS.md) for how this maps to the simulation and [ADR 007](../decisions/ADR-007-soap-handling.md) for why it replaced the first release's drift boosts.

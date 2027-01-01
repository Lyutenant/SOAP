# Soap Handling Design

A bar of soap has momentum and no front. Steering turns the bar, not its path. The path bends only when an edge bites, and the player's skill is choosing how far sideways to go and when to catch it.

## How the bar slides

- **End-on is fast, sideways is slow.** With an end leading, the bar runs at full speed. Turned across its path, its edge grips, bends the path and scrubs off speed. The wider it goes, the harder it digs in. Braking while sideways slows it most.
- **Either end can lead.** After a half turn the bar carries on the other way round, as fast as before.
- **It swings past straight.** A weak pull brings the nearest end back into line, so the bar overshoots until the player catches it. A tap makes a small correction. A held key keeps the bar at an angle.
- **The brake throws it.** That's Space, S, ↓, the right mouse button or the bottom of a phone's screen. Holding it while steering removes that pull, so the bar swings round quickly. Its edge then also hooks the path round the bend. Holding it without steering leaves the pull alone, so the bar straightens up while it glides. With the mouse, a pointer near the middle counts as not steering. On a phone, a thumb that slides from a side down to the brake goes on steering. A throw counts towards Wild Berry once the bar is 45° across its path.
- **The bar pushes itself along its length**, towards the end that is further down the road, for as long as nobody brakes. The brake stops the push. At 180 km/h that alone costs about 30 km/h in half a second, and in a bend with the bar sideways about 60 km/h in 0.8 seconds.

## Soap on the road

Soap doesn't stay on the road. Each bar leaves a rainbow mark that is gone within a second. A bar that touches another one's mark accelerates harder, so whoever follows closely can pass. Its own mark does nothing for it. The mark lights up while it pulls the player, with a rising hum and a sign next to the speed. Whatever carries a bar along rinses its mark off, and there's none in the air.

## Boosts, ramps and contact

- Each soap starts with one boost and can carry three. Tapping Shift, the mouse wheel or a phone's Boost button spends one. Holding it can't use up the whole stock. A tap is remembered between steps, even if it follows the release of a held boost. Boosts push down the road, whichever way the bar points.
- The brake in the first half of a leap starts a roll, which ends with the landing and gives one more boost. In the air the bar follows the bend.
- A ramp lifts the soap before takeoff. Press the brake during the first 0.49 seconds of the 0.94 second jump for a roll with the same reward. At full speed the jump is about 50 metres long, so a ramp needs a long straight. Boiling Point and Paper Jam have one each.
- A rail takes more speed the harder the bar runs into it. The bar slaps flat against the rail and barely bounces, so one hit doesn't send it across to the other side.
- An obstacle takes half the speed and turns the bar, but hardly throws it aside. A spill drags it down towards 100 km/h for 0.69 seconds. Anything harder would feel like a wall at this speed. Bumping another bar pushes both sideways. Lap progress is never lost.

## On the road and off it

In a race the soaps are plain bars in their own color, with the emblem on top. Sunglasses would give the bar a front that it doesn't have. It wears them on the title screen, in the garage and on the podium.

The eight tuning sets in `apps/game/src/arcade/catalog.ts` change cruising speed, edge grip and how long boosts last. See [the physics specification](../technical/PHYSICS.md) for how this maps to the simulation and [ADR 007](../decisions/ADR-007-soap-handling.md) for why it replaced the first release's drift boosts.

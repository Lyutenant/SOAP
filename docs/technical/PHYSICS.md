# Physics Specification

## Desktop arcade

The arcade uses a fixed 60 Hz controller in `packages/physics/src/soap.ts`. One unit of progress represents a metre. `Path` samples a closed Catmull–Rom curve at approximately half-metre intervals. It stores a place, three directions and the signed curvature within the road's surface. Distance follows the surface, on climbs too. Looking up a signed offset from the centreline costs constant time. Forward distance includes all completed laps.

`Soap` keeps its velocity in the road's frame, as speed along the road and across it. The bar's yaw and turning rate are separate, so it can face any way while it slides. The road turns underneath. On the ground the bar must supply 80% of each bend itself. In the air the road carries all of it. Each step applies these in turn:

1. **Turning.** Steering adds turning rate. A keel pulls the nearest end back towards the direction of travel. Holding Space turns the keel off and steers harder.
2. **Edge.** A force across the bar resists sideways motion. It levels off as the bar slides faster sideways, and the long edge adds up to 80% when fully broadside. Steering never rotates the velocity directly.
3. **Hook.** When the bar is well across its path, the edge also pushes at right angles to its travel. That bends the path without slowing the bar.
4. **Drive and drag.** The throttle pushes along the bar towards whichever end is further down the road. Drag brings the bar down to its top speed, which boosts raise and a spill lowers.
5. **Rails.** The bar's reach depends on its angle. A hit costs speed in proportion to how hard it lands, returns 15% of it and turns the bar flat.

`Soap` only sees a `Road`: a length, a width and a place for each distance. `Ride` in `ride.ts` is that road. Around each step of a bar, it adds what the road does to it:

- **Banks and drops.** Gravity pulls the bar down a bank, and harder than usual down a drop.
- **Jets.** Water, steam, paper rollers or wind pull the bar towards their own speed, fastest in the middle. They rinse off marks. A pad, such as the water of a tap, is gentler: `carry` adds 14 m/s² for as long as the bar is on it.
- **Leaps.** `Soap.gap` marks that there's no road. The bar has no grip, drive or rails, keeps a minimum speed and stays above the landing. It isn't the jump of a ramp, so it doesn't lift the bar. Space in the first half starts a roll, and `rolled` tells how much of it is done. The landing gives the same boost as a roll off a ramp. A reset goes back to the edge.
- **Slides.** A fast road needs a high grip, which would stop a slide early. A held key swings the back out in a bend, and part of the speed lost in a slide comes back.
- **Things on the road.** `smear` is a spill and `strike` a hit, with numbers that suit the speed.

A race has `Marks` from `marks.ts`. Each soap leaves a strip that lasts 60 steps, one second. It's a ring of the places where the soap was, so nothing is allocated. A soap that touches another's strip is towed: `Ride.step` adds up to 8 m/s² while it accelerates. A soap's own strip never helps it, so there's no towing in Time Trial. Nothing is left on a jet, on a pad, in the air or after the finish, and a reset wipes the strip.

Two-bar contact uses an ellipse and relative height, whichever way the bars face. Each bar receives a lateral correction and an impulse. Excess separation at a rail moves the other participant. No collision changes lap distance directly.

Rivals use the same step. `rivals.ts` only sets their steering, throttle, throw and boost inputs. Each one weighs 21 lanes against everything in the next 167 metres, but only 80 for something that swings, works out the fastest speed that still makes the bends in sight and throws the bar when it arrives too fast. The difficulty setting and the gap to the player change how skilled those decisions are. They also prefer lanes with a mark, dare to go faster on it and pull out when they're close behind a soap. They keep 20 metres between their places in the pack. Closer together they'd all share one mark and swap places at random. `Race` takes a whole-number seed that shifts their weaving and boost timing and picks the strongest rival. They steer onto pads, and good ones roll over the leaps. The same seed and inputs always give the same race.

Each racer keeps a per-feature lap stamp. Ramps supply a gradual rise and a ballistic arc above the track. Airborne bars clear ground hazards. Hazard locations use simulation time, including the sweep that swings. A Newton's cradle blocks its row of balls and the road out to the ball that swings. The gap behind that ball is free, but rivals treat it as closed. The render mesh never supplies collision data.

The finish time interpolates the crossing within the last fixed step. The presentation can coast past the line without advancing the player. The remaining participants finish in bounded fixed steps before cup points are assigned. See [handling intent](../game-design/SOAP_HANDLING.md).

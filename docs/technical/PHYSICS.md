# Physics Specification

## Desktop arcade

The arcade uses a fixed 60 Hz controller in `packages/physics/src/soap.ts`. One unit of progress represents a metre. `Loop` samples a closed Catmull–Rom curve at approximately half-metre intervals. It stores height, tangent yaw, slope and signed curvature. Looking up a signed offset from the centreline costs constant time. Forward distance includes all completed laps.

`Soap` keeps its velocity in the road's frame, as speed along the road and across it. The bar's yaw and turning rate are separate, so it can face any way while it slides. The road turns underneath. On the ground the bar must supply 80% of each bend itself. In the air the road carries all of it. Each step applies these in turn:

1. **Turning.** Steering adds turning rate. A keel pulls the nearest end back towards the direction of travel. Holding Space turns the keel off and steers harder.
2. **Edge.** A force across the bar resists sideways motion. It levels off as the bar slides faster sideways, and the long edge adds up to 80% when fully broadside. Steering never rotates the velocity directly.
3. **Hook.** When the bar is well across its path, the edge also pushes at right angles to its travel. That bends the path without slowing the bar.
4. **Drive and drag.** The throttle pushes along the bar towards whichever end is further down the road. Drag brings the bar down to its top speed, which film and boosts raise and a spill lowers.
5. **Rails.** The bar's reach depends on its angle. A hit costs speed in proportion to how hard it lands, returns 15% of it and turns the bar flat.

`Film` in `film.ts` is a grid of cells of about half a metre, from 0 for clean to 1 for coated. Each `Race` owns one and shares it between all soaps. A bar reads the film two metres ahead of its centre and coats the road behind it, so it never slides on the film it is laying. The amount depends on distance covered, not on speed or step count. `FIELD_FILM` in `race.ts` scales it when six soaps race.

Two-bar contact uses an ellipse and relative height, whichever way the bars face. Each bar receives a lateral correction and an impulse. Excess separation at a rail moves the other participant. No collision changes lap distance directly.

Rivals use the same step. `rivals.ts` only sets their steering, throttle, throw and boost inputs. Each one weighs 21 lanes against everything in the next 60 metres, works out the fastest speed that still makes the bends in sight and throws the bar when it arrives too fast. The difficulty setting and the gap to the player change how skilled those decisions are. `Race` takes a whole-number seed that shifts their weaving and boost timing and picks the strongest rival. The same seed and inputs always give the same race.

Each racer keeps a per-feature lap stamp. Ramps supply a gradual rise and a ballistic arc above the track. Airborne bars clear ground hazards. Hazard locations use simulation time, including the moving sweep. The render mesh never supplies collision data.

The finish time interpolates the crossing within the last fixed step. The presentation can coast past the line without advancing the player. The remaining participants finish in bounded fixed steps before cup points are assigned. See [handling intent](../game-design/SOAP_HANDLING.md).

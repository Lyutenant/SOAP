# Physics Specification

## Desktop arcade

The arcade uses a fixed 60 Hz controller in `packages/physics/src/slider.ts`. One unit of progress represents a metre. `Loop` samples a closed Catmull–Rom curve at approximately half-metre intervals. It stores height, tangent yaw, slope and signed curvature. Looking up a signed offset from the centreline costs constant time. Forward distance includes all completed laps.

The steering command, nose yaw and lateral velocity each have their own response. Drift lowers lateral damping. Braking raises it. The curve contributes an outward acceleration. A bounded correction for the radius of the chosen line makes inside lines shorter. The model keeps sliding forward even when the nose points across the track.

Two-bar contact uses an ellipse and relative height. Each bar receives a lateral correction and an impulse. Excess separation at a rail moves the other participant. No collision changes lap distance directly. Opponents use the same step and get ordinary steering, throttle, drift and boost inputs. The difficulty setting changes their decisions.

Each racer keeps a per-feature lap stamp. Ramps supply a gradual rise and a ballistic arc above the track. Airborne bars clear ground hazards. Hazard locations use simulation time, including the moving sweep. The render mesh never supplies collision data.

The finish time interpolates the crossing within the last fixed step. The presentation can coast past the line without advancing the player. The remaining participants finish in bounded fixed steps before cup points are assigned. See [handling intent](../game-design/SOAP_HANDLING.md).

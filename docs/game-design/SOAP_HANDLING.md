# Soap Handling Design

## Desktop racing

Every bar slides. The course supplies the forward tangent, while the player aims the nose across it. A bend carries momentum towards the outside. Releasing the steering key settles the nose before all sideways motion stops. This lets a short tap make a small correction and a sustained input change lanes.

- Holding W reaches full throttle. Letting go coasts at 59% of cruising speed. Braking adds grip and lowers the target to 5 m/s.
- Pressing Space while steering loosens grip above 11 m/s. Blue charge starts at 0.42 and gold at 1.04. Charge builds only while steering into a real bend, and faster with a sharper bend, more speed or tighter steering. Straights, gentle curves and steering away from the bend add nothing. Release for a burst, or brake to cancel. Reversing the drift reduces stored charge.
- Each soap starts with one lightning charge and can carry three. Tapping Shift spends one. A held key cannot consume a whole stock. A tap of Shift or the middle mouse button is remembered between steps, even if it follows the release of a held boost.
- A purple board lifts the soap before takeoff. Press or hold drift during the first 0.49 seconds of the 0.94 second jump for a roll. Landing gives one extra burst unless the player brakes.
- Bumping another bar pushes both sideways. A rail, an obstacle and a sticky patch each cost speed differently. The soap stays in play and retains its lap progress.

The eight tuning sets in `apps/game/src/arcade/catalog.ts` change cruising speed, lateral grip and burst duration. See [the physics specification](../technical/PHYSICS.md) for how this maps to the simulation.

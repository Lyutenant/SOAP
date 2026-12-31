# Tracks and Environments

## The circuits

| Circuit       | Room     | Lap    | Laps | What it's like                                                                                                                                                                       |
| ------------- | -------- | ------ | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Plunge    | Bathroom | 4.1 km | 2    | A roller coaster that is tangled up with itself, half of it flat road, with two leaps and three spirals.                                                                             |
| Boiling Point | Kitchen  | 4.1 km | 2    | Fast, flat racing along the worktops and round the hob, three circles round the breakfast table, two climbs on steam, three leaps and a dive from the fridge into the sink.          |
| Paper Jam     | Office   | 4.0 km | 2    | A long straight along the desks, circles round the copier, two climbs on paper rollers and on the wind of a fan, three leaps, a drop off the bookcase and a stretch under the desks. |

The Plunge sets the standard for every circuit: about four kilometres, tangled up with itself and filling a realistic room, with flat corners and spirals between the steep parts. Water, steam, paper rollers or wind carry the bar up, so nobody climbs slowly. The six circuits of v0.1.0 are gone. See [ADR 009](../decisions/ADR-009-real-rooms.md).

The recipes live in `apps/game/src/arcade/circuits.json`. See [the format notes](../technical/TRACK_FORMAT.md) for measurements and validation.

## Rooms

A room is a real one at real scale: a bar of soap is 6 cm long, and 0.42 units are a centimetre. `apps/game/src/art/kit/` draws what every room has: the road with its rails, hoops and rods, whatever carries a bar up, the light, the cameras, the foam and the marks. A new room needs:

- **Its name** in `packages/track-schema/src/circuit.ts`, in the type and in the list.
- **A plan** in `apps/game/src/art/<room>/`, entered in `apps/game/src/art/plans.ts`: its walls and furniture, its lamps and windows, what the road is made of, and what the things on the road look like. `kit/plan.ts` lists everything that a plan needs.
- **An entry in `apps/game/src/arcade/rooms.ts`**: its name, and what the things on the road are called and sound like.
- **Its music**, an entry in `apps/game/src/arcade/score.ts`.
- **A picture** for the menu. Say in `apps/game/scripts/photos.mjs` where on the lap it's taken, and run that.

Tests in `kit/` and `ride.test.ts` check every circuit: that no furniture stands in the road, that the road never touches itself, and that what's on it can be seen in time. `ride.test.ts` also needs an entry with what the new road is meant to have, and `scene.test.ts` one with how deep the windows are set and on which sides the garden is.

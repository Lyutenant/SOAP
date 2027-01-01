# ADR 010 · Fewer controls, and phones

## Status

Accepted. The owner approved it on 2026-12-31, together with [plan 019](../plans/active/019-controls-and-phones.md).

It amends [ADR 006](ADR-006-desktop-release.md), which keeps the game to desktops, and [ADR 007](ADR-007-soap-handling.md), which removed the brake key and made Space only throw the bar.

## Context

The owner holds W for the whole race, wants a brake instead, can't tell what Space does, and wants to play on a phone held either way.

Simulated time trials agree. Never letting go of W changes a run of about 150 seconds by roughly a second or less. In a bend, Space turns the bar further sideways, but the bar takes almost the same path as with steering alone.

A phone also has less room for controls than a keyboard. The retired mobile prototype had a thumb pad, which the owner approved on an iPhone in July 2026.

## Decision

1. **The bar accelerates by itself**, for everyone. The setting for it goes.
2. **Space is the brake.** Holding it stops the acceleration. Holding it while steering also throws the bar sideways, as today. In the air it still rolls.
3. **Handling stays as it is.** `packages/physics`, the rivals, the circuits, medal times, records and ghosts don't change. Only what the player's buttons do changes.
4. **Phones become a target beside the desktop**, held upright or sideways. The phone that counts is the owner's iPhone, in Safari.
5. **It stays one game.** The same page, races, rivals and saves. Touch is one more way to fill in the same four inputs: steering, throttle, throw and boost.
6. **Desktop play doesn't get worse for it.** Keyboard, mouse, the offline file and the desktop's frame rate keep their current checks.

Items 2 and 4 needed explicit approval. The project rules say to preserve the controls, and phones change the scope of the product.

## Alternatives

- **Turn on today's auto-acceleration setting by default.** The smallest change, but there would be no brake, and Space would stay as unclear as it is.
- **A brake key beside Space.** Slowing down and throwing stay separate, so a player can throw at full speed. But that hardly does anything today, and a phone would need one more button.
- **Make the throw stronger.** It could give Space a purpose without a brake. It changes the physics, so the rivals and the medal times would have to be set again. It remains possible later.
- **Only sideways on phones.** Much less work, because that view already works. But the owner asked for both, and said of the old prototype that "portrait is the way to go".
- **A separate phone game.** ADR 006 ended that, because everything had to be built twice.

## Consequences

- Nobody can throw the bar at full speed any more, or brake while steering without throwing it.
- Rivals set their throttle and their throw separately, so they can still ease off in a bend without throwing. They keep today's driving.
- Anyone used to letting go of W has to learn the brake.
- Every new screen, sign and hint has to work in three shapes: desktop, phone sideways and phone upright.
- Phones are slower than the computers that the rooms were made for. If the owner's iPhone can't run them, only items 1 to 3 go ahead.
- `AGENTS.md`, `PRODUCT.md` and the documents listed in the plan have to say so too.

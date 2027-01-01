# Soap Racer

## Premise

A rally driver describes a slippery corner. A bar of soap takes it literally: it has no front, speeds up by itself and leaves a rainbow mark that pulls the next one along. The player sends a tiny bar through familiar rooms where a toaster towers over the road and a stray rubber duck can ruin a perfect lap.

## Current release

Soap Racer runs in a **desktop browser with keyboard and mouse**, and on a **phone held upright or sideways**. The phone that counts is an iPhone with Safari. The rooms look real, with things that people have at home and at work, and the soaps are plain bars in natural colors. The game should start quickly, communicate through movement and sound, and offer a clean restart after a bad run. A static site and a self-contained offline HTML file offer the same arcade experience.

This is v0.3.0. The bar accelerates by itself, Space is the brake, and the game also plays on a phone. See [ADR 010](decisions/ADR-010-controls-and-phones.md). The three rooms came with v0.2.0.

- Three two-lap circuits of about four kilometers a lap: a bathroom, a kitchen and an office.
- Quick Race against five computer opponents in Chill, Sport and Turbo classes.
- Grand Prix scoring with local standings, a resume option and a best placing for each rival class. One cup runs through all three rooms.
- Time Trial with local records, replay ghosts, live splits and three medal targets per circuit.
- One way to slide for the player and the rivals, and a mark behind every soap that pulls the next one along.
- Eight playable soaps with different speed, grip and boost duration. Two start unlocked.
- A bar that accelerates by itself, with one button to brake, throw and roll.
- Touch controls for one thumb or two, with menus, a race display and cameras made for a phone.
- Reduced motion, adjustable sound and music, three camera views and three resolution preferences.

## What good play feels like

Within seconds, a player can start a race and see where to go. On a first run they should be able to steer, recover and finish. On later runs they can plan a line through the turns, throw the bar sideways at the right moment, follow another soap's mark to pass it, time a jump or choose a faster bar. The best line depends on moving obstacles and where the player wants to spend a boost.

## Boundaries

This is a local single-player game. Online accounts, multiplayer, track uploads, using a phone as a remote control and app-store distribution are outside this release. Android phones may work, but nobody has tried them. Tablets get the touch controls, without a layout of their own. Progress stays on the device. The game needs a hardware-accelerated WebGL browser. No server application is required.

See [ADR 006](decisions/ADR-006-desktop-release.md) for the desktop release and offline distribution model, [ADR 007](decisions/ADR-007-soap-handling.md) for the handling, [ADR 009](decisions/ADR-009-real-rooms.md) for the rooms and [ADR 010](decisions/ADR-010-controls-and-phones.md) for the controls and phones.

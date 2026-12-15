# Soap Racer

## Premise

A rally driver describes a slippery corner. A bar of soap takes it literally. The player sends a tiny, sunglass-wearing bar through familiar rooms where a toaster towers over the road and a stray rubber duck can ruin a perfect lap.

## Current release

The owner changed the primary target to a **desktop browser with keyboard and mouse** for this revamp. The preferred look is colorful, stylized 3D. The game should start quickly, communicate through movement and sound, and offer a clean restart after a bad run. A static site and a self-contained offline HTML file offer the same arcade experience.

- Six complete three-lap circuits across two championships.
- Quick Race against five computer opponents in Chill, Sport and Turbo classes.
- Grand Prix scoring with local standings, a resume option and a best placing for each cup and rival class.
- Time Trial with local records, replay ghosts, live splits and three medal targets per circuit.
- Eight playable soaps with different speed, grip and boost duration. Two start unlocked.
- Auto-acceleration, reduced motion, adjustable sound and music, three camera views and three resolution preferences.

## What good play feels like

Within seconds, a player can start a race and see where to go. On a first run they should be able to steer, recover and finish. On later runs they can plan a line through the turns, chain drift releases, use the inside of a bend, time a jump or choose a faster bar. The best line depends on moving obstacles and where the player wants to spend a boost.

## Boundaries

This is a local single-player game. Online accounts, multiplayer, track uploads, remote phone control and app-store distribution are outside this release. Progress stays on the device. The game needs a hardware-accelerated WebGL browser. No server application is required.

The original mobile prototype continues as a [track lab](technical/MOBILE.md) in the hosted build. Its Havok controller, package validation and touch controls stay available for experiments. See [ADR 005](decisions/ADR-005-desktop-arcade.md) for the separation between the two modes.

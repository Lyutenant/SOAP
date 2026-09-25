# Product Specification

## Product name

Soap Racer

## Elevator pitch

A comedic arcade racing game where the player steers a bar of soap through giant everyday environments — by braking. The soap slides on its own; grinding the brakes turns it and wears it away.

## Core fantasy

The player experiences ordinary spaces from the scale and perspective of a bar of soap. A bathroom sink becomes a canyon, a keyboard becomes a city, and a coffee mug becomes a stadium-sized landmark. The bar itself is the resource: drive hard and it shrinks to nothing.

## Product promise

The game should be instantly understandable, visually memorable, mechanically learnable, and funny without relying on dialogue or complicated lore.

## Target platform

Primary:

- iPhone Safari
- portrait orientation, played one-handed
- analog thumb-pad touch controls
- private hosting during development through Tailscale

Secondary:

- desktop Chromium, Safari, and Firefox
- keyboard or gamepad controls

## Target player

Players who enjoy:

- arcade racing;
- short replayable sessions;
- absurd physical comedy;
- drifting and momentum-based controls;
- user-generated tracks.

## MVP scope

- One playable soap.
- One complete bathroom track.
- One office test environment.
- One-hand analog touch controls (portrait).
- Keyboard controls.
- Consumable-soap drift physics: separate steer and brake, brake wear, boost charges.
- Respawn and checkpoint system.
- Surface-material system.
- Static track package loading.
- Local best-time storage.
- iPhone Safari support.

## Post-MVP scope

- Multiple soaps with different handling.
- Additional household and office environments.
- Visual track editor.
- AI-assisted map generation.
- User-created track packages.
- Track sharing.
- Ghost replays.
- Optional online leaderboard.

## Explicit non-goals for MVP

- Multiplayer.
- Exact reconstruction of a real house from one photograph.
- Realistic vehicle or tire simulation.
- Destructible environments at large scale.
- User-authored executable scripts.
- App Store distribution.
- Photorealistic rendering.
- Complex story campaign.

## Success criteria

The MVP succeeds when:

- a new player understands the premise within seconds;
- driving feels slippery but predictable;
- ordinary mistakes are funny and usually recoverable;
- a full race runs smoothly on the reference iPhone;
- a track can be loaded from a declarative package;
- the codebase is structured for AI-assisted development and review.

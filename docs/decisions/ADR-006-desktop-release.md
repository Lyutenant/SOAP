# ADR 006 · Ship the desktop game

## Status

Accepted for v0.0.1. The owner chose to retire the mobile prototype and keep the desktop game. This supersedes the prototype physics and package decisions in ADRs 002 and 003 and the dual entry points in ADR 005. Earlier versions of those decisions are in Git history.

## Decision

Keep the TypeScript desktop game, Babylon.js renderer, keyboard and mouse controls, fixed 60 Hz sliding controller and six validated circuit recipes. Both the website and the offline edition start the same game. Previous links with track or lab query parameters now go to the desktop title screen. The release has no external track loader, phone controls or Havok runtime.

Track one playable file at `deliverable/Soap Racer.html`. Use the same path across releases to preserve bookmarks and local saves. Git tags identify releases. Source, licensed dependencies, tests and build tools remain available to reproduce the file. Keep site builds and QA output local.

Publish the website to GitHub Pages from `main` after CI passes. The owner added this after v0.0.1. The VPS package remains available.

## Consequences

A checkout or source archive includes a game that opens offline. CI compares a fresh build to the committed file before running browser tests. A change to the game or bundled assets requires regenerating the file. The desktop save keys, race physics and circuit data stay unchanged. The previous mobile game and its track packages can be recovered from history before this change.

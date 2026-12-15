# ADR 005 · Desktop arcade and track lab

## Status

Accepted for the owner-directed desktop revamp, December 2026. The owner prioritized a computer browser, mouse and keyboard, stylized 3D and freedom to redesign the handling. This decision updates the primary platform and the scope of ADR 002. The original Havok integration and ADR 003 package contract remain in force for the track lab.

## Context

The portrait prototype assumes the soap moves forward on its own and loses mass as it steers. A short competitive race needs precise repeated corrections, stable side contacts in a pack of six, reliable lap progress, jump tricks and independent replay timing.

## Decision

- Serve a desktop arcade from the bare URL. Load the previous track runner only on `?lab=1` or an explicit `?track=<id>` deep link.
- Keep TypeScript, Babylon.js, Vite, Vitest and Playwright. Generate the arcade's meshes locally, batch static shapes and keep them independent of collision geometry.
- Model the arcade soap in a moving coordinate system along the track. Integrate progress, yaw and sideways velocity at 60 Hz. Let the same controller drive all six bars. Keep Havok for the existing free-roaming package runner.
- Bake the six internal recipes into the arcade build. Validate the recipes with a separate bounded JSON schema. Continue to validate external `.soaptrack` manifests and GLB references in the lab.
- Bundle fonts with their licenses. Generate the music and effects locally with Web Audio. Deliver a static site and a single offline HTML file. No remote assets or account are required to race.

## Consequences

Progress along a circuit is monotonic, so there are no reverse laps, free-roaming shortcuts or jumps onto a different road. A recorded ghost is a compressed visual reference and cannot collide. The two modes have different controls and save keys. The offline file omits external track loading, which requires HTTP. Phone access is deferred.

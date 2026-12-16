# Plan 011 · Desktop arcade release

This plan supersedes the default platform and control decisions in plan 010. The remaining phone-specific observations there apply to the track lab.

## Scope

- Make desktop browsers with keyboard and mouse the primary game.
- Deliver six stylized 3D circuits, two cups, five computer rivals, personal ghosts, unlocks and a playable offline file.
- Keep the original packaged tracks, Havok controller, deep links and automated checks available separately.

## Release checks

1. Run formatting, lint, TypeScript, unit tests, schema checks and Playwright.
2. Run full races and verify that a cup resumes across reloads, medals and best times persist, and the ghost can be switched off.
3. Inspect readable turns, moving hazards, ramp clearances, all camera views and UI at small and wide desktop resolutions.
4. Build both outputs. Play the standalone file with networking disabled. Check the hosted version under a subpath and launch the original track lab.
5. Share the build and review the changes before any deployment.

See [ADR 005](../../decisions/ADR-005-desktop-arcade.md) for the technical scope. Remote phone access and deployment are deferred.

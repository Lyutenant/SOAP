# Desktop release v0.0.1

The owner approved a desktop-only repository. [ADR 006](../../decisions/ADR-006-desktop-release.md) replaces the previous requirement to keep a second game.

1. Remove the retired runner and its exclusive assets, code, dependencies, tests and documentation.
2. Include one offline game in the checkout. Keep hosted builds and temporary files out of Git. Check that the committed file matches the source.
3. Validate a clean source archive and exercise the desktop controls, courses, save behavior and offline startup.
4. Open a pull request against main and tag the verified revision v0.0.1. Leave merge and deployment to the owner.

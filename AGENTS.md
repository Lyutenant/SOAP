# AGENTS.md

## Project

Soap Racer (SOAP) is a racing game for the browser, on a desktop or a phone, in which the player controls a slippery bar of soap through oversized everyday environments such as bathrooms, offices, kitchens and playrooms.

The epiphany of this game comes from

- People comment WRC Rally Racing game liks "driving a soap across kitchen"
- The classic opening scene "police car POV" in "The Naked Gun" movie series

## Development model

- Claude Code is the primary implementation agent.
- Codex is the primary review agent.
- Human approval is required for product-scope changes, architecture changes, format changes, and dependency changes.

## Technology direction under ADR 006 and ADR 010

- TypeScript
- Babylon.js
- Fixed-step sliding physics in `packages/physics`
- Vite
- Vitest
- Playwright
- JSON Schema with Ajv for built-in circuits
- Procedural 3D scenes
- Static hosting on GitHub Pages, with an optional DigitalOcean VPS package
- Desktop browsers with WebGL, keyboard and mouse
- iPhone Safari with touch, held upright or sideways
- Single-file offline distribution

Do not replace these choices without an accepted ADR.

## Non-negotiable principles

- Gameplay takes priority over physical realism.
- Preserve keyboard, mouse and touch controls and desktop performance.
- Rendering geometry and collision geometry must remain separate.
- The soap is not modeled as a wheeled car.
- Circuit recipes are declarative and may not contain executable scripts.
- Circuit data must be validated before loading.
- User-generated content must not be trusted.
- Prefer deterministic, testable systems.
- Avoid allocations inside fixed-step physics loops.
- Keep public APIs small and typed.
- Update documentation when externally visible behavior changes.

## Required reading

Before substantial implementation work, read:

1. `docs/PRODUCT.md`
2. `docs/game-design/OVERVIEW.md`
3. `docs/game-design/CORE_GAMEPLAY.md`
4. `docs/game-design/SOAP_HANDLING.md`
5. `docs/technical/ARCHITECTURE.md`
6. `docs/technical/PHYSICS.md`
7. `docs/technical/TRACK_FORMAT.md`
8. The relevant active plan in `docs/plans/active/`

Read only the subsystem documents relevant to the task after that.

## Source-of-truth map

| Subject                         | Source of truth                        |
| ------------------------------- | -------------------------------------- |
| Product scope                   | `docs/PRODUCT.md`                      |
| Core gameplay                   | `docs/game-design/CORE_GAMEPLAY.md`    |
| Soap handling intent            | `docs/game-design/SOAP_HANDLING.md`    |
| Runtime architecture            | `docs/technical/ARCHITECTURE.md`       |
| Physics implementation rules    | `docs/technical/PHYSICS.md`            |
| Performance budgets             | `docs/technical/PERFORMANCE.md`        |
| Track format                    | `packages/track-schema/src/circuit.ts` |
| Track-format explanation        | `docs/technical/TRACK_FORMAT.md`       |
| Architectural rationale         | `docs/decisions/`                      |
| Current implementation sequence | `docs/plans/active/`                   |

## Conflict precedence

When sources conflict:

1. Machine-enforced schemas and tests describe current executable behavior.
2. Accepted ADRs govern architecture.
3. Product and subsystem specifications govern intended behavior.
4. Active plans govern only the work they explicitly cover.
5. README examples are explanatory and may be incomplete.

Do not silently resolve a material conflict. Report it and propose the smallest correction.

## Workflow

Before implementation:

1. Inspect the existing code and tests.
2. Read the relevant specification and active plan.
3. Identify assumptions and risks.
4. Prefer the smallest viable change.

During implementation:

1. Keep changes scoped.
2. Preserve package boundaries.
3. Add or update tests with behavior changes.
4. Avoid speculative abstractions.
5. Do not add dependencies unless necessary.

After implementation:

1. Run formatting.
2. Run linting.
3. Run type checking.
4. Run relevant unit tests.
5. Run relevant integration or end-to-end tests.
6. Update documentation where behavior or architecture changed.
7. Summarize changed files, tests, risks, and follow-up work.

## Definition of done

A change is complete only when:

- the requested behavior works;
- relevant tests pass;
- keyboard, mouse and touch input and offline play were checked;
- performance implications were considered;
- track/schema compatibility remains valid;
- documentation is current;
- no user-supplied executable content was introduced.

## Commands

All root-level commands:

```bash
pnpm install
pnpm dev
pnpm lint
pnpm format
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm validate:tracks
pnpm build
pnpm standalone       # regenerate the tracked offline game
pnpm standalone:check # verify that it matches the source
pnpm deliver          # build both the game and a local site package
```

Commit `deliverable/Soap Racer.html` with changes to the bundled game.
Keep timestamped site packages local. See [Hosting and releases](README.md#hosting-and-releases) for deployment instructions.

# AGENTS.md

## Project

Soap Racer (SOAP) is a mobile-first browser racing game in which the player controls a slippery bar of soap through oversized everyday environments such as bathrooms, offices, kitchens, and living rooms.

The epiphany of this game comes from

- People comment WRC Rally Racing game liks "driving a soap across kitchen"
- The classic opening scene "police car POV" in "The Naked Gun" movie series

## Development model

- Claude Code is the primary implementation agent.
- Codex is the primary review agent.
- Human approval is required for product-scope changes, architecture changes, format changes, and dependency changes.

## Initial technology direction

- TypeScript
- Babylon.js
- Havok Physics for Babylon.js
- Vite
- Vitest
- Playwright
- JSON Schema
- glTF/GLB assets
- Static hosting on a DigitalOcean VPS
- Primary target: iPhone Safari in landscape orientation

Do not replace these choices without an accepted ADR.

## Non-negotiable principles

- Gameplay takes priority over physical realism.
- Mobile-first performance and controls are mandatory.
- Rendering geometry and collision geometry must remain separate.
- The soap is not modeled as a wheeled car.
- Track packages are declarative and may not contain executable scripts.
- Track files must be validated before loading.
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

| Subject                         | Source of truth                     |
| ------------------------------- | ----------------------------------- |
| Product scope                   | `docs/PRODUCT.md`                   |
| Core gameplay                   | `docs/game-design/CORE_GAMEPLAY.md` |
| Soap handling intent            | `docs/game-design/SOAP_HANDLING.md` |
| Runtime architecture            | `docs/technical/ARCHITECTURE.md`    |
| Physics implementation rules    | `docs/technical/PHYSICS.md`         |
| Mobile requirements             | `docs/technical/MOBILE.md`          |
| Performance budgets             | `docs/technical/PERFORMANCE.md`     |
| Track format                    | `schemas/soaptrack.schema.json`     |
| Track-format explanation        | `docs/technical/TRACK_FORMAT.md`    |
| AI map generation               | `docs/ai/AI_MAP_GENERATION.md`      |
| Architectural rationale         | `docs/decisions/`                   |
| Current implementation sequence | `docs/plans/active/`                |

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
- mobile implications were considered;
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
pnpm generate:test-track      # regenerate tracks/test-flat GLBs
pnpm generate:bathroom-track  # regenerate tracks/bathroom-01 GLBs
pnpm generate:office-track    # regenerate tracks/office-01 GLBs
pnpm generate:kitchen-track   # regenerate tracks/kitchen-01 (GLBs + track.json)
pnpm generate:bathtub-track   # regenerate tracks/bathtub-01 (GLBs + track.json)
pnpm deliver                  # pack a deployable static site into deliverable/
```

Deployment: `pnpm deliver` writes a self-contained folder to
`deliverable/soap-racer-<timestamp>-<commit>/` (gitignored). That folder's
own `README.md` and `setup-vps.sh` are the deployment instructions; see
also "Deploying" in the repo `README.md`.

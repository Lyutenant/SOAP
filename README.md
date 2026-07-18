# Soap Racer

Soap Racer is a mobile-first browser racing game where the player controls a bar of soap through oversized everyday environments.

The project is designed for an AI-assisted workflow:

- Claude Code builds.
- Codex reviews.
- Humans approve product, design, and architectural decisions.

Start with:

1. `AGENTS.md`
2. `docs/PRODUCT.md`
3. `docs/game-design/OVERVIEW.md`
4. `docs/technical/ARCHITECTURE.md`
5. the active plan in `docs/plans/active/`

## Development

Requires Node 22.12+ and pnpm.

```bash
pnpm install       # install workspace dependencies
pnpm dev           # start the game (Vite dev server)
pnpm build         # production build of apps/game
pnpm lint          # ESLint
pnpm format        # Prettier (format:check to verify only)
pnpm typecheck     # TypeScript, all packages
pnpm test          # Vitest unit tests
pnpm test:e2e      # Playwright smoke test (needs: pnpm --filter @soap/game exec playwright install chromium)
```

```bash
pnpm validate:tracks      # validate every tracks/*/track.json + assets
pnpm generate:test-track  # regenerate tracks/test-flat GLBs after layout changes
```

The game loads `tracks/test-flat/` by default; `?track=<id>` selects another
directory under `tracks/`.

### Controls (development scene)

- `W` / `↑` — throttle
- `A` `D` / `←` `→` — steer
- `S` / `↓` / `Space` — brake/grip
- `R` — respawn at the last passed checkpoint (start if none)
- `Enter` — restart the run from the start grid

Debug overlay: green line = velocity, blue line = heading; the gap between
them is the drift angle.

## Structure

```text
apps/game              playable game (Babylon.js + Havok + Vite)
packages/physics       fixed-step physics and soap controller
packages/track-schema  track format schema and validation
packages/shared        cross-cutting types and utilities
schemas/               JSON Schema source of truth for .soaptrack
tracks/                committed track packages (unpacked layout)
docs/                  product, design, technical specs, ADRs, plans
```

Completed plans live in `docs/plans/completed/`.

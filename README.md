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
pnpm test:e2e      # Playwright e2e (browsers: PLAYWRIGHT_BROWSERS_PATH=$PWD/.cache/ms-playwright pnpm --filter @soap/game exec playwright install chromium webkit)
```

```bash
pnpm validate:tracks          # validate every tracks/*/track.json + assets
pnpm generate:test-track      # regenerate tracks/test-flat GLBs after layout changes
pnpm generate:bathroom-track  # regenerate tracks/bathroom-01 GLBs after layout changes
pnpm generate:office-track    # regenerate tracks/office-01 GLBs after layout changes
pnpm generate:kitchen-track   # regenerate tracks/kitchen-01 (GLBs + track.json)
pnpm generate:bathtub-track   # regenerate tracks/bathtub-01 (GLBs + track.json)
node scripts/screenshot.mjs "track=kitchen-01"  # phone/desktop screenshots → tmp/shots
pnpm deliver                  # build + pack a deployable static site into deliverable/
```

The bare URL shows the title screen; Play opens the track list (`/#tracks`, driven by `tracks/index.json`);
`?track=<id>` deep-links straight into a track directory under `tracks/`,
which is what the e2e specs and dev iteration use.

### Deploying

`pnpm deliver` builds the game and packs a self-contained static site into
`deliverable/soap-racer-<timestamp>-<commit>/`. The folder contains its own
`README.md` (step-by-step VPS instructions) and `setup-vps.sh` — copy the
folder to the VPS and run `sudo ./setup-vps.sh` for a one-shot nginx site on
port 7700 that answers tailnet sources only (or serve it at `/soap/` behind
an existing nginx via the included snippet). Keep it behind Tailscale.

### Testing on iPhone

Run `pnpm dev` (Vite binds all interfaces) and open
`http://<this-machine's-tailscale-name>:5173` in iPhone Safari over
Tailscale, portrait, one-handed. Touch controls appear automatically on
touch devices (`?touch=1` forces them; `?debug=1` adds an FPS overlay).
Record findings in `docs/technical/DEVICE_CHECKLIST.md`.

### Controls

The soap drives itself (auto-cruise); steering is braking
(`docs/game-design/SOAP_HANDLING.md`). Keyboard:

- `A` `D` / `←` `→` — left/right brake (steer toward the braked side)
- `S` / `↓` / `Space` (or `A`+`D`) — both brakes: straight brake + grip
- `W` / `↑` — spend a boost charge
- `R` — respawn at the last passed checkpoint (start if none)
- `Enter` — restart the run from the start grid
- `Esc` / `P` — pause menu

On touch: the analog pad on the bottom fifth of the screen — thumb
position left/right of the seam brakes that side, deeper is harder
braking — with the BOOST button above it; pause, respawn, restart, and
the track list top-right.

URL flags: `?track=<id>` deep-links a track, `?countdown=0` skips the
start gate and countdown, `?quality=high|medium|low` overrides the
graphics tier, `?touch=1` forces touch controls, `?debug=1` adds the
performance overlay and velocity (green) / heading (blue) lines.

Everything you see and hear is generated in code — procedural
textures, materials, props and synthesized audio; no image, model or
sound files ship with the game.

## Structure

```text
apps/game              playable game (Babylon.js + Havok + Vite)
  src/render           procedural look: materials, lighting, room, FX
  src/audio            Web Audio synth engine (SFX, drive layers, music)
  src/ui               title, track select, HUD, overlays, settings
  src/sim              race simulation + headless track bot
packages/physics       fixed-step physics and soap controller
packages/track-schema  track format schema and validation
packages/shared        cross-cutting types and utilities
schemas/               JSON Schema source of truth for .soaptrack
tracks/                committed track packages (unpacked layout)
scripts/               track generators (ribbon/geometry/decor libs),
                       screenshot tool, deliverable packer
docs/                  product, design, technical specs, ADRs, plans
```

Completed plans live in `docs/plans/completed/`.

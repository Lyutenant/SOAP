# Plan 001: Project Foundation

## Goal

Create the initial monorepo and a runnable browser application.

## In scope

- pnpm workspace;
- TypeScript strict mode;
- Vite;
- Babylon.js;
- Havok initialization;
- Vitest;
- Playwright;
- linting and formatting;
- package skeletons;
- simple loading screen;
- one empty 3D scene.

## Out of scope

- soap physics;
- track loading;
- AI generation;
- final UI.

## Acceptance criteria

- `pnpm install` succeeds.
- `pnpm dev` launches the game.
- The browser renders a simple scene.
- Havok initializes without runtime errors.
- lint, typecheck, unit tests, and smoke test pass.
- project structure matches the architecture documentation.

## Implementation sequence

1. Initialize workspace.
2. Configure TypeScript.
3. Configure linting and formatting.
4. Create `apps/game`.
5. Create package placeholders.
6. Initialize Babylon.js and Havok.
7. Add a smoke test.
8. Document commands.

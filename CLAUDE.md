@AGENTS.md
@BESTPRACTICE.md

# Other Claude Code-specific instructions

- Use plan mode before substantial architectural or cross-package changes.
- Read the active implementation plan before coding.
- Implement the smallest complete vertical slice.
- Prefer editing existing abstractions over introducing new frameworks.
- Do not create temporary documentation as permanent architecture.
- Do not save transient debugging details into long-term project memory.
- When a plan is completed, update permanent documentation before moving the plan to `docs/plans/completed/`.

Machine-specific and personal rules live in the untracked `CLAUDE.local.md`.

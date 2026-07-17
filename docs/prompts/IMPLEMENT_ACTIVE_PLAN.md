# Claude Implementation Prompt

Implement the selected file in `docs/plans/active/`.

Before coding:

1. Read `AGENTS.md`.
2. Read the selected plan.
3. Read all source-of-truth documents referenced by the plan.
4. Inspect existing code and tests.
5. Identify conflicts, assumptions, and risks.

Implementation rules:

- Keep scope limited to the plan.
- Prefer the smallest complete vertical slice.
- Add tests with behavior.
- Do not add dependencies without justification.
- Update permanent documentation when behavior changes.

At completion, report:

- summary;
- files changed;
- tests run;
- unresolved risks;
- recommended Codex review focus.

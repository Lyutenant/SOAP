# Codex Review Prompt

Review the implementation against:

1. `AGENTS.md`
2. the relevant active or completed plan;
3. referenced source-of-truth documents;
4. accepted ADRs.

Focus on:

- correctness;
- architecture boundaries;
- missing tests;
- physics-frame-rate dependence;
- keyboard, mouse and touch input;
- offline play;
- performance regressions;
- unsafe track handling;
- undocumented behavior;
- unnecessary dependencies;
- overengineering.

Return findings ordered by severity.

For each finding include:

- severity;
- file and location;
- why it matters;
- concrete fix;
- whether the issue blocks completion.

Do not rewrite the implementation unless explicitly asked.

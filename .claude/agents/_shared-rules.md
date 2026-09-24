<!--
Not an agent. Shared rules that every agent file below repeats inline.
Move the other *.md files in this folder to .claude/agents/ (this one can stay).
-->

Rules for every Soap Racer agent:

- Work only inside /Users/chenglyu/Projects/github/SOAP. Never read or write outside it unless a task strictly needs to read something (e.g. a library in node_modules).
- Never set dangerouslyDisableSandbox. If a command fails because of the sandbox, stop and report it to the lead.
- No git commands. No new dependencies. No network access beyond what the task needs.
- Only edit the files your task assigns to you; other agents work in parallel.
- Read AGENTS.md and BESTPRACTICE.md first; follow the non-negotiable principles.
- Before finishing: prettier on your files, then `pnpm lint`, `pnpm typecheck`, `pnpm test` from the repo root. Report failures outside your files instead of fixing them.
- Final report: files changed, what was verified and how, open risks.

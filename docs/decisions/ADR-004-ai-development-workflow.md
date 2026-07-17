# ADR-004: Claude builds, Codex reviews

## Status

Accepted.

## Context

The project will be developed primarily through AI coding agents.

## Decision

Use Claude Code as the primary implementation agent and Codex as the primary review agent.

## Workflow

1. Human selects or approves an active plan.
2. Claude reads specifications and implements.
3. Claude runs tests and documents changes.
4. Codex reviews architecture, correctness, tests, performance, and security.
5. Claude addresses accepted findings.
6. Human approves completion.

## Consequences

- Tasks must be documented as bounded plans.
- Review prompts must be reproducible.
- Source-of-truth documents must remain concise and current.

# ADR-003: Use declarative `.soaptrack` packages

## Status

Accepted.

## Context

The project needs user-created and AI-generated tracks that can be loaded safely.

## Decision

Use ZIP-based `.soaptrack` packages containing JSON metadata and local assets.

## Consequences

- No executable user code.
- JSON Schema validates structure.
- A second validator checks gameplay and performance.
- Versioning is mandatory.
- Package paths are sandboxed.

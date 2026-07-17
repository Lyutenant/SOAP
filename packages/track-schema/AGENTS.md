# Track Schema Instructions

Scope: `packages/track-schema/**` and `schemas/**`

- Never silently change existing field meaning.
- Breaking changes require a new major format version.
- Reject executable or unsafe content.
- Produce useful validation errors with JSON paths.
- Test valid minimal, valid complete, malformed, unsupported, and unsafe packages.

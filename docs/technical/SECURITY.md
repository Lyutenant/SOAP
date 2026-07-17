# Security

## Threat model

User-created track packages are untrusted input.

## Requirements

- never execute code from track packages;
- validate JSON before use;
- validate all asset paths;
- reject path traversal;
- reject unsupported archive entries;
- cap decompressed size;
- cap file count;
- cap texture dimensions;
- cap geometry complexity;
- reject unrestricted external URLs;
- handle malformed GLB files safely;
- fail closed.

## Hosting

During development:

- host behind Tailscale;
- do not rely on Tailscale as the only application-security control;
- keep dependencies patched;
- avoid exposing development servers publicly.

## Future uploads

A future upload service must include:

- authentication;
- content limits;
- malware scanning where appropriate;
- isolated processing;
- rate limits;
- audit logging.

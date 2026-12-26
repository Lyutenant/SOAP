# Game data and hosting

The game reads the bundled circuit JSON, keyboard and pointer inputs, a diagnostic query flag and browser storage. Circuit definitions contain data only. Validate them with `parseCircuits` before scene construction. Reject unexpected fields, unknown features and unsafe geometry. The game has no external track upload or download endpoint.

Treat saved profiles and ghosts as untrusted data. Accept known choices and track IDs only. Check replay lengths, timestamps and position bounds before playback. Never interpret stored values as markup or code.

The offline HTML includes scripts, assets and notices. Verify it against the source before distribution. Keep development servers bound to loopback. Deploy only the built site to a static host and review the access policy before exposing it to a network.

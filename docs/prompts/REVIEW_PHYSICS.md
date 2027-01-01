# Physics Review Prompt

Review the soap controller and physics integration.

Verify:

- fixed timestep usage;
- no render-delta-dependent physics;
- velocity is not directly rotated for steering;
- lateral grip is gradual and configurable;
- track features modify handling through controlled parameters;
- rail and opponent contact allow predictable recovery;
- no avoidable allocations in the physics loop;
- regression tests use tolerances;
- performance remains plausible on a desktop and a phone.

Report gameplay risks separately from correctness defects.

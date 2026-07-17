# Physics Review Prompt

Review the soap controller and physics integration.

Verify:

- fixed timestep usage;
- no render-delta-dependent physics;
- velocity is not directly rotated for steering;
- lateral grip is gradual and configurable;
- surfaces modify handling through controlled parameters;
- stabilization allows crashes without random instability;
- no avoidable allocations in the physics loop;
- regression tests use tolerances;
- mobile performance remains plausible.

Report gameplay risks separately from correctness defects.

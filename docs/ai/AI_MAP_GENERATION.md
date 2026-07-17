# AI Map Generation

## Product promise

Turn a user's photo or short video into a playable soap-sized interpretation of the scene.

Do not promise exact reconstruction from one image.

## Generation modes

### Photo remix

- one image;
- approximate depth;
- recognized objects replaced with prefabs;
- shallow or constrained 3D result.

### Multi-image reconstruction

- multiple overlapping images or video;
- approximate spatial reconstruction;
- requires cleanup and validation.

### Text generation

- user describes a scene;
- system assembles prefabs and route.

## Pipeline

1. Ingest media.
2. Detect dominant support surfaces.
3. Detect and classify objects.
4. Estimate rough layout and scale.
5. Match known prefabs.
6. Generate candidate route.
7. Place checkpoints and respawns.
8. Add surfaces and hazards.
9. Generate collision representation.
10. Validate.
11. Render preview.
12. Repair or request user edits.
13. Export `.soaptrack`.

## AI responsibility

The language model acts as:

- planner;
- scene interpreter;
- route designer;
- gameplay decorator;
- validator coordinator.

Dedicated tools perform:

- image analysis;
- depth estimation;
- geometry processing;
- asset conversion;
- package validation.

## Human correction

The editor must allow:

- moving checkpoints;
- deleting objects;
- changing surface type;
- marking ramps;
- drawing route changes;
- regenerating selected regions.

## Confidence

Generated elements should carry confidence metadata where useful.

Low-confidence geometry should be simplified or excluded rather than treated as authoritative.

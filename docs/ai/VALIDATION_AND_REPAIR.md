# AI Validation and Repair

## Validation stages

### Structural

- package shape;
- JSON Schema;
- required assets;
- supported version.

### Geometric

- valid transforms;
- nondegenerate colliders;
- reasonable scale;
- no impossible spawn intersections.

### Gameplay

- start connects to finish;
- checkpoints are ordered and reachable;
- route width is sufficient;
- slopes are traversable;
- respawns are safe;
- no permanent traps.

### Performance

- geometry budget;
- texture budget;
- dynamic-body budget;
- hazard count.

## Repair strategy

1. Prefer deleting uncertain detail.
2. Replace complex geometry with primitives.
3. Widen narrow routes.
4. move unsafe respawns.
5. reduce hazard count.
6. regenerate only the failed region.

## Failure behavior

If automatic repair fails, export a preview with explicit issues for manual correction.

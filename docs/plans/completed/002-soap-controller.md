# Plan 002: Soap Controller MVP

## Goal

Implement a controllable, drifting soap on a flat test surface.

## In scope

- dynamic soap rigid body;
- rounded or convex collider;
- propulsion;
- steering torque;
- lateral-grip model;
- speed-dependent handling;
- angular damping;
- upright stabilization;
- brake/grip action;
- reset command;
- debug vectors;
- regression tests.

## Out of scope

- final art;
- moving hazards;
- AI opponents;
- track packages;
- mobile polish.

## Acceptance criteria

- soap accelerates and reaches a configurable speed cap;
- steering changes orientation without rotating velocity directly;
- momentum persists through turns;
- drift is visible and controllable;
- brake/grip improves recovery;
- moderate roll angles recover gradually;
- outcomes remain stable across render frame rates;
- tests cover core controller behavior.

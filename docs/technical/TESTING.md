# Testing Strategy

## Unit tests

Test:

- vector and handling calculations;
- configuration validation;
- track-schema validation;
- checkpoint order;
- respawn selection;
- surface modifiers.

## Physics regression tests

Use fixed test scenes for:

- acceleration;
- speed cap;
- lateral drift decay;
- steering;
- countersteering;
- upright recovery;
- collision stability;
- timestep consistency.

Use tolerances rather than exact floating-point equality.

## Integration tests

Test:

- loading a valid track;
- rejecting invalid tracks;
- initializing physics and rendering;
- completing checkpoint sequence;
- respawning after falling.

## End-to-end tests

Use Playwright for:

- startup;
- menu navigation;
- loading a test track;
- keyboard control smoke test;
- pause/resume;
- local best-time storage.

## Device testing

Browser automation does not replace real iPhone testing.

Maintain a lightweight manual checklist for:

- touch control;
- safe area;
- orientation;
- audio activation;
- backgrounding;
- heat and battery behavior;
- sustained performance.

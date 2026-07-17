# Performance Budgets

## Reference target

The game should feel smooth on the chosen reference iPhone.

## Runtime targets

- target render rate: 60 FPS;
- acceptable minimum during brief effects: 45 FPS;
- physics: fixed 60 Hz;
- input latency: minimize avoidable buffering;
- no sustained garbage-collection spikes.

## Scene budgets

Initial guidance:

- visible triangles: keep conservative and measure;
- dynamic rigid bodies awake: under 30;
- shadow-casting lights: one;
- large texture size: avoid exceeding 2048 unless justified;
- track initial download: target under 50 MB;
- initial playable payload: target under 15 MB.

These are provisional budgets and must be validated on real devices.

## Measurement

Create:

- FPS overlay;
- physics-step timing;
- active-body count;
- draw-call count;
- memory observation notes;
- automated smoke test on representative tracks.

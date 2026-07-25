# Performance Budgets

## Reference target

The game should feel smooth on the reference iPhone: **iPhone 17 Pro**
(named after the first full device pass, 2026-07-25). Budgets below are
anchored to it; retune them if the reference device changes.

First measured numbers (2026-07-25, production deliverable): 60 FPS on
both test-flat and bathroom-01 — on target. The display supports
120 Hz; whether Safari grants the page a higher rAF rate has not been
investigated and 60 remains the target.

office-01 (2026-07-25, plan 007 device pass): 60 FPS on the iPhone —
the densest track so far (75 collision meshes, 85 generator parts
including decor, keycap slalom) still holds the target. Desktop dev
pass on the MacBook ran at 120 FPS.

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

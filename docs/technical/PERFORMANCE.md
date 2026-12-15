# Performance Budgets

## Desktop arcade targets

Aim for 60 FPS at a 1440 × 900 CSS viewport with hardware acceleration. Simulation stays at 60 Hz. The game interpolates poses between steps. Test headless software rendering separately from hardware measurements.

- Auto starts at up to 1.5× device density and 2250 horizontal pixels. If more than 43 of 80 sampled frames take over 26 ms, it lowers resolution by 18%, down to a scale of 0.61. Six consecutive frames below 15 FPS trigger an immediate drop to 0.61. If the slowdown persists at that scale, animated menus hold the last frame until an interaction changes the scene. Race timing and physics stay the same.
- Static menus and reduced motion redraw the 3D scene when its contents change, the window resizes or shaders finish compiling. The garage always responds to dragging.
- High permits up to 2× density and 3840 horizontal pixels. Low caps the scale at 0.82 and width at 1160 pixels.
- Static shelves and counters are batched in short sections for frustum culling. Distant props use fewer subdivisions. The visible spray uses a reusable particle buffer. Lighting, contact shadows and room finishes avoid a full shadow-map pass.
- Use `?debug=1` to inspect FPS, draw calls and render resolution. The read-only `window.__ARCADE__()` probe adds the current phase, pose, race state and triangle count. Measure during a lap after shader compilation.

The historical phone measurements below refer to the original Havok tracks.

---

# Track lab performance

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

# Performance Budgets

## Desktop arcade targets

Aim for 60 FPS at a 1440 × 900 CSS viewport with hardware acceleration. Simulation stays at 60 Hz. The game interpolates poses between steps. Test headless software rendering separately from hardware measurements.

- Auto starts at up to 1.5× device density and 2250 horizontal pixels. If more than 43 of 80 sampled frames take over 26 ms, it lowers resolution by 18%, down to a scale of 0.61. Six consecutive frames below 15 FPS trigger an immediate drop to 0.61. If the slowdown persists at that scale, animated menus hold the last frame until an interaction changes the scene. Race timing and physics stay the same.
- Static menus and reduced motion redraw the 3D scene when its contents change, the window resizes or shaders finish compiling. The garage always responds to dragging.
- High permits up to 2× density and 3840 horizontal pixels. Low caps the scale at 0.82 and width at 1160 pixels.
- The road film is one single-channel texture on one mesh, uploaded every frame. Its bubbles are only drawn within 58 metres.
- Static shelves and counters are batched in short sections for frustum culling. Distant props use fewer subdivisions. The visible spray uses a reusable particle buffer. Lighting, contact shadows and room finishes avoid a full shadow-map pass.
- Use `?debug=1` to inspect FPS, draw calls and render resolution. The read-only `window.__ARCADE__()` probe adds the current phase, pose, race state and triangle count. Measure during a lap after shader compilation. Check the last lap of a six-soap race too, when the film covers the most road.

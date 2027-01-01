# Performance Budgets

## Desktop arcade targets

Aim for 60 FPS at a 1440 × 900 CSS viewport with hardware acceleration. Simulation stays at 60 Hz. The game interpolates poses between steps. Test headless software rendering separately from hardware measurements.

- Auto starts at up to 1.5× device density and 2250 horizontal pixels. If more than 43 of 80 sampled frames take over 26 ms, it lowers resolution by 18%, down to a scale of 0.61. Six consecutive frames below 15 FPS trigger an immediate drop to 0.61. If the slowdown persists at that scale, animated menus hold the last frame until an interaction changes the scene. Race timing and physics stay the same.
- Static menus and reduced motion redraw the 3D scene when its contents change, the window resizes or shaders finish compiling. The garage always responds to dragging.
- High permits up to 2× density and 3840 horizontal pixels. Low caps the scale at 0.82 and width at 1160 pixels.
- The marks of all six soaps are one mesh of 732 corners. The things on The Plunge's road add at most 0.5 ms to a frame of about 3 ms at 1280×720 on the development Mac. With six soaps at 1920×1080, a frame takes 3 to 6 ms in any room, and 99 in 100 take less than 10 ms.
- The furniture, the walls and the road are one mesh each, sorted into blocks of 60 units, so that only those in view are drawn. The foam uses a reusable buffer. The light and the shadows of a room are worked out once, while it's built.
- The title scene is a room too. It takes about 0.6 s to build on the development Mac, and a frame with its lens takes about 4 ms at 1920×1080.
- Without a graphics card, a room gets its soft light from 24 directions instead of 144. Software rendering on the development Mac then takes 11 seconds to the menu and 20 more to a race. `bake.ts` times one direction to decide, and anything under 40 ms gets the full light. A graphics card needs a few.
- Without WebGL 2 the rooms are drawn without shadows, in flatter light.
- Use `?debug=1` to inspect FPS, draw calls and render resolution. The read-only `window.__ARCADE__()` probe adds the current phase, pose, race state and triangle count. Measure during a lap after shader compilation, in a race with all six soaps.

## Phone targets

The phone that counts is the owner's iPhone, with Safari. Aim for about 60 FPS during most of a race with six soaps at Auto resolution, and for at most 10 seconds until a race appears. Three races in a row must not make Safari reload the page or the phone hot.

- The owner found the races smooth on 2026-12-31. Nobody has written down the numbers yet.
- The resolution follows the same rules as on a desktop. In a page 756 pixels wide, Auto draws 1134.
- Low Power Mode limits Safari to 30 FPS. Auto would take that for a slow phone and lower the resolution. Nobody has tried it yet.

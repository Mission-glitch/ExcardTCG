---
name: web-performance-qa
description: Profile, optimize, and QA-test 2.5D online web games for 60 FPS stability, memory leak prevention, and multiplayer correctness. Use before shipping a vertical slice, when debugging frame drops or leaks, or when writing automated browser smoke tests.
---

# Web Game Performance & Multiplayer QA

Ensure the game stays smooth at 60 FPS, leak-free across matches, and rock-solid under multiplayer conditions.

## 1. Runtime Performance Checklist
- **Draw Calls:** Keep draw calls low (`< 100` for typical 2.5D scenes). Merge static environment meshes or use `THREE.InstancedMesh` for repeated props/tiles.
- **Zero Per-Frame GC Spikes:** Inspect `update(dt)` and render loops to eliminate `new Vector3`, `new Array`, array `.filter()/.map()` allocations, and string concatenations per frame.
- **Texture & Geometry Budget:** Audit `renderer.info.memory` (`geometries`, `textures`) and `renderer.info.render` (`calls`, `triangles`) during play.

## 2. Memory Leak Prevention
When leaving a room or switching scenes, explicitly clean up:
1. Traverse scene and call `.dispose()` on all non-cached `geometry`, `material`, and `texture` instances.
2. Cancel `requestAnimationFrame` IDs and `setInterval`/`setTimeout` handles.
3. Remove `window` / `document` event listeners (`resize`, `keydown`, `keyup`, `pointerdown`).
4. Close WebSocket / Colyseus room connections cleanly.

## 3. Multiplayer & Browser QA Protocol
Before signing off on any milestone, run and report this checklist:
1. **Clean Boot:** Zero uncaught exceptions or WebGL warnings in DevTools Console.
2. **2-Tab Sync Test:** Open two tabs side-by-side; verify join, simultaneous movement, combat/interaction, and clean entity removal on tab close/refresh.
3. **Tab-Switch Resilience:** Switch away from a game tab for 10 seconds and return; verify no physics explosion, runaway `dt`, or frozen interpolation.
4. **Automated Smoke Test (Optional Playwright):** Boot dev server, open headless Chromium, assert canvas renders non-blank frames, simulate `WASD` input, and fail on any `pageerror` or `console.error`.

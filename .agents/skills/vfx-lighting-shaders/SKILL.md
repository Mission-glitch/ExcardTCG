---
name: vfx-lighting-shaders
description: Create HD-2D lighting, shadows, particle systems, attack trails, floating damage numbers, and lightweight WebGL/Three.js shaders. Use when polishing 2.5D visuals, adding atmosphere, or optimizing visual effects for browser GPUs.
---

# VFX, HD-2D Lighting & Lightweight Shaders

Deliver atmospheric HD-2D visuals that still run smoothly at 60 FPS on integrated laptop GPUs and mobile browsers.

## 1. HD-2D Lighting Rig
- Combine:
  - 1 `HemisphereLight` (sky tint + warm/cool ground bounce) for soft ambient readability.
  - 1 `DirectionalLight` with tuned shadow frustum tightly following the player (keep shadow camera bounds small, e.g., `±20` units, and `shadow.mapSize` at `1024x1024` or `2048x2048` for crisp shadows without GPU bloat).
  - Sparse `PointLight`s (max 2–4 active nearby) for torches, spells, or campfires.
- Add subtle `THREE.FogExp2` or linear `THREE.Fog` matching the background color to give 2.5D scenes strong atmospheric depth.

## 2. Pooled Particle Systems & Trails
- **Never spawn/destroy individual `THREE.Mesh` particles every frame.**
- Use a fixed-size pool backed by `THREE.InstancedMesh` or `THREE.Points` with pre-allocated typed arrays (`Float32Array`) for position, velocity, scale, color, and lifetime.
- Ideal effects for 2.5D games: footstep dust puffs, hit sparks, dash afterimages, slash arcs (simple curved ribbon/plane with alpha fade), and ground AoE telegraph rings.

## 3. Floating Damage Numbers & Indicators
- Render damage popups either via a pooled `CanvasTexture` sprite pool or a lightweight DOM overlay projected from 3D world coords to screen `(x, y)` using `vector.project(camera)` (reusing a single `Vector3`).

## 4. Shader & Post-Processing Discipline
- Only add `EffectComposer` (Bloom / Vignette) if the base scene holds a steady 60 FPS with headroom.
- Prefer `MeshStandardMaterial` / `MeshToonMaterial` + custom `onBeforeCompile` or simple `ShaderMaterial` for water ripples, wind-swaying grass, and hit-flash effects.

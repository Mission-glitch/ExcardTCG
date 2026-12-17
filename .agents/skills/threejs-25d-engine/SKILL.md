---
name: threejs-25d-engine
description: Build and optimize 2.5D / HD-2D browser rendering engines using Three.js, TypeScript, and Vite. Use when setting up 2.5D cameras, billboard sprites, pixel-art textures, depth sorting, ground tiles, or fixing Z-fighting and transparency glitches.
---

# Three.js 2.5D / HD-2D Rendering Engine

Specialize in crisp, high-FPS 2.5D rendering in the browser using Three.js.

## 1. Camera Setup
- **HD-2D / Isometric Look:** Use either:
  - `OrthographicCamera` for true isometric / tactical grid games (zero perspective distortion), OR
  - Low-FOV `PerspectiveCamera` (`fov: 28` to `35`, angled `35°`–`45°` downward) for an Octopath-style HD-2D parallax feel.
- **Smooth Follow:** Use frame-rate-independent exponential damping:
  ```ts
  const alpha = 1 - Math.exp(-followSpeed * dt);
  cameraTarget.lerp(playerPos, alpha);
  ```
- **Resize Handling:** Always update `camera.aspect` (or orthographic frustum bounds), `camera.updateProjectionMatrix()`, and `renderer.setSize(w, h)` on window resize, capping `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.

## 2. 2D Sprites in 3D Space (Billboards)
- **Crisp Pixel Art:** For pixel textures, set:
  ```ts
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  ```
- **Cutout Transparency (No Sorting Bugs):** Always use `alphaTest: 0.5` on cutout character/prop sprites rather than relying solely on `transparent: true` + `depthWrite: false`.
- **Cylindrical Billboarding:** Rotate character planes only around the **Y-axis** (or match camera yaw) so sprites stay upright and grounded instead of tilting backward when the camera looks down.
- **Ground Contact Shadows:** Place a subtle dark radial-gradient shadow disc slightly above ground (`y = 0.02`) under every character so depth on the XZ plane reads instantly.

## 3. World Geometry & Anti-Z-Fighting
- Use the **XZ plane** as the ground (`Y` is up) so 2D gameplay coordinates `(x, z)` map cleanly to 3D `(x, 0, z)`.
- Prevent Z-fighting on overlapping floor decals/highlights by offsetting `y` by `+0.01` to `+0.03` or enabling `polygonOffset: true`.
- Use `THREE.InstancedMesh` for repeated environment tiles, grass, trees, and walls.

## 4. Client Render Loop Hygiene
- Clamp `dt = Math.min(rawDt, 0.05)` to prevent huge physics/camera jumps when switching browser tabs.
- Never allocate `new THREE.Vector3()`, `new THREE.Matrix4()`, or `new THREE.Quaternion()` inside `update(dt)`.

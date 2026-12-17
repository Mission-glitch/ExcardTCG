---
name: assets-audio-pipeline
description: Manage 2.5D web game asset loading, spritesheet animations, .webp/.glb compression, asset preloading, and Web Audio API sound effects/music. Use when implementing sprite animation controllers, loading screens, procedural/file SFX, or fixing browser audio autoplay issues.
---

# Assets, Spritesheets & Web Audio Pipeline

Keep initial page loads fast (< 5 MB for core playable slice) and audio responsive without browser autoplay errors.

## 1. Visual Asset Standards
- **2D Sprites & Tiles:** Pack animations into **spritesheets / texture atlases** (`.webp` or lossless `.png` for pixel art) with power-of-two dimensions (`256`, `512`, `1024`, `2048`).
- **Sprite Animation Controller:** Animate by updating `texture.offset` and `texture.repeat` on cloned/shared UV coordinates, driven by entity state (`idle`, `run`, `attack`) and facing direction (flip `repeat.x = -1` for left/right mirroring).
- **3D Props & Environment:** Use `.glb` format compressed with Draco/meshopt where needed; normalize origin to bottom-center (`y = 0`) and consistent world scale (`1 unit = 1 meter`).
- **Preloader:** Load critical assets via `THREE.LoadingManager` with a clean progress bar and graceful fallback textures (procedural checkerboard/colored sprite) if an asset is missing.

## 2. Web Audio API & Sound Manager
- **Autoplay Unlock:** Browsers block audio until the first user gesture. Initialize or `audioContext.resume()` inside the first `pointerdown` or `keydown` event.
- **Audio Channels:** Separate volume controls for `Master`, `BGM`, and `SFX`, persisted in `localStorage`, plus an instant Mute toggle.
- **SFX Variety:** Slightly randomize playback pitch (`0.92` to `1.08`) on repeated sounds (footsteps, hits, pickups) to prevent audio fatigue.
- **Procedural Fallback:** When no audio files exist yet, synthesize crisp placeholder SFX (hit thuds, UI clicks, jump/dash whooshes) using Web Audio oscillators + gain envelopes so the game feels alive from Slice 1.

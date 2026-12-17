---
name: game-ui-hud
description: Build clean, responsive browser game UI, HUD overlays, multiplayer lobbies, inventory bars, and mobile touch controls using HTML/CSS over WebGL canvases. Use when creating menus, health bars, room join screens, or fixing canvas/UI pointer event conflicts.
---

# Game UI, HUD & Multiplayer Lobby

Use native HTML/CSS overlays on top of the WebGL canvas for crisp typography, effortless localization (including Thai/English), and instant responsiveness.

## 1. Canvas + HUD Layering Rules
- Root container: `position: relative; width: 100vw; height: 100vh; overflow: hidden; user-select: none;`
- HUD wrapper: `position: absolute; inset: 0; pointer-events: none;`
- Interactive UI elements (buttons, chat, inventory slots, modals): explicitly set `pointer-events: auto;` so clicks on empty HUD areas pass cleanly to the game canvas.
- Prevent context menu on right-click (`contextmenu` -> `preventDefault()`) when right-click is used for game controls.

## 2. Essential Online Game Screens
1. **Title / Quick-Play Lobby:** Player nickname input, room code join/create, region/ping indicator, and a clear "Play" CTA.
2. **In-Game HUD:**
   - Top-left: Player HP/Stamina/Resource bars + avatar/status icons.
   - Top-right: Mini-status (Room code with 1-click copy, player count, live RTT ping in ms, FPS toggle, mute button).
   - Bottom-center: Skill/Hotbar with keybind hints (`1`, `2`, `Space`, `E`) and radial/linear cooldown overlays.
3. **Disconnect / Reconnecting Overlay:** Clear non-jarring banner when WebSocket drops, with auto-retry or manual reconnect button.

## 3. Performance & Input Safety
- **Do not trigger full React/DOM re-renders at 60 FPS** for continuously changing values (like cooldown bars or floating markers); update CSS `transform` / `width` via refs or throttled state (~10–15 Hz).
- Pause game keyboard shortcuts (`WASD`, `Space`) whenever an `<input>` or chat box has focus (`document.activeElement`).

## 4. Responsive & Mobile Readiness (Optional Toggle)
- Detect coarse pointer (`(pointer: coarse)`) to conditionally show a virtual left joystick and right action buttons without cluttering desktop players.
